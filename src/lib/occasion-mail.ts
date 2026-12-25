import type { Locale } from "@/i18n/config";
import type { Occasion, Plan } from "@/generated/prisma/client";
import { prisma } from "./prisma";
import { routes } from "./routes";
import { siteUrl } from "./env";
import type { SendResult } from "./email";
import {
  emailButton,
  emailHeading,
  emailLayout,
  emailParagraph,
  escapeHtml,
  sendEmail,
} from "./email";
import { joinUrlFor } from "./subscriptions";

/**
 * Sending the join link out.
 *
 * This is the point of the whole feature: a member should never have to go
 * looking for the link. It arrives by email, and the same link is on their
 * own page as a fallback for the mail that got filtered.
 *
 * The announcement is recorded on the occasion so that pressing the button
 * twice does not send twice. Resending is possible, but only deliberately -
 * see `announceOccasion({ resend: true })`.
 */

const HU_TZ = "Europe/Budapest";

/** Hungarian and English renderings of a sitting's start. */
export function formatStart(startsAt: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "hu" ? "hu-HU" : "en-GB", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: HU_TZ,
  }).format(startsAt);
}

type Copy = {
  subject: string;
  heading: string;
  when: string;
  button: string;
  fallback: string;
  footer: string;
  noLink: string;
};

function copyFor(
  locale: Locale,
  plan: Plan,
  occasion: Occasion,
  when: string,
): Copy {
  const planName = locale === "hu" ? plan.nameHu : plan.nameEn || plan.nameHu;
  const title =
    locale === "hu" ? occasion.titleHu : occasion.titleEn || occasion.titleHu;

  if (locale === "en") {
    return {
      subject: `${title} — ${when}`,
      heading: title,
      when: `${planName} · ${when}`,
      button: "Join",
      fallback:
        "If the button does not work, copy this address into your browser:",
      footer:
        "You are receiving this because you have an active membership. The link is personal to the sitting, not to you — please do not pass it on.",
      noLink:
        "The meeting link is not ready yet. You will get another message as soon as it is.",
    };
  }

  return {
    subject: `${title} — ${when}`,
    heading: title,
    when: `${planName} · ${when}`,
    button: "Csatlakozom",
    fallback: "Ha a gomb nem működik, másold be ezt a címet a böngésződbe:",
    footer:
      "Azért kapod ezt a levelet, mert él az előfizetésed. A link az alkalomhoz tartozik, nem hozzád — kérlek, ne add tovább.",
    noLink:
      "A csatlakozási link még nincs kész. Amint megvan, küldünk még egy levelet.",
  };
}

function buildBody(
  locale: Locale,
  plan: Plan,
  occasion: Occasion,
  joinUrl: string | null,
): { subject: string; html: string; text: string } {
  const when = formatStart(occasion.startsAt, locale);
  const c = copyFor(locale, plan, occasion, when);
  const notes =
    locale === "hu" ? occasion.notesHu : occasion.notesEn || occasion.notesHu;

  const parts = [emailHeading(c.heading), emailParagraph(c.when)];
  if (notes) parts.push(emailParagraph(notes));

  if (joinUrl) {
    parts.push(emailButton(c.button, joinUrl));
    parts.push(
      `<p style="margin:0 0 6px 0;font-size:13px;color:#8b8796;">${escapeHtml(c.fallback)}</p>`,
      `<p style="margin:0 0 14px 0;font-size:13px;word-break:break-all;">${escapeHtml(joinUrl)}</p>`,
    );
  } else {
    parts.push(emailParagraph(c.noLink));
  }

  const text = [
    c.heading,
    c.when,
    notes ?? "",
    joinUrl ? `${c.button}: ${joinUrl}` : c.noLink,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    subject: c.subject,
    html: emailLayout({
      title: c.subject,
      preheader: c.when,
      body: parts.join("\n"),
      footerNote: c.footer,
    }),
    text,
  };
}

export type AnnounceResult = {
  sent: number;
  failed: number;
  skipped: "already-announced" | "no-recipients" | null;
};

/**
 * Mails one sitting's link to everyone whose membership is live right now.
 *
 * Recipients are resolved at send time rather than stored, so somebody who
 * subscribed an hour ago gets the next link without any backfill, and
 * somebody who cancelled yesterday does not.
 */
export async function announceOccasion(
  occasionId: string,
  options: { resend?: boolean } = {},
): Promise<AnnounceResult> {
  const occasion = await prisma.occasion.findUnique({
    where: { id: occasionId },
    include: { plan: true },
  });
  if (!occasion) throw new Error(`No such occasion: ${occasionId}`);

  if (occasion.announcedAt && !options.resend) {
    return { sent: 0, failed: 0, skipped: "already-announced" };
  }
  if (occasion.canceledAt) {
    return { sent: 0, failed: 0, skipped: "no-recipients" };
  }

  const members = await prisma.subscription.findMany({
    where: { planId: occasion.planId, status: { in: ["ACTIVE", "TRIALING"] } },
    select: { user: { select: { email: true, locale: true } } },
  });

  if (members.length === 0) {
    return { sent: 0, failed: 0, skipped: "no-recipients" };
  }

  const joinUrl = joinUrlFor(occasion, occasion.plan);

  let sent = 0;
  let failed = 0;

  for (const { user } of members) {
    const locale: Locale = user.locale === "en" ? "en" : "hu";
    const { subject, html, text } = buildBody(
      locale,
      occasion.plan,
      occasion,
      joinUrl,
    );
    try {
      const result = await sendEmail({
        to: user.email,
        subject,
        html,
        text,
        // Resend deduplicates on this, so a double click on the send button
        // cannot mail the same person twice about the same sitting. A
        // deliberate resend varies the key so it is allowed through.
        idempotencyKey: `occasion:${occasion.id}:${user.email}${
          options.resend ? `:${occasion.announcedAt?.getTime() ?? 0}` : ""
        }`,
      });
      if (result.ok) sent++;
      else failed++;
    } catch {
      // One bad address must not stop the rest of the room from being told.
      failed++;
    }
  }

  // Only claim it was announced if somebody actually received it. A run that
  // failed outright stays un-announced so the next attempt is not skipped.
  if (sent > 0) {
    await prisma.occasion.update({
      where: { id: occasion.id },
      data: { announcedAt: new Date(), announcedTo: sent },
    });
  }

  return { sent, failed, skipped: null };
}

/**
 * The welcome letter: what you just joined, and when the next sitting is.
 *
 * Sent once, when the membership starts. Without it a new member has paid
 * and seen nothing, which is the worst minute of the whole flow.
 */
export async function sendWelcome(params: {
  email: string;
  locale: Locale;
  plan: Plan;
}): Promise<SendResult> {
  const next = await prisma.occasion.findFirst({
    where: {
      planId: params.plan.id,
      canceledAt: null,
      startsAt: { gte: new Date() },
    },
    orderBy: { startsAt: "asc" },
  });

  const en = params.locale === "en";
  const planName = en
    ? params.plan.nameEn || params.plan.nameHu
    : params.plan.nameHu;

  const subject = en
    ? `Welcome — ${planName}`
    : `Üdv a körben — ${planName}`;

  const parts = [
    emailHeading(en ? "Your membership is live" : "Elindult az előfizetésed"),
    emailParagraph(
      en
        ? `You have joined ${planName}. You will get the joining link by email before every sitting.`
        : `Csatlakoztál ehhez: ${planName}. Minden alkalom előtt e-mailben megkapod a csatlakozási linket.`,
    ),
  ];

  if (next) {
    const when = formatStart(next.startsAt, params.locale);
    const title = en ? next.titleEn || next.titleHu : next.titleHu;
    parts.push(
      emailParagraph(
        en ? `Next sitting: ${title} — ${when}` : `A következő alkalom: ${title} — ${when}`,
      ),
    );
  } else {
    parts.push(
      emailParagraph(
        en
          ? "The next sitting has not been scheduled yet. You will hear from us as soon as it is."
          : "A következő alkalom még nincs kitűzve. Amint megvan, szólunk.",
      ),
    );
  }

  parts.push(
    emailButton(
      en ? "My sittings" : "Az alkalmaim",
      `${siteUrl()}${routes.sittings(params.locale)}`,
    ),
  );

  return sendEmail({
    to: params.email,
    subject,
    html: emailLayout({
      title: subject,
      preheader: planName,
      body: parts.join("\n"),
      footerNote: en
        ? "You can cancel at any time from your account page."
        : "Az előfizetést bármikor lemondhatod a fiókod oldalán.",
    }),
    text: `${subject}\n\n${siteUrl()}${routes.sittings(params.locale)}`,
  });
}
