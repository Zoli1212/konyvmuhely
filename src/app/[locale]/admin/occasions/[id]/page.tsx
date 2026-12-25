import { notFound } from "next/navigation";

import { OccasionForm } from "@/components/admin/occasion-form";
import { resolvePage } from "@/lib/page-locale";
import { prisma } from "@/lib/prisma";
import { toLocalInput } from "@/lib/occasion-time";

export default async function EditOccasionPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  await resolvePage(params as Promise<{ locale: string }>);
  const { id } = await params;

  const [occasion, plans] = await Promise.all([
    prisma.occasion.findUnique({ where: { id }, include: { plan: true } }),
    prisma.plan.findMany({ orderBy: { kind: "asc" } }),
  ]);

  if (!occasion) notFound();

  return (
    <OccasionForm
      plans={plans}
      defaults={{
        id: occasion.id,
        kind: occasion.plan.kind,
        titleHu: occasion.titleHu,
        titleEn: occasion.titleEn ?? "",
        notesHu: occasion.notesHu ?? "",
        notesEn: occasion.notesEn ?? "",
        startsAt: toLocalInput(occasion.startsAt),
        durationMin: occasion.durationMin,
        joinUrl: occasion.joinUrl ?? "",
      }}
    />
  );
}
