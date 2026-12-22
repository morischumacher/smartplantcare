import Link from "next/link";
import { LeafIcon } from "@/components/icons";
import { getMessages } from "@/lib/i18n/server";

export default async function NotFound() {
  const m = await getMessages();
  return (
    <div className="mx-auto mt-16 max-w-sm">
      <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-rule text-ink-2">
        <LeafIcon className="size-7" />
      </span>
      <h1>{m.notFound.title}</h1>
      <p className="mt-1 mb-6 text-sm text-ink-2">{m.notFound.text}</p>
      <Link href="/" className="btn">{m.notFound.back}</Link>
    </div>
  );
}
