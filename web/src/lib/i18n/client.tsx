"use client";

import { createContext, useContext } from "react";
import type { Locale } from "./locale";
import { MESSAGES } from "./messages";

const LocaleContext = createContext<Locale>("en");

/** Im Root-Layout gesetzt; Client-Komponenten lesen die Texte über useMessages(). */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useMessages() {
  return MESSAGES[useContext(LocaleContext)];
}
