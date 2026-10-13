import { Router, Request, Response } from "express";
import { Redis } from "@upstash/redis";
import prisma from "../lib/prisma";
import { sendRenewalReminder, sendWeeklySummary } from "../lib/email";
import { calculatePolicyYear } from "../lib/policyYear";

import { env } from "../env";

const router = Router();

/** Shared auth guard for cron endpoints. */
function verifyCronSecret(req: Request, res: Response): boolean {
  const secret = env.JOB_SECRET;
  if (secret && req.headers["x-job-secret"] !== secret) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

/**
 * GET /api/jobs/check-renewals
 * Intended to be called by a cron service (e.g. Vercel Cron, GitHub Actions,
 * cURL) once per day. Sends renewal-reminder emails for policies expiring in
 * exactly 7 days.
 */
router.get(
  "/check-renewals",
  async (req: Request, res: Response): Promise<void> => {
    if (!verifyCronSecret(req, res)) return;

    try {
      const now = new Date();
      // Compute the start/end of the day that is 7 days from now without
      // mutating the same Date object (was the previous bug).
      const targetDay = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 7,
      );
      const startDate = new Date(
        targetDay.getFullYear(),
        targetDay.getMonth(),
        targetDay.getDate(),
        0,
        0,
        0,
        0,
      );
      const endDate = new Date(
        targetDay.getFullYear(),
        targetDay.getMonth(),
        targetDay.getDate(),
        23,
        59,
        59,
        999,
      );

      const policiesToRemind = await prisma.policy.findMany({
        where: {
          renewalDate: { gte: startDate, lte: endDate },
          status: "ACTIVE",
        },
        include: {
          carrier: { select: { name: true } },
          agency: {
            include: {
              users: {
                where: { role: "ADMIN" },
                select: { email: true, notificationPrefs: true },
              },
            },
          },
        },
      });

      // Fan-out all emails in parallel — no need to await each sequentially
      const emailPromises: Promise<void>[] = [];
      for (const policy of policiesToRemind) {
        for (const admin of policy.agency.users) {
          const prefs = admin.notificationPrefs as any;
          if (!prefs || prefs.renewalAlerts !== false) {
            emailPromises.push(
              sendRenewalReminder(admin.email, {
                insuredName: policy.insuredName,
                policyNumber: policy.policyNumber,
                renewalDate: policy.renewalDate!,
                carrierName: policy.carrier.name,
              }),
            );
          }
        }
      }
      const results = await Promise.allSettled(emailPromises); // allSettled so one failure doesn't abort the rest
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("[Job: check-renewals] Email failed:", result.reason);
        }
      }

      res.json({
        processed: policiesToRemind.length,
        emailsSent: emailPromises.length,
      });
    } catch (err) {
      console.error("[Job: check-renewals] Failed", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * GET /api/jobs/weekly-summary
 * Intended to be called once per week. Sends a performance digest to each
 * agency's admin users.
 */
router.get(
  "/weekly-summary",
  async (req: Request, res: Response): Promise<void> => {
    if (!verifyCronSecret(req, res)) return;

    try {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

      const agencies = await prisma.agency.findMany({
        where: { isActive: true },
        include: {
          users: {
            where: { role: "ADMIN" },
            select: { email: true, notificationPrefs: true },
          },
        },
      });

      const emailPromises: Promise<void>[] = [];
      const BATCH_SIZE = 20;

      for (let i = 0; i < agencies.length; i += BATCH_SIZE) {
        const batchAgencies = agencies.slice(i, i + BATCH_SIZE);

        const batchStats = await Promise.all(
          batchAgencies.map((agency) =>
            Promise.all([
              prisma.commissionTransaction.aggregate({
                where: {
                  agencyId: agency.id,
                  transactionDate: { gte: oneWeekAgo },
                },
                _sum: { agencyCommission: true },
              }),
              prisma.missingPayment.aggregate({
                where: { agencyId: agency.id, createdAt: { gte: oneWeekAgo } },
                _sum: { variance: true },
                _count: { _all: true },
              }),
              prisma.policy.count({
                where: { agencyId: agency.id, createdAt: { gte: oneWeekAgo } },
              }),
            ]),
          ),
        );

        for (let j = 0; j < batchAgencies.length; j++) {
          const agency = batchAgencies[j];
          const [commissions, missing, newPolicies] = batchStats[j];

          const stats = {
            totalCommissions: Number(commissions._sum.agencyCommission ?? 0),
            missingCount: missing._count._all,
            missingTotal: Number(missing._sum.variance ?? 0),
            newPolicies,
          };

          for (const admin of agency.users) {
            const prefs = admin.notificationPrefs as any;
            if (!prefs || prefs.weeklySummary !== false) {
              emailPromises.push(sendWeeklySummary(admin.email, stats));
            }
          }
        }
      }
      const results = await Promise.allSettled(emailPromises);
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("[Job: weekly-summary] Email failed:", result.reason);
        }
      }

      res.json({
        agenciesProcessed: agencies.length,
        emailsSent: emailPromises.length,
      });
    } catch (err) {
      console.error("[Job: weekly-summary] Failed", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * GET /api/jobs/update-policy-years
 * Intended to be called by a cron service once per day.
 * Recalculates and updates the policyYear for all ACTIVE policies
 * if their anniversary has passed.
 */
router.get(
  "/update-policy-years",
  async (req: Request, res: Response): Promise<void> => {
    if (!verifyCronSecret(req, res)) return;

    try {
      let updatedCount = 0;
      let processedCount = 0;
      const now = new Date();

      let cursor: string | undefined = undefined;
      const pageSize = 500;

      while (true) {
        const activePolicies: any[] = await prisma.policy.findMany({
          where: { status: "ACTIVE" },
          select: { id: true, effectiveDate: true, policyYear: true },
          take: pageSize,
          ...(cursor && { skip: 1, cursor: { id: cursor } }),
          orderBy: { id: "asc" },
        });

        if (activePolicies.length === 0) break;

        processedCount += activePolicies.length;
        cursor = activePolicies[activePolicies.length - 1].id;

        const updates: any[] = [];
        for (const policy of activePolicies) {
          const effectiveDate = new Date(policy.effectiveDate);
          const calculatedYear = calculatePolicyYear(effectiveDate);

          if (calculatedYear !== policy.policyYear && calculatedYear > 0) {
            updates.push(
              prisma.policy.update({
                where: { id: policy.id },
                data: { policyYear: calculatedYear },
              }),
            );
            updatedCount++;
          }
        }

        if (updates.length > 0) {
          const batchSize = 100;
          for (let i = 0; i < updates.length; i += batchSize) {
            await prisma.$transaction(updates.slice(i, i + batchSize));
          }
        }
      }

      res.json({ processed: processedCount, updated: updatedCount });
    } catch (err) {
      console.error("[Job: update-policy-years] Failed", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * GET /api/jobs/keep-alive
 * Intended to be called by a cron service to keep free-tier databases (Supabase/Redis) alive.
 */
router.get(
  "/keep-alive",
  async (req: Request, res: Response): Promise<void> => {
    if (!verifyCronSecret(req, res)) return;

    try {
      // 1. Ping PostgreSQL (Supabase)
      await prisma.$queryRaw`SELECT 1`;

      // 2. Ping Redis (Upstash)
      if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
        const redis = new Redis({
          url: env.UPSTASH_REDIS_REST_URL,
          token: env.UPSTASH_REDIS_REST_TOKEN,
        });
        await redis.set("keepalive", "ping", { ex: 60 });
      }

      res.json({ success: true, message: "Keep-alive ping successful." });
    } catch (err) {
      console.error("[Job: keep-alive] Failed", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
