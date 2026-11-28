import { router } from "expo-router";
import type { ReactNode } from "react";

import { Button, Header, Loading, Notice, Screen, useT } from "@/components/dske";
import { useAccount } from "@/lib/workspace/use-account";

/** Renders children only for staff (or admins when `admin`). The API enforces the same rule on every call. */
export function StaffGate({ admin = false, children }: { admin?: boolean; children: ReactNode }) {
  const { t } = useT();
  const account = useAccount();
  if (account.loading) return <Screen><Loading text={t("loading")} /></Screen>;
  const allowed = admin ? account.isAdmin : account.isStaff;
  if (allowed) return <>{children}</>;
  return (
    <Screen>
      <Header title={t("opsTitle")} />
      <Notice text={admin ? t("adminOnly") : t("staffOnly")} tone="warning" />
      {!account.user ? <Button label={t("signIn")} icon="log-in-outline" onPress={() => void account.signIn()} /> : null}
      <Button label={t("backToApp")} variant="secondary" icon="arrow-undo-outline" onPress={() => router.replace("/(tabs)")} />
    </Screen>
  );
}
