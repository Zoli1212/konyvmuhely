import { notFound } from "next/navigation";

import { OccasionForm } from "@/components/admin/occasion-form";
import { resolvePage } from "@/lib/page-locale";
import { prisma } from "@/lib/prisma";
import { nextRoundHourLocal } from "@/lib/occasion-time";

export default async function NewOccasionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  await resolvePage(params);

  const plans = await prisma.plan.findMany({ orderBy: { kind: "asc" } });
  if (plans.length === 0) notFound();

  return (
    <OccasionForm
      plans={plans}
      defaults={{
        kind: plans[0].kind,
        titleHu: "",
        titleEn: "",
        notesHu: "",
        notesEn: "",
        // A sensible default beats an empty field nobody can parse.
        startsAt: nextRoundHourLocal(),
        durationMin: 60,
        joinUrl: "",
      }}
    />
  );
}
