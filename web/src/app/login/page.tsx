import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n/server";
import { Mark } from "@/components/mark";
import { PasskeySignIn } from "@/components/passkey";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).login.title };
}

export default async function LoginPage() {
  const m = await getMessages();
  return (
    <div className="mt-8 max-w-sm sm:mt-16">
      <div className="mb-8">
        <Mark size="l" className="mb-5" />
        <h1>{m.login.welcome}</h1>
        <p className="m-sub mt-2">{m.login.tagline}</p>
      </div>
      <div className="space-y-4">
        <PasskeySignIn />
        <LoginForm />
      </div>
    </div>
  );
}
