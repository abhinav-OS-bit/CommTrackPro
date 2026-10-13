import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";

const router = Router();

// ── In-memory cache for dashboard data (30s TTL) ──────────────────────────
const dashboardCache = new Map<string, { data: any; expires: number }>();
const DASHBOARD_CACHE_TTL = 30 * 1000; // 30 seconds

/**
 * GET /api/dashboard
 * Returns all stats needed for the dashboard in one call.
 */
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const agencyId = ctx.agencyId;

      // Check cache first
      const cached = dashboardCache.get(agencyId);
      if (cached && cached.expires > Date.now()) {
        res.json(cached.data);
        return;
      }
      const now = new Date();

      // Current month boundaries
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const monthEnd = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
        23,
        59,
        59,
      );

      // Last month boundaries
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(
        now.getFullYear(),
        now.getMonth(),
        0,
        23,
        59,
        59,
      );

      // YTD start
      const ytdStart = new Date(now.getFullYear(), 0, 1);

      // Upcoming renewals window
      const renewalEnd = new Date();
      renewalEnd.setDate(renewalEnd.getDate() + 30);

      const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const twelveMonthsAgo = new Date(
        now.getFullYear(),
        now.getMonth() - 11,
        1,
      );

      const [
        commissionsThisMonth,
        commissionsLastMonth,
        commissionsYTD,
        missingOpen,
        totalActivePolicies,
        recentTransactions,
        upcomingRenewals,
        monthlyRaw,
        topCarriersRaw,
        coverageStats,
      ] = await Promise.all([
        // 1. Commissions this month
        prisma.commissionTransaction.aggregate({
          where: {
            agencyId,
            transactionDate: { gte: monthStart, lte: monthEnd },
          },
          _sum: { agencyCommission: true },
        }),
        // 2. Commissions last month
        prisma.commissionTransaction.aggregate({
          where: {
            agencyId,
            transactionDate: { gte: lastMonthStart, lte: lastMonthEnd },
          },
          _sum: { agencyCommission: true },
        }),
        // 3. Commissions YTD
        prisma.commissionTransaction.aggregate({
          where: { agencyId, transactionDate: { gte: ytdStart } },
          _sum: { agencyCommission: true },
        }),
        // 4. Missing payments — use aggregate instead of fetching all rows
        prisma.missingPayment.aggregate({
          where: { agencyId, status: "OPEN" },
          _sum: { variance: true },
          _count: { _all: true },
        }),
        // 5. Active policies count
        prisma.policy.count({ where: { agencyId, status: "ACTIVE" } }),
        // 6. Recent transactions
        prisma.commissionTransaction.findMany({
          where: { agencyId },
          include: {
            carrier: { select: { name: true } },
            producer: { select: { name: true } },
          },
          orderBy: { transactionDate: "desc" },
          take: 10,
        }),
        // 7. Upcoming renewals
        prisma.policy.findMany({
          where: {
            agencyId,
            status: "ACTIVE",
            renewalDate: { gte: now, lte: renewalEnd },
          },
          include: { carrier: { select: { name: true } } },
          orderBy: { renewalDate: "asc" },
          take: 10,
        }),
        // 8. Commissions by month (last 12 months)
        prisma.$queryRaw<Array<{ month: string; amount: string }>>`
         SELECT TO_CHAR("transactionDate", 'YYYY-MM') AS month, SUM("agencyCommission")::text AS amount
         FROM "CommissionTransaction" WHERE "agencyId" = ${agencyId} AND "transactionDate" >= ${twelveMonthsAgo}
         GROUP BY month ORDER BY month ASC
      `,
        // 9. Top carriers YTD — JOIN with Carrier to avoid a post-hoc name lookup
        prisma.$queryRaw<
          Array<{ carrierId: string; carrierName: string; total: string }>
        >`
         SELECT ct."carrierId", c."name" AS "carrierName", SUM(ct."agencyCommission")::text AS total
         FROM "CommissionTransaction" ct
         JOIN "Carrier" c ON c."id" = ct."carrierId"
         WHERE ct."agencyId" = ${agencyId} AND ct."transactionDate" >= ${ytdStart}
         GROUP BY ct."carrierId", c."name" ORDER BY SUM(ct."agencyCommission") DESC LIMIT 5
      `,
        // 10. Coverage Stats
        Promise.all([
          prisma.statement.groupBy({
            by: ["carrierId"],
            where: {
              agencyId,
              statementPeriod: currentPeriod,
              parseStatus: "CONFIRMED",
            },
          }),
          prisma.carrier.count({ where: { agencyId, isArchived: false } }),
        ]),
      ]);

      // Missing payment totals — now from a single aggregate
      const missingCommissionsTotal = Number(
        (missingOpen as any)._sum.variance ?? 0,
      );
      const missingCommissionsCount = (missingOpen as any)._count
        ._all as number;

      // Coverage calculation
      const [confirmedCarriers, totalCarriers] = coverageStats as [
        any[],
        number,
      ];
      const uniqueCarriersWithStatements = confirmedCarriers.length;

      const responseData = {
        commissionsThisMonth: Number(
          commissionsThisMonth._sum.agencyCommission ?? 0,
        ),
        commissionsLastMonth: Number(
          commissionsLastMonth._sum.agencyCommission ?? 0,
        ),
        commissionsYTD: Number(commissionsYTD._sum.agencyCommission ?? 0),
        missingCommissionsTotal,
        missingCommissionsCount,
        totalActivePolicies,
        recentTransactions,
        upcomingRenewals,
        commissionsByMonth: (monthlyRaw as any[]).map((r) => ({
          month: r.month,
          amount: Number(r.amount),
        })),
        topCarriers: (topCarriersRaw as any[]).map((c) => ({
          carrierId: c.carrierId,
          carrierName: c.carrierName ?? "Unknown",
          total: Number(c.total),
        })),
        coverage: {
          carriersWithStatements: uniqueCarriersWithStatements,
          totalCarriers,
          period: currentPeriod,
        },
      };

      // Cache the result
      dashboardCache.set(agencyId, {
        data: responseData,
        expires: Date.now() + DASHBOARD_CACHE_TTL,
      });

      res.json(responseData);
    } catch (err) {
      console.error("[GET /api/dashboard]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
