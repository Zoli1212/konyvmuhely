import Link from "next/link";

import {
  AnnounceButton,
  CancelOccasionButton,
} from "@/components/admin/announce-button";
import { formatStart } from "@/lib/occasion-mail";
import { resolvePage } from "@/lib/page-locale";
import { prisma } from "@/lib/prisma";
import { routes } from "@/lib/routes";
import { joinUrlFor } from "@/lib/subscriptions";

/**
 * Every sitting, newest first, with the one button that matters: send the
 * link. The page deliberately shows the resolved URL, because the commonest
 * mistake is a plan with no standing room and an occasion with no link of
 * its own — which sends a letter that says "not ready yet".
 */
export default async function AdminOccasionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await resolvePage(params);

  const occasions = await prisma.occasion.findMany({
    include: { plan: true },
    orderBy: { startsAt: "desc" },
    take: 60,
  });

  const activeCounts = await prisma.subscription.groupBy({
    by: ["planId"],
    where: { status: { in: ["ACTIVE", "TRIALING"] } },
    _count: { _all: true },
  });
  const liveMembers = new Map(
    activeCounts.map((row) => [row.planId, row._count._all]),
  );

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Link href={routes.adminNewOccasion(locale)} className="btn btn-primary">
          Új alkalom
        </Link>
      </div>

      {occasions.length === 0 ? (
        <p className="panel px-6 py-12 text-center text-paper-dim">
          Még nincs alkalom.
        </p>
      ) : (
        <ul className="space-y-4">
          {occasions.map((occasion) => {
            const url = joinUrlFor(occasion, occasion.plan);
            const members = liveMembers.get(occasion.planId) ?? 0;
            const past = occasion.startsAt.getTime() < Date.now();

            return (
              <li
                key={occasion.id}
                className={`panel p-5 ${occasion.canceledAt ? "opacity-55" : ""}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="font-display text-lg font-semibold text-paper">
                    {occasion.titleHu}
                  </h2>
                  <span className="text-xs tracking-wide text-mute uppercase">
                    {occasion.plan.nameHu} · {members} előfizető
                  </span>
                </div>

                <p className="mt-1 text-sm text-paper-dim">
                  {formatStart(occasion.startsAt, locale)} · {occasion.durationMin} perc
                  {occasion.canceledAt ? " · ELMARAD" : past ? " · elmúlt" : ""}
                </p>

                <p className="mt-2 text-xs break-all text-mute">
                  {url ? (
                    <>
                      Link: {url}
                      {occasion.joinUrl ? "" : " (a kör állandó linkje)"}
                    </>
                  ) : (
                    <span className="text-rose-300">
                      Nincs link — sem az alkalomnál, sem a körnél.
                    </span>
                  )}
                </p>

                {occasion.announcedAt ? (
                  <p className="mt-2 text-xs text-emerald-300/80">
                    Kiküldve: {formatStart(occasion.announcedAt, locale)} ·{" "}
                    {occasion.announcedTo} címre
                  </p>
                ) : null}

                {!occasion.canceledAt ? (
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <AnnounceButton
                      occasionId={occasion.id}
                      announcedTo={occasion.announcedTo}
                    />
                    <Link
                      href={routes.adminEditOccasion(locale, occasion.id)}
                      className="text-sm text-gold-200 hover:text-gold-100"
                    >
                      Szerkesztés
                    </Link>
                    <CancelOccasionButton occasionId={occasion.id} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
