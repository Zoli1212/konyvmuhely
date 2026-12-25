/**
 * Creates the two memberships, once.
 *
 *   DATABASE_URL=... npx tsx scripts/seed-plans.mts
 *
 * Re-running is safe: a plan is matched on its kind and updated rather than
 * duplicated, and the Stripe price id is never cleared by a re-run — that is
 * set in the admin page and must survive a reseed.
 */
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client.ts";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Not present.
  }
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const PLANS = [
  {
    kind: "MEDITATION" as const,
    nameHu: "Meditációs kör",
    nameEn: "Meditation circle",
    descriptionHu:
      "Élő, vezetett meditációk. Minden alkalom előtt e-mailben megkapod a csatlakozási linket, és az alkalmaid a saját oldaladon is ott vannak.",
    descriptionEn:
      "Live, guided meditations. The joining link arrives by email before every sitting, and your sittings are listed on your own page.",
    priceMinor: 490000,
  },
  {
    kind: "PROGRAM" as const,
    nameHu: "Programok",
    nameEn: "Programmes",
    descriptionHu:
      "Hosszabb, végigvezetett programok élőben. Minden alkalom előtt e-mailben megkapod a csatlakozási linket.",
    descriptionEn:
      "Longer programmes, worked through live. The joining link arrives by email before every session.",
    priceMinor: 990000,
  },
];

for (const plan of PLANS) {
  const existing = await prisma.plan.findUnique({ where: { kind: plan.kind } });

  if (existing) {
    await prisma.plan.update({
      where: { kind: plan.kind },
      data: {
        nameHu: plan.nameHu,
        nameEn: plan.nameEn,
        descriptionHu: plan.descriptionHu,
        descriptionEn: plan.descriptionEn,
        // The price and the Stripe id are left alone: both are set in the
        // admin page once Stripe is wired up, and a reseed must not undo that.
      },
    });
    console.log(`frissítve: ${plan.kind} (ár és Stripe-azonosító érintetlen)`);
  } else {
    await prisma.plan.create({ data: plan });
    console.log(
      `létrehozva: ${plan.kind} — ${plan.priceMinor / 100} Ft / hó, Stripe-azonosító még nincs`,
    );
  }
}

const all = await prisma.plan.findMany({ orderBy: { kind: "asc" } });
console.log("\nkörök:");
for (const p of all) {
  console.log(
    `  ${p.kind.padEnd(10)} ${String(p.priceMinor / 100).padStart(6)} Ft/hó  ` +
      `stripe: ${p.stripePriceId ?? "—"}  link: ${p.standingUrl ?? "—"}`,
  );
}

await prisma.$disconnect();
