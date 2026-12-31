"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { restorePlant } from "@/app/actions";
import { useMessages } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/locale";

/** Right after archiving: says so and takes it back. */
export function UndoArchive({ id, name }: { id: string; name: string }) {
  const m = useMessages();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="pc-undo">
      <p role="status">{fmt(m.rooms.archived, { name })}</p>
      <button
        type="button"
        className="pc-quiet"
        disabled={pending}
        onClick={() => start(async () => {
          setError(null);
          try {
            const res = await restorePlant(id);
            if (res.ok) router.replace("/rooms");
            else setError(res.error);
          } catch {
            setError(m.rooms.offline);
          }
        })}
      >
        {m.water.undo}
      </button>
      {error && <p role="alert" className="m-field__error">{error}</p>}
    </div>
  );
}
