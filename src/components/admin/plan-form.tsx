"use client";

import { useActionState } from "react";

import { savePlan } from "@/actions/plans";
import { emptyBookFormState } from "@/actions/form-state";
import { SubmitButton } from "@/components/submit-button";
import type { PlanKind } from "@/generated/prisma/enums";

/**
 * One membership's settings.
 *
 * The Stripe price id is the field that decides whether the plan can be sold
 * at all, so it is labelled with what to paste rather than with its name.
 */
export function PlanForm({
  plan,
}: {
  plan: {
    kind: PlanKind;
    nameHu: string;
    nameEn: string;
    descriptionHu: string;
    descriptionEn: string | null;
    priceMinor: number;
    stripePriceId: string | null;
    standingUrl: string | null;
    active: boolean;
  };
}) {
  const [state, formAction] = useActionState(savePlan, emptyBookFormState);

  return (
    <form action={formAction} className="panel p-5 sm:p-6">
      <input type="hidden" name="kind" value={plan.kind} />

      <h2 className="font-display text-xl font-semibold text-paper">
        {plan.nameHu}
        <span className="ml-2 text-xs tracking-wide text-mute uppercase">
          {plan.kind}
        </span>
      </h2>

      <div className="mt-5 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor={`nameHu-${plan.kind}`}>
              Név (magyar)
            </label>
            <input
              id={`nameHu-${plan.kind}`}
              name="nameHu"
              className="field"
              defaultValue={plan.nameHu}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor={`nameEn-${plan.kind}`}>
              Név (angol)
            </label>
            <input
              id={`nameEn-${plan.kind}`}
              name="nameEn"
              className="field"
              defaultValue={plan.nameEn}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor={`descHu-${plan.kind}`}>
            Leírás (magyar)
          </label>
          <textarea
            id={`descHu-${plan.kind}`}
            name="descriptionHu"
            className="field min-h-24"
            defaultValue={plan.descriptionHu}
            required
          />
        </div>

        <div>
          <label className="field-label" htmlFor={`descEn-${plan.kind}`}>
            Leírás (angol)
          </label>
          <textarea
            id={`descEn-${plan.kind}`}
            name="descriptionEn"
            className="field min-h-24"
            defaultValue={plan.descriptionEn ?? ""}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor={`price-${plan.kind}`}>
              Havi ár (Ft)
            </label>
            <input
              id={`price-${plan.kind}`}
              name="priceHuf"
              className="field"
              type="number"
              min={0}
              step={10}
              defaultValue={plan.priceMinor / 100}
              required
            />
            <p className="mt-1.5 text-xs text-mute">
              Csak megjelenítésre. A tényleges terhelést a Stripe ár dönti el.
            </p>
          </div>

          <div>
            <label className="field-label" htmlFor={`stripe-${plan.kind}`}>
              Stripe ár-azonosító
            </label>
            <input
              id={`stripe-${plan.kind}`}
              name="stripePriceId"
              className="field font-mono text-sm"
              placeholder="price_1A2b3C..."
              defaultValue={plan.stripePriceId ?? ""}
            />
            <p className="mt-1.5 text-xs text-mute">
              Stripe → Product → havi, ismétlődő ár. Enélkül nem előfizethető.
            </p>
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor={`url-${plan.kind}`}>
            Állandó meetinglink
          </label>
          <input
            id={`url-${plan.kind}`}
            name="standingUrl"
            className="field"
            type="url"
            placeholder="https://meet.google.com/..."
            defaultValue={plan.standingUrl ?? ""}
          />
          <p className="mt-1.5 text-xs text-mute">
            Zoom, Google Meet, Teams — mindegy. Ha minden alkalom ugyanitt van,
            elég ide beírni; egy-egy alkalom felülírhatja.
          </p>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-paper-dim">
          <input
            type="checkbox"
            name="active"
            defaultChecked={plan.active}
            className="h-4 w-4"
          />
          Látszik a boltban
        </label>
      </div>

      {state.error ? (
        <p className="mt-5 text-sm text-rose-300">
          {state.error === "price"
            ? "Az ár nem értelmezhető."
            : state.error === "url"
              ? "A linknek http:// vagy https:// címmel kell kezdődnie."
              : "A mentés nem sikerült."}
        </p>
      ) : null}

      {state.ok ? (
        <p className="mt-5 text-sm text-emerald-300">Mentve.</p>
      ) : null}

      <SubmitButton className="btn btn-primary mt-6" pendingLabel="Mentés…">
        Mentés
      </SubmitButton>
    </form>
  );
}
