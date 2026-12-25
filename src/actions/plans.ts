"use server";

import { revalidatePath } from "next/cache";

import type { PlanKind } from "@/generated/prisma/enums";
import { assertAdmin } from "@/lib/auth-guard";
import { announceOccasion } from "@/lib/occasion-mail";
import { prisma } from "@/lib/prisma";
import type { BookFormState } from "./form-state";

/**
 * Admin writes for memberships and sittings.
 *
 * Everything here asserts admin first. These actions are reachable by URL,
 * not only from the admin pages, so the page-level guard is not the control.
 */

function readKind(raw: FormDataEntryValue | null): PlanKind {
  return raw === "PROGRAM" ? "PROGRAM" : "MEDITATION";
}

function text(form: FormData, name: string): string {
  const raw = form.get(name);
  return typeof raw === "string" ? raw.trim() : "";
}

/** Null rather than "" so an emptied field clears the column. */
function optional(form: FormData, name: string): string | null {
  const value = text(form, name);
  return value.length > 0 ? value : null;
}

export async function savePlan(
  _previous: BookFormState,
  formData: FormData,
): Promise<BookFormState> {
  await assertAdmin();

  const kind = readKind(formData.get("kind"));
  const priceRaw = Number(text(formData, "priceHuf"));

  if (!Number.isFinite(priceRaw) || priceRaw < 0) {
    return { error: "price" };
  }

  const standingUrl = optional(formData, "standingUrl");
  if (standingUrl && !/^https?:\/\//i.test(standingUrl)) {
    return { error: "url" };
  }

  await prisma.plan.update({
    where: { kind },
    data: {
      nameHu: text(formData, "nameHu") || undefined,
      nameEn: text(formData, "nameEn") || undefined,
      descriptionHu: text(formData, "descriptionHu") || undefined,
      descriptionEn: optional(formData, "descriptionEn"),
      // Stored in fillér, like every other price in the shop.
      priceMinor: Math.round(priceRaw * 100),
      stripePriceId: optional(formData, "stripePriceId"),
      standingUrl,
      active: formData.get("active") === "on",
    },
  });

  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

export async function saveOccasion(
  _previous: BookFormState,
  formData: FormData,
): Promise<BookFormState> {
  await assertAdmin();

  const id = text(formData, "id");
  const titleHu = text(formData, "titleHu");
  if (!titleHu) return { error: "title" };

  const startsRaw = text(formData, "startsAt");
  // datetime-local gives wall-clock time with no zone. The shop runs on
  // Hungarian time, and the server may not — so the offset is pinned rather
  // than left to whatever the runtime's zone happens to be.
  const startsAt = parseBudapest(startsRaw);
  if (!startsAt) return { error: "startsAt" };

  const joinUrl = optional(formData, "joinUrl");
  if (joinUrl && !/^https?:\/\//i.test(joinUrl)) return { error: "url" };

  const durationRaw = Number(text(formData, "durationMin"));
  const durationMin =
    Number.isFinite(durationRaw) && durationRaw > 0
      ? Math.round(durationRaw)
      : 60;

  const plan = await prisma.plan.findUnique({
    where: { kind: readKind(formData.get("kind")) },
    select: { id: true },
  });
  if (!plan) return { error: "plan" };

  const data = {
    planId: plan.id,
    titleHu,
    titleEn: optional(formData, "titleEn"),
    notesHu: optional(formData, "notesHu"),
    notesEn: optional(formData, "notesEn"),
    startsAt,
    durationMin,
    joinUrl,
  };

  if (id) {
    await prisma.occasion.update({ where: { id }, data });
  } else {
    await prisma.occasion.create({ data });
  }

  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

/**
 * Reads a `datetime-local` value as Hungarian wall-clock time.
 *
 * Done by measuring the zone's offset at that instant rather than assuming
 * +01:00, so a sitting booked in July is not an hour out.
 */
function parseBudapest(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const [, y, mo, d, h, mi] = match.map(Number) as unknown as number[];
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);

  // What that UTC instant looks like in Budapest; the gap is the offset.
  const seen = new Date(asUtc).toLocaleString("en-US", {
    timeZone: "Europe/Budapest",
  });
  const offset = new Date(seen).getTime() - asUtc;

  const result = new Date(asUtc - offset);
  return Number.isNaN(result.getTime()) ? null : result;
}

export async function cancelOccasion(
  _previous: BookFormState,
  formData: FormData,
): Promise<BookFormState> {
  await assertAdmin();

  const id = text(formData, "id");
  if (!id) return { error: "missing" };

  await prisma.occasion.update({
    where: { id },
    data: { canceledAt: new Date() },
  });

  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

/**
 * Mails the joining link to everyone in the circle.
 *
 * The result is written onto the occasion, so the page can show what went out
 * and to how many, and so a second press does nothing unless it is a
 * deliberate resend.
 */
export async function announce(
  _previous: BookFormState,
  formData: FormData,
): Promise<BookFormState> {
  await assertAdmin();

  const id = text(formData, "id");
  if (!id) return { error: "missing" };

  const result = await announceOccasion(id, {
    resend: formData.get("resend") === "1",
  });

  revalidatePath("/", "layout");

  if (result.skipped === "already-announced") return { error: "already" };
  if (result.skipped === "no-recipients") return { error: "empty" };
  if (result.sent === 0) return { error: "failed" };

  return { error: null, ok: true };
}
