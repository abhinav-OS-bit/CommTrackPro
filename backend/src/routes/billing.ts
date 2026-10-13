import { Router, Request, Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { PLAN_LIMITS } from "../utils/plan-limits";
import type { PlanTier } from "@prisma/client";
import {
  lemonSqueezySetup,
  createCheckout,
  cancelSubscription,
} from "@lemonsqueezy/lemonsqueezy.js";
import { env } from "../env";

lemonSqueezySetup({
  apiKey: env.LEMON_SQUEEZY_API_KEY || "",
});

const router = Router();

/**
 * Plan pricing (monthly). Used for display — actual billing will go through
 * a payment gateway in production.
 */
const PLAN_PRICING: Record<PlanTier, { monthly: number; annual: number }> = {
  TRIAL: { monthly: 0, annual: 0 },
  SOLO: { monthly: 149, annual: 1490 },
  AGENCY: { monthly: 299, annual: 2990 },
  AGENCY_PRO: { monthly: 399, annual: 3990 },
  ENTERPRISE: { monthly: 499, annual: 4790 },
};

/**
 * GET /api/billing
 * Returns the agency's current plan, usage stats, and available plans.
 */
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const ctx = await getAgencyContext(req, res);
      if (!ctx) return;

      const agency = await prisma.agency.findUnique({
        where: { id: ctx.agencyId },
        select: {
          planTier: true,
          trialEndsAt: true,
          lemonSqueezyCustomerId: true,
          lemonSqueezySubId: true,
          createdAt: true,
        },
      });

      if (!agency) {
        res.status(404).json({ error: "Agency not found" });
        return;
      }

      // Get current usage counts
      const [carrierCount, producerCount, userCount] = await Promise.all([
        prisma.carrier.count({
          where: { agencyId: ctx.agencyId, isArchived: false },
        }),
        prisma.producer.count({
          where: { agencyId: ctx.agencyId, isActive: true },
        }),
        prisma.user.count({
          where: { agencyId: ctx.agencyId, isActive: true },
        }),
      ]);

      const limits = PLAN_LIMITS[agency.planTier];

      // Build plan list with pricing
      const plans = (Object.keys(PLAN_LIMITS) as PlanTier[]).map((tier) => ({
        tier,
        name:
          tier === "AGENCY_PRO"
            ? "Agency Pro"
            : tier.charAt(0) + tier.slice(1).toLowerCase(),
        limits: {
          maxCarriers:
            PLAN_LIMITS[tier].maxCarriers === Infinity
              ? "Unlimited"
              : PLAN_LIMITS[tier].maxCarriers,
          maxProducers:
            PLAN_LIMITS[tier].maxProducers === Infinity
              ? "Unlimited"
              : PLAN_LIMITS[tier].maxProducers,
          maxUsers:
            PLAN_LIMITS[tier].maxUsers === Infinity
              ? "Unlimited"
              : PLAN_LIMITS[tier].maxUsers,
        },
        pricing: PLAN_PRICING[tier],
        isCurrent: tier === agency.planTier,
      }));

      res.json({
        currentPlan: agency.planTier,
        trialEndsAt: agency.trialEndsAt?.toISOString() ?? null,
        memberSince: agency.createdAt.toISOString(),
        hasPaymentMethod: !!(
          agency.lemonSqueezyCustomerId || agency.lemonSqueezySubId
        ),
        usage: {
          carriers: {
            used: carrierCount,
            limit: limits.maxCarriers === Infinity ? null : limits.maxCarriers,
          },
          producers: {
            used: producerCount,
            limit:
              limits.maxProducers === Infinity ? null : limits.maxProducers,
          },
          users: {
            used: userCount,
            limit: limits.maxUsers === Infinity ? null : limits.maxUsers,
          },
        },
        plans,
      });
    } catch (err) {
      console.error("[GET /api/billing]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * POST /api/billing/checkout
 * Generates a Lemon Squeezy checkout URL for the specified plan.
 */
router.post(
  "/checkout",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const agencyId = req.dbUser!.agencyId;
      const { planTier } = req.body as { planTier?: string };

      const validTiers: PlanTier[] = [
        "SOLO",
        "AGENCY",
        "AGENCY_PRO",
        "ENTERPRISE",
      ];
      if (!planTier || !validTiers.includes(planTier as PlanTier)) {
        res.status(400).json({
          error: "Invalid plan tier",
          validOptions: validTiers,
        });
        return;
      }

      if (planTier === "TRIAL") {
        res.status(400).json({ error: "Cannot checkout to TRIAL plan" });
        return;
      }

      const storeId = env.LEMON_SQUEEZY_STORE_ID;
      if (!storeId) {
        res
          .status(500)
          .json({ error: "Lemon Squeezy store ID not configured" });
        return;
      }

      const variantMap: Record<string, string> = {
        SOLO: env.LS_VARIANT_SOLO || "1",
        AGENCY: env.LS_VARIANT_AGENCY || "2",
        AGENCY_PRO: env.LS_VARIANT_AGENCY_PRO || "3",
        ENTERPRISE: env.LS_VARIANT_ENTERPRISE || "4",
      };

      const variantId = variantMap[planTier];

      // Create checkout
      const newCheckout = await createCheckout(storeId, variantId, {
        checkoutData: {
          email: (req.dbUser as any)!.email,
          custom: {
            agency_id: agencyId, // We use this in the webhook to map the subscription to the agency
          },
        },
      });

      if (newCheckout.error) {
        console.error("[Lemon Squeezy Checkout Error]", newCheckout.error);
        res.status(500).json({ error: "Failed to create checkout URL" });
        return;
      }

      res.json({
        success: true,
        checkoutUrl: newCheckout.data?.data.attributes.url,
      });
    } catch (err) {
      console.error("[POST /api/billing/checkout]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * POST /api/billing/cancel
 * Cancels the current subscription and reverts to TRIAL.
 */
router.post(
  "/cancel",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const agencyId = req.dbUser!.agencyId;

      const agency = await prisma.agency.findUnique({
        where: { id: agencyId },
        select: { lemonSqueezySubId: true },
      });

      if (agency?.lemonSqueezySubId) {
        await cancelSubscription(agency.lemonSqueezySubId);
      }

      const trialEnd = new Date();
      trialEnd.setDate(trialEnd.getDate() + 7); // Grace period

      await prisma.agency.update({
        where: { id: agencyId },
        data: {
          planTier: "TRIAL",
          trialEndsAt: trialEnd,
        },
      });

      res.json({
        success: true,
        message:
          "Subscription cancelled. You have a 7-day grace period before feature restrictions apply.",
        trialEndsAt: trialEnd.toISOString(),
      });
    } catch (err) {
      console.error("[POST /api/billing/cancel]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
