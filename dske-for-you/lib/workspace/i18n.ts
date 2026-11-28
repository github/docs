import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "../../shared/const";
import { isWorkspaceError } from "../../shared/workspace/errors";
import { commonCopy } from "./copy/common";
import { customerCopy } from "./copy/customer";
import { errorCopy } from "./copy/errors";
import { insightsCopy } from "./copy/insights";
import { staffCopy } from "./copy/staff";
import type { Language } from "./data";

export const copy = { ...commonCopy, ...customerCopy, ...staffCopy, ...insightsCopy } as const;
export type CopyKey = keyof typeof copy;

/** t("seatsLeft", "ar", { n: 3 }) → "3 مكان فاضي". */
export function t(key: CopyKey, language: Language, vars?: Record<string, string | number>): string {
  let text: string = copy[key][language];
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value));
  return text;
}

/** Translates any thrown API/network error into a user-facing sentence. */
export function errorText(error: unknown, language: Language): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (isWorkspaceError(message)) return errorCopy[message][language];
  if (message === UNAUTHED_ERR_MSG) return errorCopy.unauthenticated[language];
  if (message === NOT_ADMIN_ERR_MSG) return errorCopy.forbidden[language];
  if (/fetch|network|Failed to|ECONN|timeout/i.test(message)) return commonCopy.offline[language];
  return errorCopy.unknown[language];
}

export const isUnauthenticated = (error: unknown) => error instanceof Error && error.message === UNAUTHED_ERR_MSG;
