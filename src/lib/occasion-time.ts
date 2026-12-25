const HU_TZ = "Europe/Budapest";

/**
 * Turning instants into what a `datetime-local` input wants, and back.
 *
 * Both directions pin the zone to Budapest rather than trusting the runtime's
 * own. On Vercel the server runs in UTC, so an unpinned conversion would put
 * every sitting an hour or two out — and only in summer, which is the kind of
 * bug that is found by a member staring at an empty meeting room.
 *
 * The server-side parser lives in src/actions/plans.ts, next to the action
 * that uses it; this module holds the two helpers the admin pages need.
 */

/** `2026-11-26T19:00` in Hungarian wall-clock time. */
export function toLocalInput(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: HU_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "00";

  // en-CA gives hour 24 for midnight; the input wants 00.
  const hour = get("hour") === "24" ? "00" : get("hour");

  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/** The next whole hour, as a starting point for a new sitting. */
export function nextRoundHourLocal(now = new Date()): string {
  const next = new Date(now.getTime());
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return toLocalInput(next);
}
