import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsHeader } from "@/components/settings-ui";
import { Loader } from "@/components/loader";
import { summarize, usd } from "@/lib/ai-cost";
import { AI_COPY_BUDGET } from "@/lib/ai-copy";
import { getAiUsage } from "@/lib/data";
import { fmt, type Locale } from "@/lib/i18n/locale";
import { getLocale, getMessages } from "@/lib/i18n/server";
import type { Messages } from "@/lib/i18n/messages";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).aiPage.title };
}

const DAYS = 30;
const fmtN = (locale: Locale) => (v: number) => v.toLocaleString(locale === "en" ? "en-GB" : "de-AT");

export default async function AiCostPage() {
  const t = (await getMessages()).aiPage;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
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
        <div className="card p-4 text-sm text-ink-2">{t.empty}</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Tile label={t.calls} value={n(s.calls)} />
            <Tile label={t.tokens} value={`${n(s.inputTokens)} / ${n(s.outputTokens)}`} />
            <Tile label={t.cost} value={usd(s.costUsd)} hint={t.costHint} />
          </div>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-paper text-left text-xs text-ink-2">
                <tr>
                  <th className="px-4 py-2 font-medium">{t.fn}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.calls}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.avgIn}</th>
                  <th className="px-2 py-2 text-right font-medium">{t.avgOut}</th>
                  <th className="px-4 py-2 text-right font-medium">{t.cost}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-band">
                {s.byFunction.map((f) => (
                  <tr key={f.fn}>
                    <td className="px-4 py-2.5">{t.fns[f.fn] ?? f.label}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{n(f.calls)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{n(f.avgInput)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{n(f.avgOutput)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{usd(f.costUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2 className="pt-2">{t.savingTitle}</h2>
      <div className="card divide-y divide-band">
        <Measure
          t={t}
          status="active"
          title={t.smallTitle}
          source={{ label: t.smallSource, href: "https://platform.claude.com/docs/en/build-with-claude/vision" }}
        >
          {fmt(t.smallText, { budget: n(AI_COPY_BUDGET) })}{" "}
          {s.images ? (
            <strong className="font-medium text-ink">
              {fmt(t.smallSaved, { days: DAYS, tokens: n(s.images.savedTokens), share: Math.round(s.images.savedShare * 100), usd: usd(s.images.savedUsd) })}
            </strong>
          ) : (
            t.smallNext
          )}
        </Measure>
        <Measure t={t} status="active" title={t.schemaTitle}>
          {t.schemaText}
        </Measure>
        <Measure
          t={t}
          status="active"
          title={t.effortTitle}
          source={{ label: "Han et al.: Token-Budget-Aware LLM Reasoning", href: "https://arxiv.org/abs/2412.18547" }}
        >
          {t.effortText}
        </Measure>
        <Measure
          t={t}
          status="no"
          title={t.cacheTitle}
          source={{ label: "Anthropic: Prompt Caching", href: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching" }}
        >
          {t.cacheText}
        </Measure>
        <Measure
          t={t}
          status="idea"
          title={t.cascadeTitle}
          source={{ label: "Chen et al.: FrugalGPT", href: "https://arxiv.org/abs/2305.05176" }}
        >
          {t.cascadeText}
        </Measure>
      </div>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="mt-1 font-display text-xl tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-2">{hint}</p>}
    </div>
  );
}

const STATUS = {
  active: { cls: "bg-band text-ink" },
  no: { cls: "bg-band text-ink-2" },
  idea: { cls: "bg-band text-ink-2" },
};

function Measure({ t, status, title, source, children }: { t: Messages["aiPage"]; status: keyof typeof STATUS; title: string; source?: { label: string; href: string }; children: React.ReactNode }) {
  const st = STATUS[status];
  return (
    <div className="space-y-1.5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">{title}</p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{t[status]}</span>
      </div>
      <p className="text-sm text-ink-2">{children}</p>
      {source && (
        <a href={source.href} target="_blank" rel="noreferrer" className="text-xs text-ink hover:underline">
          {source.label} ↗
        </a>
      )}
    </div>
  );
}
