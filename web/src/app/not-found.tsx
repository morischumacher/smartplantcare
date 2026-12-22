import Link from "next/link";
import { getMessages } from "@/lib/i18n/server";

export default async function NotFound() {
  const m = await getMessages();
  return (
    <div className="m-empty">
      <h1>{m.notFound.title}</h1>
      <p className="m-empty__text">{m.notFound.text}</p>
      <Link href="/" className="btn">{m.notFound.back}</Link>
    </div>
  );
}
