import type { Metadata } from "next";
import { signOut } from "@/app/actions";
import { PageTransition } from "@/components/page-transition";
import { PasskeySetup } from "@/components/passkey";
import { SettingsHeader } from "@/components/settings-ui";
import { getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).settings.account };
}

export default async function AccountPage() {
  const m = await getMessages();
  return (
    <PageTransition>
      <div className="max-w-2xl space-y-6">
        <SettingsHeader title={m.settings.account} />
        <PasskeySetup />
        <form action={signOut}>
          <button className="btn-ghost">{m.nav.signOut}</button>
        </form>
      </div>
    </PageTransition>
  );
}
