import { NextResponse } from "next/server";

import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { routes } from "@/lib/routes";
import { getStripe } from "@/lib/stripe";
import { syncSubscriptionFromStripe } from "@/lib/subscriptions";

/**
 * Where Stripe returns a new member.
 *
 * Its only job is to make the membership visible immediately. The webhook is
 * still the authoritative path and does the same work; the sync is
 * idempotent, so whichever arrives first wins. Without this, a member who
 * lands back before the webhook does sees the sales page again and thinks
 * the payment failed.
 *
 * The welcome email is deliberately *not* sent here — that belongs to the
 * webhook alone, so a refreshed browser cannot send it twice.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);

  const localeParam = url.searchParams.get("locale");
  const locale: Locale = isLocale(localeParam ?? undefined)
    ? (localeParam as Locale)
    : defaultLocale;

  const target = new URL(routes.sittings(locale), url.origin);
  const sessionId = url.searchParams.get("session_id");
  const stripe = getStripe();

  if (sessionId && stripe) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;

      if (subscriptionId) {
        const subscription =
          await stripe.subscriptions.retrieve(subscriptionId);
        await syncSubscriptionFromStripe(subscription);
      }
    } catch (error) {
      // The webhook will still do it. Never leave the member on an error
      // page for something that resolves itself in seconds.
      console.error("Subscription return sync failed", error);
    }
  }

  return NextResponse.redirect(target, 303);
}
