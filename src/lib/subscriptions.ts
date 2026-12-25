import type Stripe from "stripe";

import type { Locale } from "@/i18n/config";
import type { PlanKind, SubscriptionStatus } from "@/generated/prisma/enums";
import { prisma } from "./prisma";
import { routes } from "./routes";
import { siteUrl } from "./env";
import { getStripe, stripeLocale } from "./stripe";
import { ensureStripeCustomer } from "./checkout";
import { type BillingDetails } from "./billing";

/**
 * Standing memberships: the meditations and the programmes.
 *
 * What a member buys is access to live sittings, so the thing delivered is a
 * meeting link rather than a file. The link is an opaque URL, which is why
 * nothing here knows or cares whether it points at Zoom, Google Meet or
 * Teams.
 *
 * Stripe owns the billing truth. Everything in the database is a copy kept
 * current by the webhook, so that rendering a page never needs a round trip
 * to Stripe - and so that a Stripe outage degrades to "stale" rather than
 * "nobody can get in".
 */

/** Statuses that let someone through the door. */
const GRANTING: SubscriptionStatus[] = ["ACTIVE", "TRIALING"];

export type StartSubscriptionResult =
  | { ok: true; url: string }
  | {
      ok: false;
      reason:
        | "stripe-unconfigured"
        | "plan-missing"
        | "plan-not-sellable"
        | "already-subscribed";
    };

/**
 * Sends someone to Stripe to start a membership.
 *
 * Unlike the book checkout there is no local PENDING row: a half-finished
 * subscription has no meaning, and Stripe will tell us about the real one.
 */
export async function startSubscriptionCheckout(params: {
  userId: string;
  userEmail: string;
  kind: PlanKind;
  locale: Locale;
  billing: BillingDetails;
}): Promise<StartSubscriptionResult> {
  const stripe = getStripe();
  if (!stripe) return { ok: false, reason: "stripe-unconfigured" };

  const plan = await prisma.plan.findUnique({ where: { kind: params.kind } });
  if (!plan || !plan.active) return { ok: false, reason: "plan-missing" };
  if (!plan.stripePriceId) return { ok: false, reason: "plan-not-sellable" };

  // A second membership on the same plan would bill twice for one seat.
  if (await hasActiveSubscription(params.userId, params.kind)) {
    return { ok: false, reason: "already-subscribed" };
  }

  const base = siteUrl();
  const customerId = await ensureStripeCustomer(stripe, params);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: plan.stripePriceId, quantity: 1 }],
    locale: stripeLocale[params.locale],
    customer: customerId,
    success_url: `${base}${routes.subscribeReturn(params.locale)}`,
    cancel_url: `${base}${routes.subscribeCancelled(params.locale)}`,
    // The webhook rebuilds the membership from these, so fulfilment does not
    // depend on the browser coming back.
    metadata: {
      userId: params.userId,
      planId: plan.id,
      planKind: plan.kind,
      locale: params.locale,
    },
    subscription_data: {
      metadata: { userId: params.userId, planId: plan.id, planKind: plan.kind },
    },
    // Same reason as the book checkout: this shop sells to Hungary only and
    // the address is already locked onto the Customer.
    customer_update: { address: "never", name: "never" },
  });

  if (!session.url) return { ok: false, reason: "stripe-unconfigured" };
  return { ok: true, url: session.url };
}

/** Narrows Stripe's status vocabulary to the five the shop reacts to. */
function toLocalStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case "active":
      return "ACTIVE";
    case "trialing":
      return "TRIALING";
    case "past_due":
    case "unpaid":
      return "PAST_DUE";
    case "canceled":
    case "incomplete_expired":
      return "CANCELED";
    default:
      // incomplete, paused, and anything Stripe adds later: no access, but
      // not the same as cancelled, so the member is not told they left.
      return "INCOMPLETE";
  }
}

/**
 * Writes one Stripe subscription into the local table.
 *
 * Idempotent and order-independent: webhooks arrive out of order often
 * enough that "last write wins" would flip a cancelled membership back on.
 * The unique key is the Stripe id, so a replay updates rather than inserts.
 */
export async function syncSubscriptionFromStripe(
  subscription: Stripe.Subscription,
): Promise<{ synced: boolean; reason?: string }> {
  const userId = subscription.metadata?.userId;
  const planId = subscription.metadata?.planId;

  // Fall back to the price when the metadata is missing - a subscription
  // created in the Stripe dashboard by hand has none.
  const priceId = subscription.items.data[0]?.price?.id;

  const plan = planId
    ? await prisma.plan.findUnique({ where: { id: planId } })
    : priceId
      ? await prisma.plan.findFirst({ where: { stripePriceId: priceId } })
      : null;

  if (!plan) return { synced: false, reason: "no matching plan" };

  const user = userId
    ? await prisma.user.findUnique({ where: { id: userId } })
    : await prisma.user.findFirst({
        where: {
          stripeCustomerId:
            typeof subscription.customer === "string"
              ? subscription.customer
              : subscription.customer.id,
        },
      });

  if (!user) return { synced: false, reason: "no matching user" };

  const status = toLocalStatus(subscription.status);
  const periodEnd = currentPeriodEnd(subscription);

  const data = {
    status,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
    canceledAt: subscription.canceled_at
      ? new Date(subscription.canceled_at * 1000)
      : null,
  };

  await prisma.subscription.upsert({
    where: { stripeSubscriptionId: subscription.id },
    create: {
      userId: user.id,
      planId: plan.id,
      stripeSubscriptionId: subscription.id,
      ...data,
    },
    update: data,
  });

  return { synced: true };
}

/**
 * Where the paid-up period ends.
 *
 * Stripe moved this field from the subscription onto its items; reading both
 * keeps this working across API versions rather than silently returning null
 * and making every membership look unpaid.
 */
function currentPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const onItem = subscription.items.data[0]?.current_period_end;
  const onSub = (subscription as unknown as { current_period_end?: number })
    .current_period_end;
  const seconds = onItem ?? onSub;
  return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

export async function hasActiveSubscription(
  userId: string,
  kind: PlanKind,
): Promise<boolean> {
  const found = await prisma.subscription.findFirst({
    where: { userId, status: { in: GRANTING }, plan: { kind } },
    select: { id: true },
  });
  return found !== null;
}

/** Every membership this person holds, whether or not it still grants access. */
export async function subscriptionsFor(userId: string) {
  return prisma.subscription.findMany({
    where: { userId },
    include: { plan: true },
    orderBy: { createdAt: "asc" },
  });
}

/** The plan kinds this person may currently attend. */
export async function activeKindsFor(userId: string): Promise<PlanKind[]> {
  const rows = await prisma.subscription.findMany({
    where: { userId, status: { in: GRANTING } },
    select: { plan: { select: { kind: true } } },
  });
  return rows.map((r) => r.plan.kind);
}

export function grantsAccess(status: SubscriptionStatus): boolean {
  return GRANTING.includes(status);
}

/**
 * The link a member clicks to attend.
 *
 * An occasion may carry its own URL; otherwise it inherits the plan's
 * standing room. Returning null is a real answer: it means the sitting has
 * been scheduled but has nowhere to meet yet.
 */
export function joinUrlFor(
  occasion: { joinUrl: string | null },
  plan: { standingUrl: string | null },
): string | null {
  return occasion.joinUrl?.trim() || plan.standingUrl?.trim() || null;
}

/**
 * Sittings a member may see: everything still ahead, plus anything that
 * started recently enough to still be running.
 */
export async function upcomingOccasions(kinds: PlanKind[], now = new Date()) {
  if (kinds.length === 0) return [];
  // An hour of slack so a sitting does not vanish from the page the moment it
  // starts - that is exactly when a latecomer is looking for the link.
  const from = new Date(now.getTime() - 60 * 60 * 1000);
  return prisma.occasion.findMany({
    where: {
      canceledAt: null,
      startsAt: { gte: from },
      plan: { kind: { in: kinds } },
    },
    include: { plan: true },
    orderBy: { startsAt: "asc" },
  });
}
