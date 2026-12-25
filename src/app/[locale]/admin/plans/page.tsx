import { PlanForm } from "@/components/admin/plan-form";
import { resolvePage } from "@/lib/page-locale";
import { prisma } from "@/lib/prisma";

/**
 * The two memberships and their settings.
 *
 * The admin layout already guards the whole section; the actions guard
 * themselves as well, because they are reachable without this page.
 */
export default async function AdminPlansPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  await resolvePage(params);

  const [plans, counts] = await Promise.all([
    prisma.plan.findMany({ orderBy: { kind: "asc" } }),
    prisma.subscription.groupBy({
      by: ["planId", "status"],
      _count: { _all: true },
    }),
  ]);

  const activeByPlan = new Map<string, number>();
  for (const row of counts) {
    if (row.status === "ACTIVE" || row.status === "TRIALING") {
      activeByPlan.set(
        row.planId,
        (activeByPlan.get(row.planId) ?? 0) + row._count._all,
      );
    }
  }

  return (
    <div className="space-y-6">
      {plans.map((plan) => (
        <div key={plan.id}>
          <p className="mb-2 text-sm text-paper-dim">
            Élő előfizető: {activeByPlan.get(plan.id) ?? 0}
          </p>
          <PlanForm plan={plan} />
        </div>
      ))}

      {plans.length === 0 ? (
        <p className="panel px-6 py-12 text-center text-paper-dim">
          Még nincs előfizetési kör. Futtasd le:{" "}
          <code className="font-mono text-sm">
            npx tsx scripts/seed-plans.mts
          </code>
        </p>
      ) : null}
    </div>
  );
}
