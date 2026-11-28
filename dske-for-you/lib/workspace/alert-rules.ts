import type { CopyKey } from "./i18n";

export type AlertTone = "success" | "error";

/** Maps a status change to the message the customer should see, or null. Pure — unit-tested. */
export function alertForTransition(key: string, before: string, after: string): { copy: CopyKey; tone: AlertTone } | null {
  if (key.startsWith("order:") && after === "ready") return { copy: "orderReady", tone: "success" };
  if (key.startsWith("checkout:") && after === "paid" && before !== "paid") return { copy: "paidSuccess", tone: "success" };
  if (key.startsWith("checkout:") && before === "transfer_submitted" && after === "awaiting_transfer") return { copy: "transferRejected", tone: "error" };
  return null;
}
