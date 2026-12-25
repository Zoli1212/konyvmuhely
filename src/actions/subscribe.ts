"use server";

import { redirect } from "next/navigation";

import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import type { PlanKind } from "@/generated/prisma/enums";
import { currentUser } from "@/lib/auth-guard";
import { readBilling } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { routes } from "@/lib/routes";
import { startSubscriptionCheckout } from "@/lib/subscriptions";
import type { CheckoutFormState } from "./form-state";

/**
 * Starting a membership.
 *
 * Shaped like `submitCheckout`, and for the same reasons: Stripe's own
 * address form cannot be limited to one country, so the shop collects the
 * billing details itself.
 *
 * There is no withdrawal waiver here. That requirement is about a download
 * beginning before the cooling-off period ends; a membership to live sittings
 * is a service, and the member can cancel at any time.
 */
export async function submitSubscription(
  _previous: CheckoutFormState,
  formData: FormData,
): Promise<CheckoutFormState> {
  const rawLocale = formData.get("locale");
  const locale: Locale = isLocale(
    typeof rawLocale === "string" ? rawLocale : undefined,
  )
    ? (rawLocale as Locale)
    : defaultLocale;

  const rawKind = formData.get("kind");
  const kind: PlanKind =
    rawKind === "PROGRAM" ? "PROGRAM" : "MEDITATION";

  const user = await currentUser();
  if (!user) {
    redirect(
      `${routes.login(locale)}?next=${encodeURIComponent(routes.plans(locale))}`,
    );
  }

  const { values, errors } = readBilling(formData);
  if (Object.keys(errors).length > 0) {
    return { errors, values, failed: false };
  }

  // Remembered for next time, exactly as the book checkout does.
  await prisma.user.update({
    where: { id: user.id },
    data: {
      billingName: values.name,
      billingZip: values.zip,
      billingCity: values.city,
      billingAddress: values.address,
      billingTaxId: values.taxId,
    },
  });

  const result = await startSubscriptionCheckout({
    userId: user.id,
    userEmail: user.email,
    kind,
    locale,
    billing: values,
  });

  if (!result.ok) {
    // Already a member: send them where the links are rather than showing a
    // form error for something that is not a mistake.
    if (result.reason === "already-subscribed") {
      redirect(routes.sittings(locale));
    }
    return { errors: {}, values, failed: true };
  }

  redirect(result.url);
}
