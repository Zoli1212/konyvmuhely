import Link from "next/link";
import type { Metadata } from "next";

import { ArrowRightIcon } from "@/components/icons";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale } from "@/i18n/config";
import { currentUser } from "@/lib/auth-guard";
import { formatMoney } from "@/lib/money";
import { resolvePage } from "@/lib/page-locale";
import { prisma } from "@/lib/prisma";
import { routes } from "@/lib/routes";
import { activeKindsFor } from "@/lib/subscriptions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getDictionary(isLocale(locale) ? locale : "hu");
  return { title: t.plans.title, description: t.plans.lead };
}

/**
 * The two memberships, side by side.
 *
 * Public: the point is to be found. What is never public is the joining
 * link, which lives behind /sittings and in the member's inbox.
 */
export default async function PlansPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ cancelled?: string }>;
}) {
  const { locale, t } = await resolvePage(params);
  const { cancelled } = await searchParams;

  const [plans, user] = await Promise.all([
    prisma.plan.findMany({ where: { active: true }, orderBy: { kind: "asc" } }),
    currentUser(),
  ]);

  const mine = user ? await activeKindsFor(user.id) : [];

  return (
    <div className="shell py-14">
      <header className="border-b border-ink-800 pb-7">
        <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-tight font-semibold text-paper">
          {t.plans.title}
        </h1>
        <p className="mt-2 max-w-2xl text-paper-dim">{t.plans.lead}</p>
      </header>

      {cancelled ? (
        <p className="panel mt-8 px-5 py-4 text-sm text-paper-dim">
          {t.plans.cancelled}
        </p>
      ) : null}

      {plans.length === 0 ? (
        <p className="panel mt-10 px-7 py-16 text-center text-paper-dim">
          {t.plans.notSellable}
        </p>
      ) : (
        <div className="mt-10 grid gap-7 md:grid-cols-2">
          {plans.map((plan) => {
            const name = locale === "hu" ? plan.nameHu : plan.nameEn || plan.nameHu;
            const description =
              locale === "hu"
                ? plan.descriptionHu
                : plan.descriptionEn || plan.descriptionHu;
            const subscribed = mine.includes(plan.kind);
            const sellable = Boolean(plan.stripePriceId);

            return (
              <section key={plan.id} className="panel flex flex-col p-6 sm:p-7">
                <h2 className="font-display text-2xl font-semibold text-paper">
                  {name}
                </h2>

                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-semibold text-gold-300">
                    {formatMoney(plan.priceMinor, plan.currency, locale)}
                  </span>
                  <span className="text-sm text-mute">{t.plans.monthly}</span>
                </p>

                <p className="mt-4 text-paper-dim">{description}</p>

                <ul className="mt-6 space-y-2 text-sm text-paper-dim">
                  <li>· {t.plans.benefitLink}</li>
                  <li>· {t.plans.benefitPage}</li>
                  <li>· {t.plans.benefitCancel}</li>
                </ul>

                <div className="mt-auto pt-7">
                  {subscribed ? (
                    <Link
                      href={routes.sittings(locale)}
                      className="btn btn-secondary w-full"
                    >
                      {t.plans.seeSittings}
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                  ) : !sellable ? (
                    <p className="text-sm text-mute">{t.plans.notSellable}</p>
                  ) : (
                    <Link
                      href={`${routes.plans(locale)}/${plan.kind.toLowerCase()}`}
                      className="btn btn-primary w-full"
                    >
                      {user ? t.plans.subscribe : t.plans.signInFirst}
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
