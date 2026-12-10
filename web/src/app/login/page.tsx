import type { Metadata } from "next";
import { Mark } from "@/components/mark";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Anmelden" };

export default function LoginPage() {
  return (
    <div className="mx-auto mt-10 max-w-sm sm:mt-20">
      <div className="mb-8 text-center">
        <Mark size={64} className="mx-auto mb-4" />
        <h1>Willkommen zurück</h1>
        <p className="mt-1 text-sm text-stone-500">Bodenfeuchte, Licht und Raumklima deiner Pflanzen – und wann sie Wasser brauchen.</p>
      </div>
      <LoginForm />
    </div>
  );
}
