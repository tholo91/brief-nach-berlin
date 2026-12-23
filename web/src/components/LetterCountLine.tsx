"use client";

import { useLocale, useUiCopy } from "@/components/i18n/LocaleProvider";

export function LetterCountLine({ count }: { count: number }) {
  const { locale } = useLocale();
  const { home } = useUiCopy();

  return (
    <p className="mt-4 md:mt-8 text-center font-typewriter text-xs sm:text-sm tracking-widest uppercase text-warmgrau/50 mb-1 px-6">
      {home.lettersBefore}{" "}
      <span className="font-bold text-waldgruen">{count.toLocaleString(locale)}</span>{" "}
      {home.lettersAfter}
    </p>
  );
}
