import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { reportToCSV, reportToExcel } from "../utils/export";

const router = Router();

async function generateReportData(
  agencyId: string,
  type: string,
  filters: {
    startDate?: string;
    endDate?: string;
    carrierId?: string;
    producerId?: string;
  },
): Promise<any> {
  const { startDate, endDate, carrierId, producerId } = filters;

  const dateFilter: any = {};
  if (startDate) dateFilter.gte = new Date(startDate);
  if (endDate) dateFilter.lte = new Date(endDate);
  const hasDateFilter = Object.keys(dateFilter).length > 0;

  const baseWhere: any = {
    agencyId,
    ...(hasDateFilter ? { transactionDate: dateFilter } : {}),
  };

  switch (type) {
    case "commission-by-carrier": {
      const where = { ...baseWhere, ...(carrierId ? { carrierId } : {}) };

      const grouped = await prisma.commissionTransaction.groupBy({
        by: ["carrierId"],
        where,
        _sum: { agencyCommission: true },
        _count: { id: true },
      });

      // Get carrier names
      const carrierIds = grouped.map((g) => g.carrierId);
      const carriers = await prisma.carrier.findMany({
        where: { id: { in: carrierIds }, agencyId },
        select: { id: true, name: true },
      });
      const carrierMap = new Map(carriers.map((c) => [c.id, c.name]));

      const data = grouped.map((g) => ({
        carrierId: g.carrierId,
        carrierName: carrierMap.get(g.carrierId) ?? "Unknown",
        totalCommission: Number(g._sum.agencyCommission ?? 0),
        transactionCount: g._count.id,
      }));

      data.sort((a, b) => b.totalCommission - a.totalCommission);

      return {
        reportType: type,
        generatedAt: new Date().toISOString(),
        period: { start: startDate ?? null, end: endDate ?? null },
        data,
        totals: {
          totalCommission: data.reduce((s, d) => s + d.totalCommission, 0),
          totalTransactions: data.reduce((s, d) => s + d.transactionCount, 0),
        },
      };
    }

    case "commission-by-producer": {
      const where = {
        ...baseWhere,
        producerId: producerId ? producerId : { not: null },
        ...(carrierId ? { carrierId } : {}),
      };

      const grouped = await prisma.commissionTransaction.groupBy({
        by: ["producerId"],
        where,
        _sum: { producerAmount: true },
        _count: { id: true },
      });

      // Get producer names
      const producerIds = grouped
        .map((g) => g.producerId)
        .filter(Boolean) as string[];
      const producers = await prisma.producer.findMany({
        where: { id: { in: producerIds }, agencyId },
        select: { id: true, name: true },
      });
      const producerMap = new Map(producers.map((p) => [p.id, p.name]));

      const data = grouped
        .filter((g) => g.producerId)
        .map((g) => ({
          producerId: g.producerId!,
          producerName: producerMap.get(g.producerId!) ?? "Unknown",
          totalProducerAmount: Number(g._sum.producerAmount ?? 0),
          policyCount: g._count.id,
        }));

      data.sort((a, b) => b.totalProducerAmount - a.totalProducerAmount);

      return {
        reportType: type,
        generatedAt: new Date().toISOString(),
        period: { start: startDate ?? null, end: endDate ?? null },
        data,
        totals: {
          totalProducerAmount: data.reduce(
            (s, d) => s + d.totalProducerAmount,
            0,
          ),
        },
      };
    }

    case "commission-by-policy-type": {
      const where = { ...baseWhere, ...(carrierId ? { carrierId } : {}) };

      const grouped = await prisma.commissionTransaction.groupBy({
        by: ["productType"],
        where,
        _sum: { agencyCommission: true },
        _count: { id: true },
      });

      const data = grouped.map((g) => ({
        productType: g.productType,
        totalCommission: Number(g._sum.agencyCommission ?? 0),
        policyCount: g._count.id,
        avgCommission:
          g._count.id > 0
            ? Number(g._sum.agencyCommission ?? 0) / g._count.id
            : 0,
      }));

      data.sort((a, b) => b.totalCommission - a.totalCommission);

      return {
        reportType: type,
        generatedAt: new Date().toISOString(),
        period: { start: startDate ?? null, end: endDate ?? null },
        data,
        totals: {
          totalCommission: data.reduce((s, d) => s + d.totalCommission, 0),
        },
      };
    }

    case "chargeback-summary": {
      const where = {
        ...baseWhere,
        paymentType: "CHARGEBACK" as const,
        ...(carrierId ? { carrierId } : {}),
      };

      const grouped = await prisma.commissionTransaction.groupBy({
        by: ["carrierId"],
        where,
        _sum: { agencyCommission: true },
        _count: { id: true },
      });

      const carrierIds = grouped.map((g) => g.carrierId);
      const carriers = await prisma.carrier.findMany({
        where: { id: { in: carrierIds }, agencyId },
        select: { id: true, name: true },
      });
      const carrierMap = new Map(carriers.map((c) => [c.id, c.name]));

      const data = grouped.map((g) => ({
        carrierId: g.carrierId,
        carrierName: carrierMap.get(g.carrierId) ?? "Unknown",
        chargebackCount: g._count.id,
        totalChargebackAmount: Math.abs(Number(g._sum.agencyCommission ?? 0)),
      }));

      data.sort((a, b) => b.totalChargebackAmount - a.totalChargebackAmount);

      return {
        reportType: type,
        generatedAt: new Date().toISOString(),
        period: { start: startDate ?? null, end: endDate ?? null },
        data,
        totals: {
          totalChargebackAmount: data.reduce(
            (s, d) => s + d.totalChargebackAmount,
            0,
          ),
        },
      };
    }

    case "year-over-year": {
      const now = new Date();
      const currentYear = now.getFullYear();
      const previousYear = currentYear - 1;

      // Group by month directly in PostgreSQL
      const startDateQuery = new Date(previousYear, 0, 1);
      const endDateQuery = new Date(currentYear, 11, 31, 23, 59, 59);

      let rawData: Array<{ year: number; month: number; total: string }>;

      if (carrierId) {
        rawData = await prisma.$queryRaw<
          Array<{ year: number; month: number; total: string }>
        >`
          SELECT 
            EXTRACT(YEAR FROM "transactionDate")::int AS year,
            EXTRACT(MONTH FROM "transactionDate")::int AS month,
            SUM("agencyCommission")::text AS total
          FROM "CommissionTransaction"
          WHERE "agencyId" = ${baseWhere.agencyId}
            AND "transactionDate" >= ${startDateQuery}
            AND "transactionDate" <= ${endDateQuery}
            AND "carrierId" = ${carrierId}
          GROUP BY year, month
        `;
      } else {
        rawData = await prisma.$queryRaw<
          Array<{ year: number; month: number; total: string }>
        >`
          SELECT 
            EXTRACT(YEAR FROM "transactionDate")::int AS year,
            EXTRACT(MONTH FROM "transactionDate")::int AS month,
            SUM("agencyCommission")::text AS total
          FROM "CommissionTransaction"
          WHERE "agencyId" = ${baseWhere.agencyId}
            AND "transactionDate" >= ${startDateQuery}
            AND "transactionDate" <= ${endDateQuery}
          GROUP BY year, month
        `;
      }

      const months = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];

      const currentByMonth = new Array(12).fill(0);
      const previousByMonth = new Array(12).fill(0);

      for (const row of rawData) {
        // month in SQL is 1-12, array is 0-11
        const m = row.month - 1;
        if (row.year === currentYear) {
          currentByMonth[m] += Number(row.total);
        } else if (row.year === previousYear) {
          previousByMonth[m] += Number(row.total);
        }
      }

      const data = months.map((month, i) => ({
        month,
        currentYear: Math.round(currentByMonth[i] * 100) / 100,
        previousYear: Math.round(previousByMonth[i] * 100) / 100,
      }));

      const currentYearTotal = currentByMonth.reduce((a, b) => a + b, 0);
      const previousYearTotal = previousByMonth.reduce((a, b) => a + b, 0);

      return {
        reportType: type,
        generatedAt: new Date().toISOString(),
        period: {
          start: `${previousYear}-01-01`,
          end: `${currentYear}-12-31`,
        },
        data,
        totals: {
          currentYearTotal: Math.round(currentYearTotal * 100) / 100,
          previousYearTotal: Math.round(previousYearTotal * 100) / 100,
          percentChange:
            previousYearTotal > 0
              ? Math.round(
                  ((currentYearTotal - previousYearTotal) / previousYearTotal) *
                    10000,
                ) / 100
              : 0,
        },
      };
    }

    case "missing-payments-summary": {
      const mpWhere: any = {
        agencyId,
        ...(carrierId ? { carrierId } : {}),
      };

      const missingPayments = await prisma.missingPayment.findMany({
        where: mpWhere,
        select: {
          carrierId: true,
          status: true,
          variance: true,
        },
      });

      // Get carrier names
      const carrierIds = [
        ...new Set(missingPayments.map((mp) => mp.carrierId)),
      ];
      const carriers = await prisma.carrier.findMany({
        where: { id: { in: carrierIds }, agencyId },
        select: { id: true, name: true },
      });
      const carrierMap = new Map(carriers.map((c) => [c.id, c.name]));

      // Group by carrier
      const grouped = new Map<
        string,
        {
          openCount: number;
          openVariance: number;
          investigatingCount: number;
          resolvedCount: number;
        }
      >();

      for (const mp of missingPayments) {
        if (!grouped.has(mp.carrierId)) {
          grouped.set(mp.carrierId, {
            openCount: 0,
            openVariance: 0,
            investigatingCount: 0,
            resolvedCount: 0,
          });
        }
        const g = grouped.get(mp.carrierId)!;
        switch (mp.status) {
          case "OPEN":
            g.openCount++;
            g.openVariance += Number(mp.variance);
            break;
          case "INVESTIGATING":
          case "DISPUTED_WITH_CARRIER":
            g.investigatingCount++;
            break;
          case "RESOLVED_PAID":
          case "RESOLVED_WAIVED":
          case "FALSE_POSITIVE":
            g.resolvedCount++;
            break;
        }
      }

      const data = Array.from(grouped.entries()).map(([cId, g]) => ({
        carrierId: cId,
        carrierName: carrierMap.get(cId) ?? "Unknown",
        openCount: g.openCount,
        openVariance: Math.round(g.openVariance * 100) / 100,
        investigatingCount: g.investigatingCount,
        resolvedCount: g.resolvedCount,
      }));

      data.sort((a, b) => b.openVariance - a.openVariance);

      return {
        reportType: type,
        generatedAt: new Date().toISOString(),
        period: { start: startDate ?? null, end: endDate ?? null },
        data,
        totals: {
          totalOpenVariance: data.reduce((s, d) => s + d.openVariance, 0),
          totalOpenCount: data.reduce((s, d) => s + d.openCount, 0),
        },
      };
    }

    default:
      return null;
  }
}

// ─── GET /api/reports/export ──────────────────────────────────────────────────
router.get(
  "/export",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        type,
        startDate,
        endDate,
        carrierId,
        producerId,
        format = "csv",
      } = req.query as Record<string, string>;

      if (!type) {
        res.status(400).json({
          error: "Validation failed",
          details: { type: "Report type is required" },
        });
        return;
      }

      const result = await generateReportData(ctx.agencyId, type, {
        startDate,
        endDate,
        carrierId,
        producerId,
      });

      if (!result) {
        res.status(400).json({
          error: "Validation failed",
          details: {
            type: `Unknown report type: ${type}. Use: commission-by-carrier, commission-by-producer, commission-by-policy-type, chargeback-summary, year-over-year, missing-payments-summary`,
          },
        });
        return;
      }

      const dateStr = new Date().toISOString().split("T")[0];
      const filename = `${type}-${dateStr}`;

      if (format === "excel") {
        const buffer = reportToExcel(type, result.data);
        res.setHeader(
          "Content-Type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${filename}.xlsx"`,
        );
        res.send(buffer);
      } else {
        const csv = reportToCSV(type, result.data);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${filename}.csv"`,
        );
        res.send(csv);
      }
    } catch (err) {
      console.error("[GET /api/reports/export]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/reports ────────────────────────────────────────────────────────
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const { type, startDate, endDate, carrierId, producerId } =
        req.query as Record<string, string>;

      if (!type) {
        res.status(400).json({
          error: "Validation failed",
          details: { type: "Report type is required" },
        });
        return;
      }

      const result = await generateReportData(ctx.agencyId, type, {
        startDate,
        endDate,
        carrierId,
        producerId,
      });

      if (!result) {
        res.status(400).json({
          error: "Validation failed",
          details: {
            type: `Unknown report type: ${type}. Use: commission-by-carrier, commission-by-producer, commission-by-policy-type, chargeback-summary, year-over-year, missing-payments-summary`,
          },
        });
        return;
      }

      res.json(result);
    } catch (err) {
      console.error("[GET /api/reports]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
