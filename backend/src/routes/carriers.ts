import { Router, Request, Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import { requireActivePlan } from "../middleware/requireActivePlan";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { checkCarrierLimit } from "../utils/plan-limits";

const router = Router();

// ─── GET /api/carriers ────────────────────────────────────────────────────────
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const includeArchived = req.query.includeArchived === "true";

      const carriers = await prisma.carrier.findMany({
        where: {
          agencyId: ctx.agencyId,
          ...(includeArchived ? {} : { isArchived: false }),
        },
        include: {
          schedules: {
            orderBy: [{ productType: "asc" }, { policyYear: "asc" }],
          },
          _count: { select: { policies: { where: { status: "ACTIVE" } } } },
        },
        orderBy: { name: "asc" },
      });

      res.json(carriers);
    } catch (err) {
      console.error("[GET /api/carriers]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── POST /api/carriers ───────────────────────────────────────────────────────
router.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  requireActivePlan,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const {
        name,
        naic,
        lineOfBusiness,
        paymentFrequency,
        contactName,
        contactEmail,
        contactPhone,
        portalUrl,
        notes,
      } = req.body;

      // Validation
      if (!name || typeof name !== "string") {
        res
          .status(400)
          .json({
            error: "Validation failed",
            details: { name: "Name is required" },
          });
        return;
      }
      if (
        !lineOfBusiness ||
        !Array.isArray(lineOfBusiness) ||
        lineOfBusiness.length === 0
      ) {
        res
          .status(400)
          .json({
            error: "Validation failed",
            details: {
              lineOfBusiness: "At least one line of business is required",
            },
          });
        return;
      }

      // Plan limit check
      const allowed = await checkCarrierLimit(ctx.agencyId, ctx.planTier);
      if (!allowed) {
        res
          .status(403)
          .json({
            error: "Plan limit reached",
            upgradeUrl: "/settings/billing",
          });
        return;
      }

      const carrier = await prisma.carrier.create({
        data: {
          agencyId: ctx.agencyId,
          name: name.trim(),
          naic: naic?.trim() || null,
          lineOfBusiness,
          paymentFrequency: paymentFrequency ?? "MONTHLY",
          contactName: contactName?.trim() || null,
          contactEmail: contactEmail?.trim() || null,
          contactPhone: contactPhone?.trim() || null,
          portalUrl: portalUrl?.trim() || null,
          notes: notes?.trim() || null,
        },
        include: { schedules: true },
      });

      res.status(201).json(carrier);
    } catch (err) {
      console.error("[POST /api/carriers]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/carriers/:id ────────────────────────────────────────────────────
router.get(
  "/:id",
  requireAuth,
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const carrierId = req.params.id;

      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId },
        include: {
          schedules: {
            orderBy: [{ productType: "asc" }, { policyYear: "asc" }],
          },
          _count: { select: { policies: true } },
          statements: { take: 5, orderBy: { createdAt: "desc" } },
        },
      });

      if (!carrier) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      res.json(carrier);
    } catch (err) {
      console.error("[GET /api/carriers/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/carriers/:id ──────────────────────────────────────────────────
router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const carrierId = req.params.id;

      // Verify ownership
      const existing = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId },
      });
      if (!existing) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      const {
        name,
        naic,
        lineOfBusiness,
        paymentFrequency,
        contactName,
        contactEmail,
        contactPhone,
        portalUrl,
        notes,
      } = req.body;

      const carrier = await prisma.carrier.update({
        where: { id: carrierId },
        data: {
          ...(name !== undefined && { name: name.trim() }),
          ...(naic !== undefined && { naic: naic?.trim() || null }),
          ...(lineOfBusiness !== undefined && { lineOfBusiness }),
          ...(paymentFrequency !== undefined && { paymentFrequency }),
          ...(contactName !== undefined && {
            contactName: contactName?.trim() || null,
          }),
          ...(contactEmail !== undefined && {
            contactEmail: contactEmail?.trim() || null,
          }),
          ...(contactPhone !== undefined && {
            contactPhone: contactPhone?.trim() || null,
          }),
          ...(portalUrl !== undefined && {
            portalUrl: portalUrl?.trim() || null,
          }),
          ...(notes !== undefined && { notes: notes?.trim() || null }),
        },
        include: { schedules: true },
      });

      res.json(carrier);
    } catch (err) {
      console.error("[PATCH /api/carriers/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── DELETE /api/carriers/:id ─────────────────────────────────────────────────
router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const carrierId = req.params.id;

      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId },
        include: {
          _count: {
            select: {
              policies: { where: { status: "ACTIVE" } },
              transactions: true,
            },
          },
        },
      });

      if (!carrier) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      // Cannot archive carrier with active policies
      if (carrier._count.policies > 0) {
        res.status(409).json({
          error:
            "Cannot archive carrier with active policies. Term the policies first.",
        });
        return;
      }

      // Archive (soft-delete) — always archive, never hard delete
      await prisma.carrier.update({
        where: { id: carrierId },
        data: { isArchived: true },
      });

      res.json({ success: true });
    } catch (err) {
      console.error("[DELETE /api/carriers/:id]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── GET /api/carriers/:id/schedule ───────────────────────────────────────────
router.get(
  "/:id/schedule",
  requireAuth,
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const carrierId = req.params.id;

      // Verify the carrier belongs to the agency
      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId },
        select: { id: true },
      });
      if (!carrier) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      const schedules = await prisma.commissionSchedule.findMany({
        where: { carrierId },
        orderBy: [{ productType: "asc" }, { policyYear: "asc" }],
      });

      res.json(schedules);
    } catch (err) {
      console.error("[GET /api/carriers/:id/schedule]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── POST /api/carriers/:id/schedule ──────────────────────────────────────────
router.post(
  "/:id/schedule",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const carrierId = req.params.id;

      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId },
        select: { id: true },
      });
      if (!carrier) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      const {
        productType,
        policyYear,
        rateType,
        rateValue,
        effectiveFrom,
        effectiveTo,
        notes,
      } = req.body;

      if (!productType || policyYear === undefined || rateValue === undefined) {
        res.status(400).json({
          error: "Validation failed",
          details: {
            productType: "Required",
            policyYear: "Required",
            rateValue: "Required",
          },
        });
        return;
      }

      const schedule = await prisma.commissionSchedule.create({
        data: {
          carrierId,
          productType: productType.trim(),
          policyYear: Number(policyYear),
          rateType: rateType ?? "PERCENTAGE",
          rateValue: Number(rateValue),
          effectiveFrom: effectiveFrom ? new Date(effectiveFrom) : new Date(),
          effectiveTo: effectiveTo ? new Date(effectiveTo) : null,
          notes: notes?.trim() || null,
        },
      });

      res.status(201).json(schedule);
    } catch (err) {
      console.error("[POST /api/carriers/:id/schedule]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── DELETE /api/carriers/:id/schedule/:scheduleId ────────────────────────────
router.delete(
  "/:id/schedule/:scheduleId",
  requireAuth,
  requireRole("ADMIN"),
  async (
    req: Request<{ id: string; scheduleId: string }>,
    res: Response,
  ): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const carrierId = req.params.id;
      const scheduleId = req.params.scheduleId;

      // Verify carrier ownership
      const carrier = await prisma.carrier.findFirst({
        where: { id: carrierId, agencyId: ctx.agencyId },
        select: { id: true },
      });
      if (!carrier) {
        res.status(404).json({ error: "Not found" });
        return;
      }

      // Verify the schedule belongs to this carrier
      const schedule = await prisma.commissionSchedule.findFirst({
        where: { id: scheduleId, carrierId },
      });
      if (!schedule) {
        res.status(404).json({ error: "Schedule entry not found" });
        return;
      }

      await prisma.commissionSchedule.delete({ where: { id: scheduleId } });

      res.json({ success: true });
    } catch (err) {
      console.error("[DELETE /api/carriers/:id/schedule/:scheduleId]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
