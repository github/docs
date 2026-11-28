import { useCallback } from "react";

import { errorText, t as translate, type CopyKey } from "@/lib/workspace/i18n";
import { EGP } from "@/lib/workspace/data";
import { useWorkspace } from "@/lib/workspace/store";

/** Language-bound helpers: t(), money(), err(), and direction-aware alignment. */
export function useT() {
  const { language, isRTL } = useWorkspace();
  const t = useCallback((key: CopyKey, vars?: Record<string, string | number>) => translate(key, language, vars), [language]);
  const money = useCallback((amount: number) => EGP(amount, language), [language]);
  const err = useCallback((error: unknown) => errorText(error, language), [language]);
  return {
    t,
    money,
    err,
    lang: language,
    isRTL,
    align: (isRTL ? "right" : "left") as "right" | "left",
    dir: (isRTL ? "rtl" : "ltr") as "rtl" | "ltr",
    /** Chevron that points "forward" in the current reading direction. */
    forward: (isRTL ? "chevron-back" : "chevron-forward") as "chevron-back" | "chevron-forward",
  };
}
