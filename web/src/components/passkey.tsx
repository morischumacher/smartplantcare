"use client";

// Passkeys (PLAN L-1, Mo’s Standard M10): RP-ID = voller eigener Hostname plantcare.momacher.com (in Supabase
// eingestellt). Anmelden ohne Passwort über die Geräte-Passkeys; Passwort bleibt Ersatzweg (L-3a/L-7).
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useMessages } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";

export function PasskeySignIn() {
  const m = useMessages();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  return (
    <div className="space-y-3">
      <button
        type="button"
        className="btn w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(false);
            try {
              const { error: e } = await createClient().auth.signInWithPasskey();
              if (e) return setError(true);
            } catch {
              return setError(true); // z. B. abgebrochen oder Optionen unlesbar – keine Fehlerseite
            }
            router.replace("/");
            router.refresh();
          })
        }
      >
        {pending ? m.passkey.signingIn : m.passkey.signIn}
      </button>
      {error && <p role="alert" className="text-sm text-rose-600">{m.passkey.failed}</p>}
      <p className="text-center text-xs text-stone-500">{m.passkey.or}</p>
    </div>
  );
}

export function PasskeySetup() {
  const m = useMessages();
  const [pending, start] = useTransition();
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <div className="card space-y-2 p-4">
      <h2 className="font-medium">{m.passkey.setupTitle}</h2>
      <p className="text-sm text-stone-500">{m.passkey.setupText}</p>
      <button
        type="button"
        className="btn"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              const { error } = await createClient().auth.registerPasskey();
              setState(error ? "failed" : "done");
            } catch {
              setState("failed");
            }
          })
        }
      >
        {pending ? m.passkey.settingUp : m.passkey.setup}
      </button>
      {state === "done" && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{m.passkey.done}</p>}
      {state === "failed" && <p role="alert" className="text-sm text-rose-600">{m.passkey.setupFailed}</p>}
    </div>
  );
}
