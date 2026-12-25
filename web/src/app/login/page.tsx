import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n/server";
import { Mark } from "@/components/mark";
import { PasskeySignIn } from "@/components/passkey";
import { mosLoginEnabled } from "@/lib/mos-login";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).login.title };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const failed = (await searchParams).mos === "failed";
  const m = await getMessages();
  return (
    <div className="mt-8 max-w-sm sm:mt-16">
      <div className="mb-8">
        <Mark size="l" className="mb-5" />
        <h1>{m.login.welcome}</h1>
        <p className="m-sub mt-2">{m.login.tagline}</p>
      </div>
      <div className="space-y-4">
        <PasskeySignIn>
          {mosLoginEnabled() && (
            // Kein <Link>: das Ziel ist eine Weiterleitung zu einem anderen Dienst und darf nie vorab geladen werden.
            <a href="/login/mos" className="btn-ghost w-full">{m.login.mos}</a>
          )}
          {failed && <p role="alert" className="m-field__error">{m.login.mosFailed}</p>}
        </PasskeySignIn>
        <LoginForm />
      </div>
    </div>
  );
}
