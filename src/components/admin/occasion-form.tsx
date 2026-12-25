"use client";

import { useActionState } from "react";

import { saveOccasion } from "@/actions/plans";
import { emptyBookFormState } from "@/actions/form-state";
import { SubmitButton } from "@/components/submit-button";
import type { PlanKind } from "@/generated/prisma/enums";

export type OccasionDefaults = {
  id?: string;
  kind: PlanKind;
  titleHu: string;
  titleEn: string;
  notesHu: string;
  notesEn: string;
  /** Already formatted for datetime-local, in Hungarian wall-clock time. */
  startsAt: string;
  durationMin: number;
  joinUrl: string;
};

/**
 * One sitting.
 *
 * The time is entered as Hungarian wall-clock time and converted on the
 * server; doing it in the browser would silently use the organiser's own
 * zone, which is wrong the moment they travel.
 */
export function OccasionForm({
  defaults,
  plans,
}: {
  defaults: OccasionDefaults;
  plans: { kind: PlanKind; nameHu: string }[];
}) {
  const [state, formAction] = useActionState(saveOccasion, emptyBookFormState);

  return (
    <form action={formAction} className="panel p-5 sm:p-6">
      {defaults.id ? (
        <input type="hidden" name="id" value={defaults.id} />
      ) : null}

      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <div>
            <label className="field-label" htmlFor="occ-titleHu">
              Cím (magyar)
            </label>
            <input
              id="occ-titleHu"
              name="titleHu"
              className="field"
              defaultValue={defaults.titleHu}
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="occ-kind">
              Kör
            </label>
            <select
              id="occ-kind"
              name="kind"
              className="field"
              defaultValue={defaults.kind}
            >
              {plans.map((p) => (
                <option key={p.kind} value={p.kind}>
                  {p.nameHu}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="occ-titleEn">
            Cím (angol)
          </label>
          <input
            id="occ-titleEn"
            name="titleEn"
            className="field"
            defaultValue={defaults.titleEn}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
          <div>
            <label className="field-label" htmlFor="occ-startsAt">
              Kezdés (magyar idő)
            </label>
            <input
              id="occ-startsAt"
              name="startsAt"
              className="field"
              type="datetime-local"
              defaultValue={defaults.startsAt}
              required
            />
          </div>

          <div>
            <label className="field-label" htmlFor="occ-duration">
              Hossz (perc)
            </label>
            <input
              id="occ-duration"
              name="durationMin"
              className="field"
              type="number"
              min={5}
              step={5}
              defaultValue={defaults.durationMin}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="occ-joinUrl">
            Csatlakozási link
          </label>
          <input
            id="occ-joinUrl"
            name="joinUrl"
            className="field"
            type="url"
            placeholder="https://meet.google.com/..."
            defaultValue={defaults.joinUrl}
          />
          <p className="mt-1.5 text-xs text-mute">
            Üresen hagyva a kör állandó linkje érvényes.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="occ-notesHu">
              Leírás (magyar)
            </label>
            <textarea
              id="occ-notesHu"
              name="notesHu"
              className="field min-h-20"
              defaultValue={defaults.notesHu}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="occ-notesEn">
              Leírás (angol)
            </label>
            <textarea
              id="occ-notesEn"
              name="notesEn"
              className="field min-h-20"
              defaultValue={defaults.notesEn}
            />
          </div>
        </div>
      </div>

      {state.error ? (
        <p className="mt-5 text-sm text-rose-300">
          {state.error === "title"
            ? "A magyar cím kötelező."
            : state.error === "startsAt"
              ? "A kezdés időpontja hiányzik vagy hibás."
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
