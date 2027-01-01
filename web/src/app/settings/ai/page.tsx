import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsHeader } from "@/components/settings-ui";
import { Loader } from "@/components/loader";
import { summarize, usd } from "@/lib/ai-cost";
import { getAiUsage } from "@/lib/data";
import { fmt, type Locale } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).aiPage.title };
}

const DAYS = 30;
const fmtN = (locale: Locale) => (v: number) => v.toLocaleString(locale === "en" ? "en-GB" : "de-DE");

export default async function AiCostPage() {
  const t = (await getMessages()).aiPage;
  return (
    <div className="max-w-2xl space-y-5">
      <SettingsHeader title={t.title}>
        {fmt(t.intro, { days: DAYS })}
      </SettingsHeader>
      <Suspense fallback={<Loader className="h-96" />}>
        <Usage />
      </Suspense>
    </div>
  );
}

async function Usage() {
  const [s, M, locale] = await Promise.all([getAiUsage(DAYS).then(summarize), getMessages(), getLocale()]);
  const t = M.aiPage;
  const n = fmtN(locale);
  return (
    <div className="space-y-5">
      {s.calls === 0 ? (
        <div className="card py-4 text-sm text-ink-2">{t.empty}</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-3">
            <Tile label={t.calls} value={n(s.calls)} />
            <Tile label={t.tokens} value={`${n(s.inputTokens)} / ${n(s.outputTokens)}`} />
            <Tile label={t.cost} value={usd(s.costUsd)} hint={t.costHint} />
          </div>
          <div className="overflow-x-auto">
            <table className="m-table pc-table">
              <thead>
                <tr>
                  <th scope="col">{t.fn}</th>
                  <th scope="col" className="m-num">{t.calls}</th>
                  <th scope="col" className="m-num">{t.avgIn}</th>
                  <th scope="col" className="m-num">{t.avgOut}</th>
                  <th scope="col" className="m-num">{t.cost}</th>
                </tr>
              </thead>
              <tbody>
                {s.byFunction.map((f) => (
                  <tr key={f.fn}>
                    <td>{t.fns[f.fn] ?? f.label}</td>
                    <td className="m-num">{n(f.calls)}</td>
                    <td className="m-num">{n(f.avgInput)}</td>
                    <td className="m-num">{n(f.avgOutput)}</td>
                    <td className="m-num">{usd(f.costUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-t border-rule py-4">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-2">{hint}</p>}
    </div>
  );
}
