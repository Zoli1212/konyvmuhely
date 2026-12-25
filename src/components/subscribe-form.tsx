"use client";

import { useActionState } from "react";

import { submitSubscription } from "@/actions/subscribe";
import { emptyCheckoutState } from "@/actions/form-state";
import { ArrowRightIcon, WarningIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import type { Locale } from "@/i18n/config";
import type { PlanKind } from "@/generated/prisma/enums";

/**
 * Billing details for a membership.
 *
 * Deliberately a separate component from CheckoutForm rather than a
 * parameterised version of it. The two differ in what they ask for — a
 * membership has no withdrawal waiver, because that rule is about a download
 * starting before the cooling-off period, and this is a service — and the
 * paid-checkout path is the last place worth making conditional.
 */
export type SubscribeLabels = {
  billingHeading: string;
  billingLead: string;
  name: string;
  namePlaceholder: string;
  zip: string;
  city: string;
  address: string;
  addressPlaceholder: string;
  country: string;
  countryNote: string;
  taxId: string;
  taxIdHint: string;
  optional: string;
  submit: string;
  pending: string;
  failed: string;
  errorName: string;
  errorZip: string;
  errorCity: string;
  errorAddress: string;
  errorTaxId: string;
};

export type SubscribeDefaults = {
  name: string;
  zip: string;
  city: string;
  address: string;
  taxId: string;
};

export function SubscribeForm({
  locale,
  kind,
  labels,
  defaults,
}: {
  locale: Locale;
  kind: PlanKind;
  labels: SubscribeLabels;
  defaults: SubscribeDefaults;
}) {
  const [state, formAction] = useActionState(
    submitSubscription,
    emptyCheckoutState,
  );

  const value = (f: keyof SubscribeDefaults): string =>
    state.values?.[f] ?? defaults[f] ?? "";

  const message: Partial<Record<string, string>> = {
    name: labels.errorName,
    zip: labels.errorZip,
    city: labels.errorCity,
    address: labels.errorAddress,
    taxId: labels.errorTaxId,
  };

  const field = (name: keyof SubscribeDefaults) => ({
    name,
    id: `sub-${name}`,
    defaultValue: value(name),
    "aria-invalid": state.errors[name] ? true : undefined,
    "aria-describedby": state.errors[name] ? `sub-error-${name}` : undefined,
    className: `field ${state.errors[name] ? "field-invalid" : ""}`.trim(),
  });

  const Error = ({ name }: { name: string }) =>
    state.errors[name as keyof typeof state.errors] ? (
      <p id={`sub-error-${name}`} className="field-error">
        {message[name]}
      </p>
    ) : null;

  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="kind" value={kind} />

      <h2 className="font-display text-xl font-semibold text-paper">
        {labels.billingHeading}
      </h2>
      <p className="mt-1.5 text-sm text-paper-dim">{labels.billingLead}</p>

      <div className="mt-6 grid gap-5">
        <div>
          <label htmlFor="sub-name" className="field-label">
            {labels.name}
          </label>
          <input
            {...field("name")}
            type="text"
            autoComplete="name"
            placeholder={labels.namePlaceholder}
            required
          />
          <Error name="name" />
        </div>

        <div className="grid gap-5 @sm:grid-cols-[8rem_1fr]">
          <div>
            <label htmlFor="sub-zip" className="field-label">
              {labels.zip}
            </label>
            <input
              {...field("zip")}
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={4}
              placeholder="1011"
              required
            />
            <Error name="zip" />
          </div>

          <div>
            <label htmlFor="sub-city" className="field-label">
              {labels.city}
            </label>
            <input
              {...field("city")}
              type="text"
              autoComplete="address-level2"
              placeholder="Budapest"
              required
            />
            <Error name="city" />
          </div>
        </div>

        <div>
          <label htmlFor="sub-address" className="field-label">
            {labels.address}
          </label>
          <input
            {...field("address")}
            type="text"
            autoComplete="street-address"
            placeholder={labels.addressPlaceholder}
            required
          />
          <Error name="address" />
        </div>

        <div>
          <span className="field-label">{labels.country}</span>
          {/* Not a field, for the same reason as in the book checkout. */}
          <p className="field flex items-center justify-between text-paper-dim">
            Magyarország
            <span className="text-xs text-mute">{labels.countryNote}</span>
          </p>
        </div>

        <div>
          <label htmlFor="sub-taxId" className="field-label">
            {labels.taxId}{" "}
            <span className="text-xs text-mute">{labels.optional}</span>
          </label>
          <input
            {...field("taxId")}
            type="text"
            inputMode="numeric"
            placeholder="12345678-1-23"
          />
          <p className="mt-1.5 text-xs text-mute">{labels.taxIdHint}</p>
          <Error name="taxId" />
        </div>
      </div>

      {state.failed ? (
        <p className="mt-6 flex items-start gap-2 text-sm text-rose-300">
          <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
          {labels.failed}
        </p>
      ) : null}

      <SubmitButton
        className="btn btn-primary mt-8 w-full"
        pendingLabel={labels.pending}
      >
        {labels.submit}
        <ArrowRightIcon className="h-4 w-4" />
      </SubmitButton>
    </form>
  );
}
