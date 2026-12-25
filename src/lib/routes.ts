import type { Locale } from "@/i18n/config";

/**
 * Every page lives under a language prefix (/hu/..., /en/...), so links are
 * built through these helpers rather than written as literals. Path segments
 * stay English in both languages; only the content is translated.
 */
export function localePath(locale: Locale, path = "/"): string {
  if (path === "/" || path === "") return `/${locale}`;
  const normalised = path.startsWith("/") ? path : `/${path}`;
  return `/${locale}${normalised}`;
}

export const routes = {
  home: (locale: Locale) => localePath(locale),
  books: (locale: Locale) => localePath(locale, "/books"),
  book: (locale: Locale, slug: string) => localePath(locale, `/books/${slug}`),
  cart: (locale: Locale) => localePath(locale, "/cart"),
  library: (locale: Locale) => localePath(locale, "/library"),
  account: (locale: Locale) => localePath(locale, "/account"),
  orders: (locale: Locale) => localePath(locale, "/orders"),
  login: (locale: Locale) => localePath(locale, "/login"),
  register: (locale: Locale) => localePath(locale, "/register"),
  forgotPassword: (locale: Locale) => localePath(locale, "/forgot-password"),
  resetPassword: (locale: Locale) => localePath(locale, "/reset-password"),
  verifyEmail: (locale: Locale) => localePath(locale, "/verify-email"),
  privacy: (locale: Locale) => localePath(locale, "/privacy"),
  terms: (locale: Locale) => localePath(locale, "/terms"),
  /** Billing details and the withdrawal waiver, the last step before Stripe. */
  checkout: (locale: Locale) => localePath(locale, "/checkout"),
  checkoutSuccess: (locale: Locale) => localePath(locale, "/checkout/success"),
  checkoutCancelled: (locale: Locale) => localePath(locale, "/cart?cancelled=1"),
  /**
   * Where Stripe sends the buyer back. A route handler rather than a page,
   * because it has to clear the cart cookie - something a server component
   * cannot do.
   */
  checkoutReturn: (locale: Locale) =>
    `/api/checkout/return?locale=${locale}&session_id={CHECKOUT_SESSION_ID}`,
  /** The two memberships, side by side. Public. */
  plans: (locale: Locale) => localePath(locale, "/plans"),
  /** A member's own sittings and join links. Never public. */
  sittings: (locale: Locale) => localePath(locale, "/sittings"),
  subscribeReturn: (locale: Locale) =>
    `/api/subscribe/return?locale=${locale}&session_id={CHECKOUT_SESSION_ID}`,
  subscribeCancelled: (locale: Locale) =>
    localePath(locale, "/plans?cancelled=1"),
  admin: (locale: Locale) => localePath(locale, "/admin"),
  adminBooks: (locale: Locale) => localePath(locale, "/admin/books"),
  adminNewBook: (locale: Locale) => localePath(locale, "/admin/books/new"),
  adminEditBook: (locale: Locale, id: string) =>
    localePath(locale, `/admin/books/${id}`),
  adminOrders: (locale: Locale) => localePath(locale, "/admin/orders"),
  adminPlans: (locale: Locale) => localePath(locale, "/admin/plans"),
  adminOccasions: (locale: Locale) => localePath(locale, "/admin/occasions"),
  adminNewOccasion: (locale: Locale) =>
    localePath(locale, "/admin/occasions/new"),
  adminEditOccasion: (locale: Locale, id: string) =>
    localePath(locale, `/admin/occasions/${id}`),
};

/** Download endpoint for one stored file. Locale-independent. */
export function downloadUrl(fileId: string): string {
  return `/api/download/${fileId}`;
}

/**
 * Swaps the language prefix on the current path, so the language switcher
 * keeps the visitor where they are.
 */
export function switchLocalePath(
  pathname: string,
  from: Locale,
  to: Locale,
): string {
  if (pathname === `/${from}`) return `/${to}`;
  if (pathname.startsWith(`/${from}/`)) {
    return `/${to}${pathname.slice(from.length + 1)}`;
  }
  return `/${to}`;
}
