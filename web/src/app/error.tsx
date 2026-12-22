"use client";

import Link from "next/link";
import { useMessages } from "@/lib/i18n/client";

// Route-level error boundary: a failed request (offline, database hiccup) shows this instead of a blank page.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const m = useMessages();
  return (
    <div className="m-empty" data-error-page>
      <h1>{m.errorPage.title}</h1>
      <p className="m-empty__text">{m.errorPage.text}</p>
      <div className="m-actions">
        <button className="btn" onClick={reset}>{m.errorPage.retry}</button>
        <Link href="/" className="btn-ghost">{m.notFound.back}</Link>
      </div>
    </div>
  );
}
