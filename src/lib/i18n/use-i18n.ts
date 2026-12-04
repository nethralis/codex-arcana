"use client";

import { TRANSLATIONS, type Locale, type TranslationDict } from "./translations";

/**
 * Aplikasi dikunci penuh ke Bahasa Indonesia agar seluruh tampilan konsisten.
 */
export function useI18n(): {
  locale: Locale;
  t: TranslationDict;
} {
  return {
    locale: "id",
    t: TRANSLATIONS.id,
  };
}
