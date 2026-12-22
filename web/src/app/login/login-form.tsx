"use client";

import { useFormAction } from "@/components/form-status";
import { useMessages } from "@/lib/i18n/client";
import { signIn } from "../actions";

export function LoginForm() {
  const [state, onSubmit, pending] = useFormAction(signIn);
  const m = useMessages();
  return (
    <form onSubmit={onSubmit} className="card space-y-4 py-5">
      <div>
        <label className="label" htmlFor="email">{m.login.email}</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" required />
      </div>
      <div>
        <label className="label" htmlFor="password">{m.login.password}</label>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state && !state.ok && <p role="alert" className="m-field__error">{state.error}</p>}
      <button className="btn-ghost w-full" disabled={pending}>{pending ? m.login.submitting : m.login.submit}</button>
    </form>
  );
}
