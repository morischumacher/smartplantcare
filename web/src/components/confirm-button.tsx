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
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="text-ink-2">{question}</span>
      <button
        type="button"
        className="btn-danger"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel ?? m.confirmButton.yes}
      </button>
      <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>
        {m.confirmButton.cancel}
      </button>
    </span>
  );
}
