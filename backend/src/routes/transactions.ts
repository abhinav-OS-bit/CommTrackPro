import { Router, Request, Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { resolveProducerIdInput } from "../utils/id-input";
import { calculateSplit } from "../lib/reconciliation/splits";
import { transactionsToCSV, transactionsToExcel } from "../utils/export";
import { z } from "zod";
import { validateRequest } from "../middleware/validate";

const router = Router();

// ─── Zod Schemas ─────────────────────────────────────────────────────────────
const updateTransactionSchema = z.object({
  body: z.object({
    notes: z.string().optional(),
    producerId: z.string().nullable().optional(),
  }),
});

const listTransactionsSchema = z.object({
  query: z.object({
    carrierId: z.string().optional(),
    producerId: z.string().optional(),
    paymentType: z.string().optional(),
    statementPeriod: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    search: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional(),
    pageSize: z.string().regex(/^\d+$/).optional(),
    sortBy: z.string().optional(),
    sortOrder: z.string().optional(),
  }),
});

// ─── GET /api/transactions ───────────────────────────────────────────────────

router.get(
  "/",
  requireAuth,
  validateRequest(listTransactionsSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        carrierId,
        producerId,
        paymentType,
        statementPeriod,
        startDate,
        endDate,
        search,
        page = "1",
        pageSize = "50",
        sortBy = "transactionDate",
        sortOrder = "desc",
      } = req.query as Record<string, string>;

      const take = Math.min(Number(pageSize) || 50, 200);
      const skip = (Math.max(Number(page) || 1, 1) - 1) * take;

      const where: any = { agencyId: ctx.agencyId };
      if (carrierId) where.carrierId = carrierId;
      if (producerId) where.producerId = producerId;
      if (paymentType) {
        const types = paymentType.split(",");
        where.paymentType = types.length > 1 ? { in: types } : types[0];
      }
      if (statementPeriod) where.statementPeriod = statementPeriod;
      if (startDate || endDate) {
        where.transactionDate = {};
        if (startDate) where.transactionDate.gte = new Date(startDate);
        if (endDate) where.transactionDate.lte = new Date(endDate);
      }
      if (search) {
        where.OR = [
          { policyNumber: { contains: search, mode: "insensitive" } },
          { insuredName: { contains: search, mode: "insensitive" } },
        ];
      }

      // Validate sortBy against allowed columns
      const allowedSort = [
        "transactionDate",
        "policyNumber",
        "insuredName",
        "premium",
        "agencyCommission",
        "producerAmount",
        "agencyNet",
        "paymentType",
      ];
      const orderByField = allowedSort.includes(sortBy)
        ? sortBy
        : "transactionDate";
      const orderDir = sortOrder === "asc" ? "asc" : "desc";

      const [data, total, aggregates] = await Promise.all([
        prisma.commissionTransaction.findMany({
          where,
          include: {
            carrier: { select: { id: true, name: true } },
            policy: {
              select: { id: true, policyNumber: true, insuredName: true },
            },
            producer: { select: { id: true, name: true } },
          },
          orderBy: { [orderByField]: orderDir },
          skip,
          take,
        }),
        prisma.commissionTransaction.count({ where }),
        prisma.commissionTransaction.aggregate({
          where,
          _sum: {
            agencyCommission: true,
            producerAmount: true,
            agencyNet: true,
          },
        }),
      ]);

      res.json({
        data,
        total,
        page: Math.max(Number(page) || 1, 1),
        pageSize: take,
        totals: {
          agencyCommission: Number(aggregates._sum.agencyCommission ?? 0),
          producerAmount: Number(aggregates._sum.producerAmount ?? 0),
          agencyNet: Number(aggregates._sum.agencyNet ?? 0),
        },
      });
    } catch (err) {
      console.error("[GET /api/transactions]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/transactions/export ────────────────────────────────────────────

router.get(
  "/export",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        format = "csv",
        carrierId,
        producerId,
        paymentType,
        statementPeriod,
        startDate,
        endDate,
        search,
      } = req.query as Record<string, string>;

      const where: any = { agencyId: ctx.agencyId };
      if (carrierId) where.carrierId = carrierId;
      if (producerId) where.producerId = producerId;
      if (paymentType) {
        const types = paymentType.split(",");
        where.paymentType = types.length > 1 ? { in: types } : types[0];
      }
      if (statementPeriod) where.statementPeriod = statementPeriod;
      if (startDate || endDate) {
        where.transactionDate = {};
        if (startDate) where.transactionDate.gte = new Date(startDate);
        if (endDate) where.transactionDate.lte = new Date(endDate);
      }
      if (search) {
        where.OR = [
          { policyNumber: { contains: search, mode: "insensitive" } },
          { insuredName: { contains: search, mode: "insensitive" } },
        ];
      }

      const dateStr = new Date().toISOString().split("T")[0];

      if (format === "excel") {
        const transactions = await prisma.commissionTransaction.findMany({
          where,
          include: {
            carrier: { select: { id: true, name: true } },
            producer: { select: { id: true, name: true } },
          },
          orderBy: { transactionDate: "desc" },
          take: 10000, // keep safety cap for excel since it buffers in memory
        });
        const buffer = transactionsToExcel(transactions as any);
        res.setHeader(
          "Content-Type",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        );
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="commissions-${dateStr}.xlsx"`,
        );
        res.send(buffer);
      } else {
        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="commissions-${dateStr}.csv"`,
        );

        const {
          TRANSACTIONS_CSV_HEADER,
          transactionToCSVRow,
        } = require("../utils/export");
        res.write(TRANSACTIONS_CSV_HEADER + "\n");

        const batchSize = 1000;
        let lastCursor: string | undefined = undefined;
        let hasMore = true;
        let count = 0;

        while (hasMore) {
          const batch: any[] = await prisma.commissionTransaction.findMany({
            where,
            include: {
              carrier: { select: { id: true, name: true } },
              producer: { select: { id: true, name: true } },
            },
            orderBy: [{ transactionDate: "desc" }, { id: "asc" }],
            take: batchSize,
            ...(lastCursor && {
              skip: 1,
              cursor: { id: lastCursor },
            }),
          });

          if (batch.length === 0) {
            hasMore = false;
            break;
          }

          const csvLines = batch.map((t: any) => transactionToCSVRow(t));
          res.write(csvLines.join("\n") + "\n");

          lastCursor = batch[batch.length - 1].id;
          count += batch.length;

          // Optionally cap at 1 million to prevent infinite loops, though count is finite
          if (count >= 1000000) break;
        }
        res.end();
      }
    } catch (err) {
      console.error("[GET /api/transactions/export]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/transactions/:id ───────────────────────────────────────────────

router.get(
  "/:id",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const transaction = await prisma.commissionTransaction.findFirst({
        where: { id: req.params.id as string, agencyId: ctx.agencyId },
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
          producer: { select: { id: true, name: true } },
          statement: { select: { id: true, fileName: true } },
        },
      });

      if (!transaction) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      res.json(transaction);
    } catch (err) {
      console.error("[GET /api/transactions/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/transactions/:id ─────────────────────────────────────────────

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN", "PRODUCER"),
  validateRequest(updateTransactionSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const transaction = await prisma.commissionTransaction.findFirst({
        where: { id: req.params.id as string, agencyId: ctx.agencyId },
      });

      if (!transaction) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      const { notes, producerId } = req.body;

      // Verify producer belongs to agency
      const producerInput = resolveProducerIdInput(producerId);
      if (producerInput.kind === "invalid") {
        res.status(400).json({ error: "Invalid producerId" });
        return;
      }
      if (producerInput.kind === "check") {
        const producer = await prisma.producer.findFirst({
          where: { id: producerInput.id, agencyId: ctx.agencyId },
          select: { id: true },
        });
        if (!producer) {
          res.status(400).json({ error: "Invalid producerId" });
          return;
        }
      }

      // Only notes and producerId are mutable
      const updateData: any = {};
      if (notes !== undefined) updateData.notes = notes;

      if (producerId !== undefined && producerId !== transaction.producerId) {
        updateData.producerId = producerId || null;

        // Recalculate split with new producer
        const { producerAmount, agencyNet } = await calculateSplit(
          ctx.agencyId,
          transaction.carrierId,
          transaction.policyId,
          producerId || null,
          Number(transaction.agencyCommission),
        );
        updateData.producerAmount = producerAmount;
        updateData.agencyNet = agencyNet;
      }

      await prisma.commissionTransaction.updateMany({
        where: { id: req.params.id as string, agencyId: ctx.agencyId },
        data: updateData,
      });

      const updated = await prisma.commissionTransaction.findFirst({
        where: { id: req.params.id as string, agencyId: ctx.agencyId },
        include: {
          carrier: { select: { id: true, name: true } },
          producer: { select: { id: true, name: true } },
        },
      });

      res.json(updated);
    } catch (err) {
      console.error("[PATCH /api/transactions/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
