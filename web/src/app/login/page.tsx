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
    <div className="mx-auto mt-10 max-w-sm sm:mt-20">
      <div className="mb-8 text-center">
        <Mark size={64} className="mx-auto mb-4" />
        <h1>{m.login.welcome}</h1>
        <p className="mt-1 text-sm text-stone-500">{m.login.tagline}</p>
      </div>
      <div className="space-y-4">
        <PasskeySignIn />
        <LoginForm />
      </div>
    </div>
  );
}
