import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { calculatePolicyYear } from "../lib/policyYear";
import { Redis } from "@upstash/redis";
import { env } from "../env";

const router = Router();

let redis: Redis | null = null;
if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
  redis = Redis.fromEnv();
}

const FORECAST_CACHE_TTL = 120; // 2 minutes in seconds

/**
 * GET /api/forecast
 * Returns a 90-day income projection based on active policies × commission schedules,
 * with historical fallback when no explicit schedule exists.
 */
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const agencyId = ctx.agencyId;

      // Check Redis cache first
      if (redis) {
        const cached = await redis.get(`forecast:${agencyId}`);
        if (cached) {
          res.json(cached);
          return;
        }
      }

      const now = new Date();

      // Build 3 future month buckets: current month + next 2
      const months: { period: string; start: Date; end: Date }[] = [];
      for (let i = 0; i < 3; i++) {
        const y = now.getFullYear();
        const m = now.getMonth() + i;
        const start = new Date(y, m, 1);
        const end = new Date(y, m + 1, 0, 23, 59, 59);
        const period = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
        months.push({ period, start, end });
      }

      // Fetch active policies with carrier and renewal dates
      const activePolicies = await prisma.policy.findMany({
        where: { agencyId, status: "ACTIVE" },
        select: {
          id: true,
          carrierId: true,
          policyNumber: true,
          annualPremium: true,
          renewalDate: true,
          effectiveDate: true,
          productType: true,
          policyYear: true,
        },
      });

      // Fetch all commission schedules for this agency's carriers
      const carrierIds = [...new Set(activePolicies.map((p) => p.carrierId))];
      const schedules = await prisma.commissionSchedule.findMany({
        where: { carrierId: { in: carrierIds } },
        select: {
          carrierId: true,
          productType: true,
          policyYear: true,
          rateType: true,
          rateValue: true,
        },
      });

      // Index schedules by carrierId + productType for fast lookup
      const scheduleMap = new Map<string, (typeof schedules)[0]>();
      for (const s of schedules) {
        const key = `${s.carrierId}:${s.productType.toLowerCase()}:${s.policyYear}`;
        scheduleMap.set(key, s);
        // Also store a generic year-1 key for fallback
        const genericKey = `${s.carrierId}:${s.productType.toLowerCase()}`;
        if (!scheduleMap.has(genericKey)) {
          scheduleMap.set(genericKey, s);
        }
      }

      // Compute historical average commission per carrier as ultimate fallback
      const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, 1);
      const historicalAvg = await prisma.$queryRaw<
        Array<{ carrierId: string; avgMonthly: string }>
      >`
       SELECT "carrierId", (SUM("agencyCommission") / GREATEST(COUNT(DISTINCT TO_CHAR("transactionDate", 'YYYY-MM')), 1))::text AS "avgMonthly"
       FROM "CommissionTransaction"
       WHERE "agencyId" = ${agencyId} AND "transactionDate" >= ${sixMonthsAgo}
       GROUP BY "carrierId"
    `;
      const histMap = new Map(
        historicalAvg.map((h) => [h.carrierId, Number(h.avgMonthly)]),
      );

      // Project each month
      const result = months.map(({ period }) => {
        let projected = 0;
        let scheduleBased = 0;
        let historicalBased = 0;

        // Group by carrier for historical fallback
        const carrierScheduleTotal = new Map<string, number>();
        const carrierHasSchedule = new Set<string>();

        for (const policy of activePolicies) {
          const monthlyPremium = Number(policy.annualPremium) / 12;

          // Compute policy year from effectiveDate rather than relying on the
          // DB column, which is only updated by a daily cron job and may be stale.
          const policyYear = calculatePolicyYear(policy.effectiveDate);

          // Try exact match first, then generic
          const exactKey = `${policy.carrierId}:${policy.productType.toLowerCase()}:${policyYear}`;
          const genericKey = `${policy.carrierId}:${policy.productType.toLowerCase()}`;
          const schedule =
            scheduleMap.get(exactKey) || scheduleMap.get(genericKey);

          if (schedule) {
            const rate = Number(schedule.rateValue);
            const commission =
              schedule.rateType === "PERCENTAGE" ? monthlyPremium * rate : rate;
            projected += commission;
            scheduleBased += commission;
            carrierHasSchedule.add(policy.carrierId);
            carrierScheduleTotal.set(
              policy.carrierId,
              (carrierScheduleTotal.get(policy.carrierId) || 0) + commission,
            );
          }
        }

        // For carriers without schedules, use historical average
        for (const cid of carrierIds) {
          if (!carrierHasSchedule.has(cid)) {
            const avg = histMap.get(cid) || 0;
            projected += avg;
            historicalBased += avg;
          }
        }

        return {
          period,
          projected: Math.round(projected * 100) / 100,
          scheduleBased: Math.round(scheduleBased * 100) / 100,
          historicalBased: Math.round(historicalBased * 100) / 100,
        };
      });

      const total90Day = result.reduce((sum, m) => sum + m.projected, 0);

      const responseData = {
        months: result,
        total90Day: Math.round(total90Day * 100) / 100,
        activePolicyCount: activePolicies.length,
        carrierCount: carrierIds.length,
      };

      // Cache the result in Redis
      if (redis) {
        await redis.setex(
          `forecast:${agencyId}`,
          FORECAST_CACHE_TTL,
          responseData,
        );
      }

      res.json(responseData);
    } catch (err) {
      console.error("[GET /api/forecast]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
