import { Router, Request, Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";

const router = Router();

// Valid status transitions
const VALID_TRANSITIONS: Record<string, string[]> = {
  OPEN: ["INVESTIGATING", "FALSE_POSITIVE"],
  INVESTIGATING: ["DISPUTED_WITH_CARRIER", "OPEN"],
  DISPUTED_WITH_CARRIER: ["RESOLVED_PAID", "RESOLVED_WAIVED", "OPEN"],
  RESOLVED_PAID: ["OPEN"],
  RESOLVED_WAIVED: ["OPEN"],
  FALSE_POSITIVE: ["OPEN"],
};

// ─── GET /api/missing-payments/count ─────────────────────────────────────────

router.get(
  "/count",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const openCount = await prisma.missingPayment.count({
        where: { agencyId: ctx.agencyId, status: "OPEN" },
      });

      res.json({ openCount });
    } catch (err) {
      console.error("[GET /api/missing-payments/count]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/missing-payments ───────────────────────────────────────────────

router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        carrierId,
        status,
        startPeriod,
        endPeriod,
        page = "1",
        pageSize = "50",
      } = req.query as Record<string, string>;

      const take = Math.min(Number(pageSize) || 50, 200);
      const skip = (Math.max(Number(page) || 1, 1) - 1) * take;

      // Build Prisma where filter
      const where: Record<string, unknown> = { agencyId: ctx.agencyId };
      if (carrierId) where.carrierId = carrierId;
      if (status) {
        const statuses = status.split(",");
        where.status = statuses.length > 1 ? { in: statuses } : statuses[0];
      }
      if (startPeriod || endPeriod) {
        const periodFilter: Record<string, string> = {};
        if (startPeriod) periodFilter.gte = startPeriod;
        if (endPeriod) periodFilter.lte = endPeriod;
        where.statementPeriod = periodFilter;
      }

      const [data, total, summaryAgg] = await Promise.all([
        prisma.missingPayment.findMany({
          where: where as any,
          include: {
            carrier: { select: { id: true, name: true } },
            policy: {
              select: {
                id: true,
                policyNumber: true,
                insuredName: true,
                productType: true,
              },
            },
          },
          orderBy: [{ variance: "desc" }],
          skip,
          take,
        }),
        prisma.missingPayment.count({ where: where as any }),
        // Summary counts
        Promise.all([
          prisma.missingPayment.aggregate({
            where: { agencyId: ctx.agencyId, status: "OPEN" },
            _sum: { variance: true },
            _count: true,
          }),
          prisma.missingPayment.count({
            where: { agencyId: ctx.agencyId, status: "INVESTIGATING" },
          }),
          prisma.missingPayment.count({
            where: { agencyId: ctx.agencyId, status: "DISPUTED_WITH_CARRIER" },
          }),
          prisma.missingPayment.count({
            where: {
              agencyId: ctx.agencyId,
              status: { in: ["RESOLVED_PAID", "RESOLVED_WAIVED"] },
            },
          }),
        ]),
      ]);

      const [openAgg, investigatingCount, disputedCount, resolvedCount] =
        summaryAgg;

      res.json({
        data,
        summary: {
          totalOpenVariance: Number(openAgg._sum.variance ?? 0),
          openCount: openAgg._count,
          investigatingCount,
          disputedCount,
          resolvedCount,
        },
        total,
        page: Math.max(Number(page) || 1, 1),
      });
    } catch (err) {
      console.error("[GET /api/missing-payments]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/missing-payments/:id ─────────────────────────────────────────

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN", "PRODUCER"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const mp = await prisma.missingPayment.findFirst({
        where: { id: req.params.id as string, agencyId: ctx.agencyId },
      });

      if (!mp) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      const { status, notes } = req.body;
      const updateData: Record<string, unknown> = {};

      if (notes !== undefined) {
        updateData.notes = notes;
      }

      if (status !== undefined && status !== mp.status) {
        // Validate transition
        const allowed = VALID_TRANSITIONS[mp.status];
        if (!allowed || !allowed.includes(status)) {
          res.status(400).json({
            error: `Invalid status transition from ${mp.status} to ${status}`,
          });
          return;
        }

        updateData.status = status;

        // Set or clear resolvedAt based on status
        if (status === "RESOLVED_PAID" || status === "RESOLVED_WAIVED") {
          updateData.resolvedAt = new Date();
        } else if (status === "OPEN") {
          updateData.resolvedAt = null;
        }
      }

      const updated = await prisma.missingPayment.update({
        where: { id: req.params.id as string },
        data: updateData as any,
        include: {
          carrier: { select: { id: true, name: true } },
          policy: {
            select: {
              id: true,
              policyNumber: true,
              insuredName: true,
              productType: true,
            },
          },
        },
      });

      res.json(updated);
    } catch (err) {
      console.error("[PATCH /api/missing-payments/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/missing-payments/:id/dispute-export ────────────────────────────

router.get(
  "/:id/dispute-export",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const mp = await prisma.missingPayment.findFirst({
        where: { id: req.params.id as string, agencyId: ctx.agencyId },
        include: {
          carrier: true,
          policy: {
            include: {
              producer: { select: { name: true } },
              carrier: { include: { schedules: true } },
            },
          },
        },
      });

      if (!mp) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      const agency = await prisma.agency.findUnique({
        where: { id: ctx.agencyId },
        select: { name: true, npn: true },
      });

      // Find matching commission schedule
      const effectiveDate = new Date(mp.policy.effectiveDate);
      const now = new Date();
      const monthsSince =
        (now.getFullYear() - effectiveDate.getFullYear()) * 12 +
        (now.getMonth() - effectiveDate.getMonth());
      const policyYear = monthsSince < 12 ? 1 : 2;

      const schedules = mp.policy.carrier.schedules;
      let schedule =
        schedules.find(
          (s: any) =>
            s.productType === mp.policy.productType &&
            s.policyYear === policyYear,
        ) ?? schedules.find((s: any) => s.policyYear === policyYear);

      // Get transaction history for this policy
      const txHistory = await prisma.commissionTransaction.findMany({
        where: {
          agencyId: ctx.agencyId,
          policyId: mp.policyId,
        },
        orderBy: { statementPeriod: "asc" },
        select: {
          statementPeriod: true,
          agencyCommission: true,
          paymentType: true,
        },
      });

      // Format period as "March 2024"
      const [year, month] = mp.statementPeriod.split("-");
      const periodDate = new Date(Number(year), Number(month) - 1);
      const periodFormatted = periodDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });

      res.json({
        agencyName: agency?.name ?? "",
        agencyNpn: agency?.npn ?? null,
        carrierName: mp.carrier.name,
        carrierContactName: mp.carrier.contactName ?? null,
        carrierContactEmail: mp.carrier.contactEmail ?? null,
        generatedDate: new Date().toISOString(),
        policy: {
          policyNumber: mp.policy.policyNumber,
          insuredName: mp.policy.insuredName,
          productType: mp.policy.productType,
          effectiveDate: mp.policy.effectiveDate.toISOString(),
          annualPremium: Number(mp.policy.annualPremium),
          producerName: mp.policy.producer?.name ?? null,
        },
        commissionSchedule: schedule
          ? {
              productType: schedule.productType,
              policyYear: schedule.policyYear,
              rateType: schedule.rateType,
              rateValue: Number(schedule.rateValue),
            }
          : null,
        period: periodFormatted,
        expectedAmount: Number(mp.expectedAmount),
        actualAmount: Number(mp.actualAmount),
        variance: Number(mp.variance),
        transactionHistory: txHistory.map((tx) => ({
          period: tx.statementPeriod,
          amount: Number(tx.agencyCommission),
          paymentType: tx.paymentType,
        })),
      });
    } catch (err) {
      console.error("[GET /api/missing-payments/:id/dispute-export]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
