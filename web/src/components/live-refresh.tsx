"use client";

// Mo’s Standard F39 – aktuelle Daten ohne Handgriff:
// 1. Neue Messwerte (Realtime-INSERT auf `readings`) laden die Seite neu (gebündelt, 2 s).
// 2. Wird die App wieder sichtbar und war > 30 s weg, lädt sie neu.
// 3. Ziehen nach unten lädt neu – nur als installierte Web-App (dort fehlt das Ziehen des Browsers).
// 4. Gleichwertiger Knopf „Aktualisieren“ in der Kopfzeile (Ereignis "mos:refresh").
// router.refresh() holt nur Server-Daten neu; Zustand in Formularen (Getipptes) bleibt erhalten.
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Loader } from "@/components/loader";
import { useMessages } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";

const PULL_TRIGGER = 70; // px
const VISIBLE_GAP = 30_000; // ms

export const REFRESH_EVENT = "mos:refresh";

export function LiveRefresh() {
  return usePathname() === "/login" ? null : <Live />;
}

function Live() {
  const router = useRouter();
  const m = useMessages();
  const [pending, startTransition] = useTransition();
  const [pull, setPull] = useState(0);
  const last = useRef(0);

  const refresh = useCallback(
    (reason: "realtime" | "visible" | "pull" | "button") => {
      last.current = Date.now();
      const root = document.documentElement;
      root.dataset.refreshReason = reason;
      root.dataset.refreshCount = String(Number(root.dataset.refreshCount ?? 0) + 1);
      startTransition(() => router.refresh());
    },
    [router],
  );

  // 1. Realtime
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let cancelled = false;
    // Erst die Sitzung aus dem Cookie laden: sonst abonniert der Kanal als „anonym“, und RLS liefert nichts.
    void supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return; // abgebaut, während das Token gesetzt wurde
      channel = supabase
        .channel("readings-live")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "readings" }, () => {
          clearTimeout(timer);
          timer = setTimeout(() => refresh("realtime"), 2000);
        })
        .subscribe((status) => {
          document.documentElement.dataset.realtime = status;
        });
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refresh]);

  // 2. Zurück in der App
  useEffect(() => {
    // gemessen wird die Zeit, in der die App verborgen war – nicht die seit dem letzten Neuladen
    let hiddenAt: number | null = null;
    const onVisible = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (document.visibilityState === "visible" && hiddenAt !== null && Date.now() - hiddenAt > VISIBLE_GAP) {
        hiddenAt = null;
        refresh("visible");
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  // 4. Knopf
  useEffect(() => {
    const onButton = () => refresh("button");
    window.addEventListener(REFRESH_EVENT, onButton);
    return () => window.removeEventListener(REFRESH_EVENT, onButton);
  }, [refresh]);

  // 3. Ziehen nach unten
  useEffect(() => {
    // Je Berührung geprüft: im Browser-Tab zieht der Browser selbst, nur die installierte Web-App braucht die Geste.
    const standalone = () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      document.documentElement.dataset.pullRefresh === "on"; // nur für E2E
    let y0: number | null = null;
    let dist = 0;
    const onStart = (e: TouchEvent) => {
      y0 = standalone() && window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      dist = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (y0 === null) return;
      dist = Math.max(0, e.touches[0].clientY - y0);
      setPull(Math.min(dist, 120));
    };
    const onEnd = () => {
      if (y0 !== null && dist >= PULL_TRIGGER) refresh("pull");
      y0 = null;
      dist = 0;
      setPull(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [refresh]);

  return (
    <>
      {pull > 0 && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center" style={{ paddingTop: `calc(env(safe-area-inset-top) + ${pull / 2}px)` }}>
          <span className="rounded-full bg-white/90 px-3 py-1 text-xs text-stone-500 shadow dark:bg-stone-900/90">
            {pull >= PULL_TRIGGER ? m.live.release : m.live.pull}
          </span>
        </div>
      )}
      {pending && (
        <div className="pointer-events-none fixed inset-x-0 z-50 flex justify-center" style={{ top: "calc(env(safe-area-inset-top) + 0.5rem)" }}>
          <div className="rounded-full bg-white/90 px-3 py-1 shadow dark:bg-stone-900/90">
            <Loader inline label={m.live.refreshing} />
          </div>
        </div>
      )}
    </>
  );
}

/** Knopf in der Kopfzeile – gleichwertig zum Ziehen (Mo’s Standard F4/F39). */
export function RefreshButton() {
  const m = useMessages();
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(REFRESH_EVENT))}
      className="tap pressable rounded-full px-3 py-1.5 text-stone-500 hover:bg-stone-200/60 dark:hover:bg-stone-800"
    >
      {m.nav.refresh}
    </button>
  );
}
