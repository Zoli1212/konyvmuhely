-- Subscriptions: two standing memberships (meditations, programmes) that give
-- access to live sittings. Hand-written like the shelf migrations before it,
-- because this project has no shadow database to diff against.

CREATE TYPE "PlanKind" AS ENUM ('MEDITATION', 'PROGRAM');

CREATE TYPE "SubscriptionStatus" AS ENUM (
  'ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELED', 'INCOMPLETE'
);

CREATE TABLE "Plan" (
    "id" TEXT NOT NULL,
    "kind" "PlanKind" NOT NULL,
    "nameHu" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "descriptionHu" TEXT NOT NULL,
    "descriptionEn" TEXT,
    "priceMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'huf',
    "stripePriceId" TEXT,
    "standingUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Plan_kind_key" ON "Plan"("kind");

CREATE TABLE "Occasion" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "titleHu" TEXT NOT NULL,
    "titleEn" TEXT,
    "notesHu" TEXT,
    "notesEn" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL DEFAULT 60,
    "joinUrl" TEXT,
    "announcedAt" TIMESTAMP(3),
    "announcedTo" INTEGER,
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Occasion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Occasion_planId_startsAt_idx" ON "Occasion"("planId", "startsAt");

CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "stripeSubscriptionId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key"
  ON "Subscription"("stripeSubscriptionId");

CREATE UNIQUE INDEX "Subscription_userId_planId_key"
  ON "Subscription"("userId", "planId");

CREATE INDEX "Subscription_status_idx" ON "Subscription"("status");

ALTER TABLE "Occasion" ADD CONSTRAINT "Occasion_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
