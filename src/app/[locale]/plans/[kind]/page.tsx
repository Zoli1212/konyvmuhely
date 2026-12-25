import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

import { SubscribeForm } from "@/components/subscribe-form";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale } from "@/i18n/config";
import type { PlanKind } from "@/generated/prisma/enums";
import { requireUser } from "@/lib/auth-guard";
import { formatMoney } from "@/lib/money";
import { resolvePage } from "@/lib/page-locale";
import { prisma } from "@/lib/prisma";
import { routes } from "@/lib/routes";
import { hasActiveSubscription } from "@/lib/subscriptions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getDictionary(isLocale(locale) ? locale : "hu");
  // Billing details are on this page; keep it out of the index.
  return { title: t.plans.subscribe, robots: { index: false } };
}

function readKind(raw: string): PlanKind | null {
  if (raw === "meditation") return "MEDITATION";
  if (raw === "program") return "PROGRAM";
  return null;
}

/** Billing details, then Stripe. */
export default async function SubscribePage({
  params,
}: {
  params: Promise<{ locale: string; kind: string }>;
}) {
  const { locale, t } = await resolvePage(
    params as Promise<{ locale: string }>,
  );
  const { kind: rawKind } = await params;

  const kind = readKind(rawKind);
  if (!kind) notFound();

  const plan = await prisma.plan.findUnique({ where: { kind } });
  if (!plan || !plan.active || !plan.stripePriceId) notFound();

  const user = await requireUser(locale, `/plans/${rawKind}`);

  // Already in: there is nothing to buy, and the links are elsewhere.
  if (await hasActiveSubscription(user.id, kind)) {
    redirect(routes.sittings(locale));
  }

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      name: true,
      billingName: true,
      billingZip: true,
      billingCity: true,
      billingAddress: true,
      billingTaxId: true,
    },
  });

  const name = locale === "hu" ? plan.nameHu : plan.nameEn || plan.nameHu;

  return (
    <div className="shell py-14">
      <header className="border-b border-ink-800 pb-7">
        <h1 className="font-display text-[clamp(1.8rem,4vw,2.6rem)] leading-tight font-semibold text-paper">
          {name}
        </h1>
        <p className="mt-2 flex items-baseline gap-1.5">
          <span className="font-display text-2xl font-semibold text-gold-300">
            {formatMoney(plan.priceMinor, plan.currency, locale)}
          </span>
          <span className="text-sm text-mute">{t.plans.monthly}</span>
        </p>
      </header>

      <div className="mt-10 max-w-xl">
        <SubscribeForm
          locale={locale}
          kind={kind}
          defaults={{
            name: profile?.billingName ?? profile?.name ?? "",
            zip: profile?.billingZip ?? "",
            city: profile?.billingCity ?? "",
            address: profile?.billingAddress ?? "",
            taxId: profile?.billingTaxId ?? "",
          }}
          labels={{
            billingHeading: t.billing.billingHeading,
            billingLead: t.billing.billingLead,
            name: t.billing.name,
            namePlaceholder: t.billing.namePlaceholder,
            zip: t.billing.zip,
            city: t.billing.city,
            address: t.billing.address,
            addressPlaceholder: t.billing.addressPlaceholder,
            country: t.billing.country,
            countryNote: t.billing.countryNote,
            taxId: t.billing.taxId,
            taxIdHint: t.billing.taxIdHint,
            optional: t.billing.optional,
            submit: t.plans.subscribe,
            pending: t.common.loading,
            failed: t.billing.failed,
            errorName: t.billing.errorName,
            errorZip: t.billing.errorZip,
            errorCity: t.billing.errorCity,
            errorAddress: t.billing.errorAddress,
            errorTaxId: t.billing.errorTaxId,
          }}
        />
      </div>
    </div>
  );
}
