import { Router, Request, Response } from "express";
import crypto from "crypto";
import prisma from "../lib/prisma";
import type { PlanTier } from "@prisma/client";
import { sendPaymentFailed } from "../lib/email";

const router = Router();

// Lemon Squeezy requires the raw body to verify the webhook signature.
// This route should be mounted before express.json() middleware.
import express from "express";
import { env } from "../env";

router.post(
  "/lemonsqueezy",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const secret = env.LEMON_SQUEEZY_WEBHOOK_SECRET;
      if (!secret) {
        res.status(500).json({ error: "Webhook secret not configured" });
        return;
      }

      const hmac = crypto.createHmac("sha256", secret);
      const digest = Buffer.from(hmac.update(req.body).digest("hex"), "utf8");
      const signature = Buffer.from(req.get("X-Signature") || "", "utf8");

      if (
        digest.length !== signature.length ||
        !crypto.timingSafeEqual(digest, signature)
      ) {
        res.status(403).json({ error: "Invalid signature" });
        return;
      }

      const payload = JSON.parse(req.body.toString());
      const eventName = payload.meta.event_name;
      const customData = payload.meta.custom_data || {};
      const agencyId = customData.agency_id;

      const attributes = payload.data.attributes;

      if (!agencyId && eventName.startsWith("subscription_")) {
        console.error(
          "[Lemon Squeezy Webhook] Missing agency_id in custom data",
        );
        res.status(400).json({ error: "Missing agency_id" });
        return;
      }

      console.log(
        `[Lemon Squeezy Webhook] Processing event: ${eventName} for agency: ${agencyId}`,
      );

      switch (eventName) {
        case "subscription_created":
        case "subscription_updated": {
          const subscriptionId = String(payload.data.id);

          let status = attributes.status; // active, past_due, unpaid, cancelled, expired, etc.
          let variantId = String(attributes.variant_id);
          let customerId = String(attributes.customer_id);
          let endsAt = attributes.ends_at ? new Date(attributes.ends_at) : null;

          // Fetch the absolutely latest state from the API to avoid out-of-order webhook race conditions
          try {
            const apiRes = await fetch(
              `https://api.lemonsqueezy.com/v1/subscriptions/${subscriptionId}`,
              {
                headers: {
                  Accept: "application/vnd.api+json",
                  "Content-Type": "application/vnd.api+json",
                  Authorization: `Bearer ${env.LEMON_SQUEEZY_API_KEY}`,
                },
              },
            );
            if (apiRes.ok) {
              const subData = (await apiRes.json()) as any;
              const attrs = subData.data.attributes;
              status = attrs.status;
              variantId = String(attrs.variant_id);
              customerId = String(attrs.customer_id);
              endsAt = attrs.ends_at ? new Date(attrs.ends_at) : null;
            } else {
              console.warn(
                `[Lemon Squeezy Webhook] Failed to fetch latest subscription data for ${subscriptionId}. Using payload data.`,
              );
            }
          } catch (err) {
            console.error(
              `[Lemon Squeezy Webhook] Error fetching subscription ${subscriptionId}:`,
              err,
            );
          }

          let planTier: PlanTier = "TRIAL";
          if (variantId === env.LS_VARIANT_SOLO) planTier = "SOLO";
          else if (variantId === env.LS_VARIANT_AGENCY) planTier = "AGENCY";
          else if (variantId === env.LS_VARIANT_AGENCY_PRO)
            planTier = "AGENCY_PRO";
          else if (variantId === env.LS_VARIANT_ENTERPRISE)
            planTier = "ENTERPRISE";

          let isActive = false;
          if (["active", "past_due", "on_trial"].includes(status)) {
            isActive = true;
          }

          await prisma.agency.update({
            where: { id: agencyId },
            data: {
              planTier,
              lemonSqueezyCustomerId: customerId,
              lemonSqueezySubId: subscriptionId,
              isActive,
              ...(endsAt ? { trialEndsAt: endsAt } : {}), // Sometimes they store expiry here
            },
          });
          break;
        }

        case "subscription_cancelled":
        case "subscription_expired": {
          const subscriptionId = String(payload.data.id);
          const agency = await prisma.agency.findUnique({
            where: { id: agencyId },
            select: { lemonSqueezySubId: true },
          });

          // Only downgrade if the cancelled subscription is currently active for the agency
          if (agency && agency.lemonSqueezySubId === subscriptionId) {
            await prisma.agency.update({
              where: { id: agencyId },
              data: {
                planTier: "TRIAL",
                isActive: false,
              },
            });
          }
          break;
        }

        case "subscription_payment_failed": {
          console.log(`Payment failed for subscription ID: ${payload.data.id}`);
          const admin = await prisma.user.findFirst({
            where: { agencyId, role: "ADMIN" },
          });
          if (admin) {
            await sendPaymentFailed(admin.email);
          }
          break;
        }

        default:
          console.log(`[Lemon Squeezy Webhook] Unhandled event: ${eventName}`);
      }

      res.status(200).json({ success: true });
    } catch (err) {
      console.error("[POST /api/webhooks/lemonsqueezy]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
