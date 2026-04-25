import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';
import { getAgencyContext } from '../utils/get-agency';

const router = Router();

/**
 * GET /api/dashboard
 * Returns all stats needed for the dashboard in one call.
 */
router.get('/', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ctx = await getAgencyContext(req, res);
    if (!ctx) return;

    const agencyId = ctx.agencyId;
    const now = new Date();

    // Current month boundaries
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Last month boundaries
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // YTD start
    const ytdStart = new Date(now.getFullYear(), 0, 1);

    // Upcoming renewals window
    const renewalEnd = new Date();
    renewalEnd.setDate(renewalEnd.getDate() + 30);

    const [
      commissionsThisMonth,
      commissionsLastMonth,
      commissionsYTD,
      missingOpen,
      totalActivePolicies,
      recentTransactions,
      upcomingRenewals,
    ] = await Promise.all([
      // Commissions this month
      prisma.commissionTransaction.aggregate({
        where: {
          agencyId,
          transactionDate: { gte: monthStart, lte: monthEnd },
        },
        _sum: { agencyCommission: true },
      }),
      // Commissions last month
      prisma.commissionTransaction.aggregate({
        where: {
          agencyId,
          transactionDate: { gte: lastMonthStart, lte: lastMonthEnd },
        },
        _sum: { agencyCommission: true },
      }),
      // Commissions YTD
      prisma.commissionTransaction.aggregate({
        where: {
          agencyId,
          transactionDate: { gte: ytdStart },
        },
        _sum: { agencyCommission: true },
      }),
      // Missing payments (OPEN)
      prisma.missingPayment.findMany({
        where: { agencyId, status: 'OPEN' },
        select: { variance: true },
      }),
      // Active policies count
      prisma.policy.count({ where: { agencyId, status: 'ACTIVE' } }),
      // Recent transactions
      prisma.commissionTransaction.findMany({
        where: { agencyId },
        include: {
          carrier: { select: { name: true } },
          producer: { select: { name: true } },
        },
        orderBy: { transactionDate: 'desc' },
        take: 10,
      }),
      // Upcoming renewals
      prisma.policy.findMany({
        where: {
          agencyId,
          status: 'ACTIVE',
          renewalDate: { gte: now, lte: renewalEnd },
        },
        include: {
          carrier: { select: { name: true } },
        },
        orderBy: { renewalDate: 'asc' },
        take: 10,
      }),
    ]);

    // Commissions by month (last 12 months) — use raw SQL for grouping
    const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    const monthlyRaw: Array<{ month: string; amount: string }> = await prisma.$queryRawUnsafe(
      `SELECT
         TO_CHAR("transactionDate", 'YYYY-MM') AS month,
         SUM("agencyCommission")::text AS amount
       FROM "CommissionTransaction"
       WHERE "agencyId" = $1 AND "transactionDate" >= $2
       GROUP BY month
       ORDER BY month ASC`,
      agencyId,
      twelveMonthsAgo
    );

    // Top carriers YTD
    const topCarriersRaw: Array<{ carrierId: string; total: string }> = await prisma.$queryRawUnsafe(
      `SELECT
         "carrierId",
         SUM("agencyCommission")::text AS total
       FROM "CommissionTransaction"
       WHERE "agencyId" = $1 AND "transactionDate" >= $2
       GROUP BY "carrierId"
       ORDER BY SUM("agencyCommission") DESC
       LIMIT 5`,
      agencyId,
      ytdStart
    );

    // Resolve carrier names for topCarriers
    const carrierIds = topCarriersRaw.map((c) => c.carrierId);
    const carrierNames = carrierIds.length
      ? await prisma.carrier.findMany({
          where: { id: { in: carrierIds } },
          select: { id: true, name: true },
        })
      : [];
    const carrierMap = Object.fromEntries(carrierNames.map((c) => [c.id, c.name]));

    // Missing payment totals
    const missingCommissionsTotal = missingOpen.reduce(
      (sum, m) => sum + Number(m.variance),
      0
    );

    res.json({
      commissionsThisMonth: Number(commissionsThisMonth._sum.agencyCommission ?? 0),
      commissionsLastMonth: Number(commissionsLastMonth._sum.agencyCommission ?? 0),
      commissionsYTD: Number(commissionsYTD._sum.agencyCommission ?? 0),
      missingCommissionsTotal,
      missingCommissionsCount: missingOpen.length,
      totalActivePolicies,
      recentTransactions,
      upcomingRenewals,
      commissionsByMonth: monthlyRaw.map((r) => ({
        month: r.month,
        amount: Number(r.amount),
      })),
      topCarriers: topCarriersRaw.map((c) => ({
        carrierId: c.carrierId,
        carrierName: carrierMap[c.carrierId] ?? 'Unknown',
        total: Number(c.total),
      })),
    });
  } catch (err) {
    console.error('[GET /api/dashboard]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
