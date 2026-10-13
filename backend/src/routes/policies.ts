import { Router, Request, Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { requireActivePlan } from "../middleware/requireActivePlan";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { resolveProducerIdInput } from "../utils/producer-id";
import { z } from "zod";
import { validateRequest } from "../middleware/validate";

const router = Router();

// ─── GET /api/policies ────────────────────────────────────────────────────────
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        carrierId,
        producerId,
        status,
        renewingIn,
        search,
        page: pageStr,
        pageSize: pageSizeStr,
      } = req.query as Record<string, string | undefined>;

      const page = Math.max(1, Number(pageStr) || 1);
      const pageSize = Math.min(200, Math.max(1, Number(pageSizeStr) || 50));

      // Build where clause
      const where: Record<string, unknown> = { agencyId: ctx.agencyId };

      if (carrierId) where.carrierId = carrierId;
      if (producerId) where.producerId = producerId;
      if (status && status !== "All") where.status = status;

      // Renewing within X days filter
      if (renewingIn) {
        const days = Number(renewingIn);
        if (days > 0) {
          const now = new Date();
          const future = new Date();
          future.setDate(future.getDate() + days);
          where.renewalDate = { gte: now, lte: future };
        }
      }

      // Text search
      if (search) {
        where.OR = [
          { policyNumber: { contains: search, mode: "insensitive" } },
          { insuredName: { contains: search, mode: "insensitive" } },
        ];
      }

      const [data, total] = await Promise.all([
        prisma.policy.findMany({
          where: where as any,
          include: {
            carrier: { select: { id: true, name: true } },
            producer: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.policy.count({ where: where as any }),
      ]);

      res.json({ data, total, page, pageSize });
    } catch (err) {
      console.error("[GET /api/policies]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── POST /api/policies ───────────────────────────────────────────────────────
const createPolicySchema = z.object({
  body: z.object({
    carrierId: z.string().min(1, "Carrier is required"),
    producerId: z.string().optional().nullable(),
    policyNumber: z.string().min(1, "Policy number is required"),
    insuredName: z.string().min(1, "Insured name is required"),
    insuredDob: z.string().optional().nullable(),
    productType: z.string().min(1, "Product type is required"),
    effectiveDate: z.string().min(1, "Effective date is required"),
    renewalDate: z.string().optional().nullable(),
    annualPremium: z
      .union([z.string(), z.number()])
      .transform(Number)
      .refine((n) => n > 0, "Annual premium must be > 0"),
    status: z.string().optional(),
    notes: z.string().optional().nullable(),
  }),
});

router.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  requireActivePlan,
  validateRequest(createPolicySchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        carrierId,
        producerId,
        policyNumber,
        insuredName,
        insuredDob,
        productType,
        effectiveDate,
        renewalDate,
        annualPremium,
        status,
        notes,
      } = req.body;

      // Verify carrier belongs to agency
      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId, isArchived: false },
        select: { id: true },
      });
      if (!carrier) {
        res.status(404).json({ error: "Carrier not found" });
        return;
      }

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

      // Uniqueness check: (agencyId, carrierId, policyNumber)
      const duplicate = await prisma.policy.findUnique({
        where: {
          agencyId_carrierId_policyNumber: {
            agencyId: ctx.agencyId,
            carrierId,
            policyNumber: policyNumber.trim(),
          },
        },
      });
      if (duplicate) {
        res.status(409).json({
          error: "Already exists",
          detail: "A policy with this number already exists for this carrier.",
        });
        return;
      }

      const policy = await prisma.policy.create({
        data: {
          agencyId: ctx.agencyId,
          carrierId,
          producerId: producerId || null,
          policyNumber: policyNumber.trim(),
          insuredName: insuredName.trim(),
          insuredDob: insuredDob ? new Date(insuredDob) : null,
          productType: productType.trim(),
          effectiveDate: new Date(effectiveDate),
          renewalDate: renewalDate ? new Date(renewalDate) : null,
          annualPremium: Number(annualPremium),
          status: status || "ACTIVE",
          notes: notes?.trim() || null,
        },
        include: {
          carrier: { select: { id: true, name: true } },
          producer: { select: { id: true, name: true } },
        },
      });

      // TODO: Phase 4 — Check if this carrier already has confirmed statements
      // for the current period. If so, trigger reconciliation engine.

      res.status(201).json(policy);
    } catch (err) {
      console.error("[POST /api/policies]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/policies/:id ────────────────────────────────────────────────────
router.get(
  "/:id",
  requireAuth,
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const policyId = req.params.id;

      const policy = await prisma.policy.findFirst({
        where: { id: policyId, agencyId: ctx.agencyId },
        include: {
          carrier: { select: { id: true, name: true } },
          producer: { select: { id: true, name: true } },
          transactions: {
            take: 20,
            orderBy: { transactionDate: "desc" },
            select: {
              id: true,
              transactionDate: true,
              paymentType: true,
              premium: true,
              agencyCommission: true,
              statementPeriod: true,
            },
          },
          missingPayments: {
            where: {
              status: {
                in: ["OPEN", "INVESTIGATING", "DISPUTED_WITH_CARRIER"],
              },
            },
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!policy) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      res.json(policy);
    } catch (err) {
      console.error("[GET /api/policies/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/policies/:id ──────────────────────────────────────────────────
const updatePolicySchema = z.object({
  body: z.object({
    insuredName: z.string().min(1).optional(),
    insuredDob: z.string().optional().nullable(),
    productType: z.string().min(1).optional(),
    effectiveDate: z.string().optional(),
    renewalDate: z.string().optional().nullable(),
    annualPremium: z
      .union([z.string(), z.number()])
      .transform(Number)
      .optional(),
    status: z.string().optional(),
    producerId: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
  }),
});

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateRequest(updatePolicySchema),
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const policyId = req.params.id;

      const existing = await prisma.policy.findFirst({
        where: { id: policyId, agencyId: ctx.agencyId },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      // carrierId and policyNumber are immutable
      const { carrierId: _c, policyNumber: _p, ...updateFields } = req.body;

      // Verify producer belongs to agency
      const producerInput = resolveProducerIdInput(updateFields.producerId);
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

      const data: Record<string, unknown> = {};
      if (updateFields.insuredName !== undefined)
        data.insuredName = updateFields.insuredName.trim();
      if (updateFields.insuredDob !== undefined)
        data.insuredDob = updateFields.insuredDob
          ? new Date(updateFields.insuredDob)
          : null;
      if (updateFields.productType !== undefined)
        data.productType = updateFields.productType.trim();
      if (updateFields.effectiveDate !== undefined)
        data.effectiveDate = new Date(updateFields.effectiveDate);
      if (updateFields.renewalDate !== undefined)
        data.renewalDate = updateFields.renewalDate
          ? new Date(updateFields.renewalDate)
          : null;
      if (updateFields.annualPremium !== undefined)
        data.annualPremium = Number(updateFields.annualPremium);
      if (updateFields.status !== undefined) data.status = updateFields.status;
      if (updateFields.producerId !== undefined)
        data.producerId = updateFields.producerId || null;
      if (updateFields.notes !== undefined)
        data.notes = updateFields.notes?.trim() || null;

      const policy = await prisma.policy.update({
        where: { id: policyId },
        data: data as any,
        include: {
          carrier: { select: { id: true, name: true } },
          producer: { select: { id: true, name: true } },
        },
      });

      res.json(policy);
    } catch (err) {
      console.error("[PATCH /api/policies/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── DELETE /api/policies/:id (soft-delete → TERMED) ──────────────────────────
router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const policyId = req.params.id;

      const existing = await prisma.policy.findFirst({
        where: { id: policyId, agencyId: ctx.agencyId },
        select: { id: true },
      });
      if (!existing) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      await prisma.policy.update({
        where: { id: policyId },
        data: { status: "TERMED" },
      });

      res.json({ success: true });
    } catch (err) {
      console.error("[DELETE /api/policies/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
