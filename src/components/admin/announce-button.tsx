"use client";

import { useActionState } from "react";

import { announce, cancelOccasion } from "@/actions/plans";
import { emptyBookFormState } from "@/actions/form-state";
import { SubmitButton } from "@/components/submit-button";

/**
 * Sends one sitting's link to the circle.
 *
 * Shown as "resend" once it has gone out, with the count beside it, so the
 * organiser can see at a glance which sittings have been announced and to how
 * many people — the one thing they will want to check before the hour.
 */
export function AnnounceButton({
  occasionId,
  announcedTo,
}: {
  occasionId: string;
  announcedTo: number | null;
}) {
  const [state, formAction] = useActionState(announce, emptyBookFormState);
  const sentBefore = announcedTo !== null;

  return (
    <form action={formAction} className="inline-flex items-center gap-3">
      <input type="hidden" name="id" value={occasionId} />
      {sentBefore ? <input type="hidden" name="resend" value="1" /> : null}

      <SubmitButton
        className={sentBefore ? "btn btn-secondary" : "btn btn-primary"}
        pendingLabel="Küldés…"
      >
        {sentBefore ? "Újraküldés" : "Link kiküldése"}
      </SubmitButton>

      {state.error ? (
        <span className="text-sm text-rose-300">
          {state.error === "empty"
            ? "Nincs élő előfizető ebben a körben."
            : state.error === "already"
              ? "Már kiment."
              : "A küldés nem sikerült."}
        </span>
      ) : null}

      {state.ok ? (
        <span className="text-sm text-emerald-300">Kiküldve.</span>
      ) : null}
    </form>
  );
}

export function CancelOccasionButton({ occasionId }: { occasionId: string }) {
  const [state, formAction] = useActionState(
    cancelOccasion,
    emptyBookFormState,
  );

  return (
    <form action={formAction} className="inline">
      <input type="hidden" name="id" value={occasionId} />
      <SubmitButton
        className="text-sm text-paper-dim underline-offset-4 hover:text-rose-300 hover:underline"
        pendingLabel="…"
      >
        Elmarad
      </SubmitButton>
      {state.ok ? (
        <span className="ml-2 text-sm text-emerald-300">Törölve.</span>
      ) : null}
    </form>
  );
}
