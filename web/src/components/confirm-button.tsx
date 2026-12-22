"use client";

import { useState } from "react";
import { useMessages } from "@/lib/i18n/client";

// Two-step button instead of window.confirm(): the in-app browser and some PWAs never show the
// native dialog (confirm() returns false right away), so the question is asked inline.

export function ConfirmButton({
  children,
  question,
  confirmLabel,
  onConfirm,
  className = "btn-danger",
  disabled,
}: {
  children: React.ReactNode;
  question: string;
  confirmLabel?: string;
  onConfirm: () => void;
  className?: string;
  disabled?: boolean;
}) {
  const m = useMessages();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-xs">
      <span className="text-ink-2">{question}</span>
      <button
        type="button"
        className="min-h-9 rounded-full bg-signal-text px-3.5 py-1.5 font-medium text-surface hover:bg-signal-text"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel ?? m.confirmButton.yes}
      </button>
      <button type="button" className="min-h-9 rounded-full px-3 py-1.5 text-ink-2 hover:bg-band" onClick={() => setAsking(false)}>
        {m.confirmButton.cancel}
      </button>
    </span>
  );
}
