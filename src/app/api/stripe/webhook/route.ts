import { after } from "next/server";
import type Stripe from "stripe";

import {
  fulfillCheckoutSession,
  markCheckoutFailed,
  revokeRefundedOrder,
} from "@/lib/checkout";
import { env } from "@/lib/env";
import { completePurchase } from "@/lib/post-purchase";
import { sendWelcome } from "@/lib/occasion-mail";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { syncSubscriptionFromStripe } from "@/lib/subscriptions";
import type { Locale } from "@/i18n/config";

/**
 * Stripe webhook. This is the authoritative fulfilment path: entitlements are
 * granted here, from Stripe's own account of what was paid.
 *
 * Signature verification needs the exact bytes Stripe signed, so the body is
 * read as text and never parsed before verification.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * A finished subscription checkout: record the membership, then welcome them.
 *
 * The subscription is fetched rather than taken from the session, because the
 * session only carries its id - and the sync needs the status and the period
 * end that only the subscription object has.
 */
async function completeSubscriptionCheckout(
  session: Stripe.Checkout.Session,
): Promise<void> {
  const stripe = getStripe();
  if (!stripe) return;

  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;
  if (!subscriptionId) return;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const result = await syncSubscriptionFromStripe(subscription);
  if (!result.synced) {
    console.error("Subscription sync failed", subscriptionId, result.reason);
    return;
  }

  // The welcome talks to the mail provider, so it goes after the response for
  // the same reason the purchase receipt does.
  after(async () => {
    const row = await prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscription.id },
      include: { plan: true, user: { select: { email: true, locale: true } } },
    });
    if (!row) return;

    const locale: Locale =
      session.metadata?.locale === "en" || row.user.locale === "en"
        ? "en"
        : "hu";

    await sendWelcome({ email: row.user.email, locale, plan: row.plan });
  });
}

export async function POST(request: Request): Promise<Response> {
  const stripe = getStripe();
  const webhookSecret = env.stripeWebhookSecret;

  if (!stripe || !webhookSecret) {
    // 500 rather than 200: Stripe should keep retrying until the deployment
    // is actually configured, instead of discarding the event.
    return new Response("Stripe is not configured.", { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing stripe-signature header.", { status: 400 });
  }

  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      webhookSecret,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return new Response(`Signature verification failed: ${message}`, {
      status: 400,
    });
  }

  try {
    switch (event.type) {
      // Card payments land here; delayed methods arrive as the async variant.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        // One event type, two products. A subscription checkout carries no
        // book ids, so sending it down the order path would silently do
        // nothing and the new member would never be welcomed.
        if (event.data.object.mode === "subscription") {
          await completeSubscriptionCheckout(event.data.object);
          break;
        }

        const result = await fulfillCheckoutSession(event.data.object);

        // Stripe wants a prompt 2xx and retries on a slow one. Invoicing talks
        // to Számlázz.hu and emailing talks to Resend, neither of which belongs
        // on the critical path of acknowledging a payment - so they run after
        // the response has gone out.
        if (result.fulfilled && result.orderId) {
          const orderId = result.orderId;
          after(() => completePurchase(orderId));
        }
        break;
      }

      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        await markCheckoutFailed(event.data.object.id);
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object;
        const paymentIntentId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : charge.payment_intent?.id;

        // Partial refunds leave the purchase intact; only a full refund
        // withdraws access.
        if (paymentIntentId && charge.amount_refunded >= charge.amount) {
          await revokeRefundedOrder(paymentIntentId);
        }
        break;
      }

      // --- Memberships ---
      //
      // Stripe is the authority on whether someone is paid up; these events
      // are the only thing that writes the local copy. Every one of them
      // funnels into the same sync, so arriving out of order is harmless.
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await syncSubscriptionFromStripe(event.data.object);
        break;
      }

      // Renewals and failed renewals. Stripe also sends a subscription.updated
      // for these, but not always first - syncing here keeps the paid-up date
      // from lagging a whole billing period behind.
      case "invoice.paid":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice & {
          subscription?: string | Stripe.Subscription | null;
        };
        const subscriptionId =
          typeof invoice.subscription === "string"
            ? invoice.subscription
            : invoice.subscription?.id;

        if (subscriptionId) {
          const subscription =
            await stripe.subscriptions.retrieve(subscriptionId);
          await syncSubscriptionFromStripe(subscription);
        }
        break;
      }

      default:
        // Everything else is acknowledged and ignored.
        break;
    }
  } catch (error) {
    // A 500 makes Stripe retry with backoff, which is what we want for a
    // transient database problem.
    console.error("Stripe webhook handler failed", event.type, error);
    return new Response("Handler error.", { status: 500 });
  }

  return Response.json({ received: true });
}
