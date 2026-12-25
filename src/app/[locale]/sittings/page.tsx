import Link from "next/link";
import type { Metadata } from "next";

import { ArrowRightIcon } from "@/components/icons";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, localeTags } from "@/i18n/config";
import { requireUser } from "@/lib/auth-guard";
import { formatStart } from "@/lib/occasion-mail";
import { resolvePage } from "@/lib/page-locale";
import { routes } from "@/lib/routes";
import {
  activeKindsFor,
  joinUrlFor,
  subscriptionsFor,
  upcomingOccasions,
} from "@/lib/subscriptions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getDictionary(isLocale(locale) ? locale : "hu");
  // Joining links live here. Never index it.
  return { title: t.sittings.title, robots: { index: false, follow: false } };
}

/**
 * A member's own page: the sittings ahead, and the link to each.
 *
 * The link is also emailed, which is the primary channel. This page exists
 * for the mail that went to spam, and for the member who is already at their
 * desk with the browser open.
 */
export default async function SittingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, t } = await resolvePage(params);
  const user = await requireUser(locale, "/sittings");

  const [kinds, memberships] = await Promise.all([
    activeKindsFor(user.id),
    subscriptionsFor(user.id),
  ]);

  const occasions = await upcomingOccasions(kinds);
  const now = Date.now();

  const dateFormat = new Intl.DateTimeFormat(localeTags[locale], {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="shell py-14">
      <header className="border-b border-ink-800 pb-7">
        <h1 className="font-display text-[clamp(2rem,4.5vw,3rem)] leading-tight font-semibold text-paper">
          {t.sittings.title}
        </h1>
        <p className="mt-2 text-paper-dim">{t.sittings.lead}</p>
      </header>

      {kinds.length === 0 ? (
        <div className="panel mt-10 px-7 py-16 text-center">
          <p className="font-display text-xl text-paper">{t.sittings.empty}</p>
          <Link href={routes.plans(locale)} className="btn btn-primary mt-6">
            {t.sittings.emptyCta}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      ) : occasions.length === 0 ? (
        <p className="panel mt-10 px-7 py-16 text-center text-paper-dim">
          {t.sittings.none}
        </p>
      ) : (
        <ul className="mt-10 space-y-5">
          {occasions.map((occasion) => {
            const title =
              locale === "hu"
                ? occasion.titleHu
                : occasion.titleEn || occasion.titleHu;
            const notes =
              locale === "hu"
                ? occasion.notesHu
                : occasion.notesEn || occasion.notesHu;
            const planName =
              locale === "hu"
                ? occasion.plan.nameHu
                : occasion.plan.nameEn || occasion.plan.nameHu;

            const url = joinUrlFor(occasion, occasion.plan);
            const started = occasion.startsAt.getTime();
            const live =
              now >= started &&
              now <= started + occasion.durationMin * 60 * 1000;

            return (
              <li key={occasion.id} className="panel p-5 sm:p-6">
                <p className="text-xs tracking-wide text-mute uppercase">
                  {planName}
                </p>

                <h2 className="mt-1 font-display text-xl font-semibold text-paper">
                  {title}
                </h2>

                <p className="mt-1.5 text-sm text-paper-dim">
                  {formatStart(occasion.startsAt, locale)}
                  {live ? (
                    <span className="ml-2 rounded-full bg-gold-500/15 px-2 py-0.5 text-xs text-gold-200">
                      {t.sittings.live}
                    </span>
                  ) : null}
                </p>

                {notes ? (
                  <p className="mt-3 text-sm text-paper-dim">{notes}</p>
                ) : null}

                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="btn btn-primary mt-5"
                  >
                    {t.sittings.join}
                    <ArrowRightIcon className="h-4 w-4" />
                  </a>
                ) : (
                  <p className="mt-5 text-sm text-mute">{t.sittings.noLink}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <section className="mt-14 border-t border-ink-800 pt-8">
        <h2 className="font-display text-lg font-semibold text-paper">
          {t.sittings.membership}
        </h2>

        <ul className="mt-4 space-y-3">
          {memberships.map((membership) => {
            const planName =
              locale === "hu"
                ? membership.plan.nameHu
                : membership.plan.nameEn || membership.plan.nameHu;

            const note =
              membership.status === "PAST_DUE"
                ? t.sittings.statusPastDue
                : membership.status === "CANCELED"
                  ? t.sittings.statusCanceled
                  : membership.cancelAtPeriodEnd
                    ? t.sittings.cancelAtPeriodEnd
                    : null;

            const until = membership.currentPeriodEnd
              ? dateFormat.format(membership.currentPeriodEnd)
              : null;

            return (
              <li
                key={membership.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm"
              >
                <span className="text-paper">{planName}</span>
                {until ? (
                  <span className="text-mute">
                    {membership.cancelAtPeriodEnd
                      ? t.sittings.endsOn
                      : t.sittings.renewsOn}
                    : {until}
                  </span>
                ) : null}
                {note ? (
                  <span className="w-full text-xs text-paper-dim">{note}</span>
                ) : null}
              </li>
            );
          })}
        </ul>

        <Link
          href={routes.plans(locale)}
          className="mt-6 inline-flex items-center gap-1.5 text-sm text-gold-200 hover:text-gold-100"
        >
          {t.plans.title}
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </section>
    </div>
  );
}
