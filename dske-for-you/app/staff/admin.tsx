import { useState } from "react";
import { Platform, Share, Text, View } from "react-native";

import { Button, Card, Chip, Field, Header, Loading, Notice, Row, Screen, SectionTitle, useFlash, useT } from "@/components/dske";
import { AlertsSection, AutomationSection, MenuPricesSection, OccupancySection, RevenueHero } from "@/components/staff/admin-sections";
import { StaffGate } from "@/components/staff/gate";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { cairoDate } from "@/lib/workspace/time";
import { useAccount } from "@/lib/workspace/use-account";

const ROLES = [{ role: "user", key: "roleUser" }, { role: "reception", key: "roleReception" }, { role: "admin", key: "roleAdmin" }, { role: "owner", key: "roleOwner" }] as const;

function AdminConsole() {
  const c = useColors();
  const { t, err, align } = useT();
  const account = useAccount();
  const { flash, show } = useFlash(6000);
  const utils = trpc.useUtils();
  const overview = trpc.workspace.admin.overview.useQuery(undefined, { refetchInterval: 30_000 });
  const [search, setSearch] = useState("");
  const [wallet, setWallet] = useState("");
  const users = trpc.workspace.admin.users.useQuery({ search: search.trim() || undefined });
  const onError = (e: unknown) => show(err(e), "error");
  const refresh = () => utils.workspace.admin.invalidate();
  const ack = trpc.workspace.admin.ackAlert.useMutation({ onSuccess: () => void refresh(), onError });
  const capacity = trpc.workspace.admin.setCapacity.useMutation({ onSuccess: () => { show(t("saved")); void refresh(); }, onError });
  const role = trpc.workspace.admin.setRole.useMutation({ onSuccess: () => { show(t("saved")); void refresh(); }, onError });
  const setWalletReceiver = trpc.workspace.admin.setWalletReceiver.useMutation({ onSuccess: () => { show(t("saved")); setWallet(""); void refresh(); }, onError });

  const exportCsv = async () => {
    const today = cairoDate(new Date());
    try {
      const result = await utils.workspace.admin.exportPayments.fetch({ from: `${today.slice(0, 8)}01`, to: today });
      if (Platform.OS === "web" && typeof document !== "undefined") {
        const url = URL.createObjectURL(new Blob([`﻿${result.csv}`], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url; a.download = `dske-payments-${result.from}-${result.to}.csv`; a.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({ message: result.csv, title: `dske-payments-${result.from}-${result.to}.csv` });
      }
      show(t("exportReady", { n: result.count }));
    } catch (e) {
      onError(e);
    }
  };

  const data = overview.data;
  return (
    <Screen onRefresh={() => void refresh()} refreshing={overview.isRefetching}>
      <Header title={t("tabAdmin")} caption={t("opsTitle")} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}
      {overview.error ? <Notice text={err(overview.error)} tone="error" action={t("retry")} onAction={() => void overview.refetch()} /> : null}
      {!data ? <Loading text={t("loading")} /> : (
        <>
          <AlertsSection alerts={data.alerts} onAck={(id) => ack.mutate({ id })} acking={ack.isPending ? ack.variables?.id ?? null : null} />
          <RevenueHero day={data.day} pendingPayments={data.pendingPayments} openOrders={data.openOrders} />
          <OccupancySection spaces={data.occupancy.filter((s) => s.kind !== "classroom")} saving={capacity.isPending} onSave={(spaceCode, cap) => capacity.mutate({ spaceCode, capacity: cap })} />
        </>
      )}
      <AutomationSection onError={onError} onSaved={() => show(t("saved"))} />
      <MenuPricesSection onError={onError} />
      <Card>
        <SectionTitle title={t("walletNumber")} icon="phone-portrait-outline" />
        <Field label={t("walletNumber")} value={wallet} onChangeText={setWallet} keyboardType="phone-pad" placeholder="01XXXXXXXXX" ltr />
        <Button label={t("save")} size="md" disabled={!wallet.trim()} loading={setWalletReceiver.isPending} onPress={() => setWalletReceiver.mutate({ phone: wallet })} />
      </Card>
      <Card>
        <SectionTitle title={t("roles")} icon="key-outline" />
        <Field label={t("searchUsers")} value={search} onChangeText={setSearch} />
        {(users.data ?? []).map((u) => (
          <View key={u.id} style={{ gap: 8, paddingVertical: 8, borderTopWidth: 1, borderColor: c.border }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: c.foreground, textAlign: align }}>{u.name ?? "—"}{u.email ? <Text style={{ color: c.muted, fontWeight: "500" }}>{`  ${u.email}`}</Text> : null}</Text>
            <Row style={{ flexWrap: "wrap" }} gap={6}>
              {ROLES.filter((r) => account.role === "owner" || (r.role !== "admin" && r.role !== "owner")).map((r) => (
                <Chip key={r.role} label={t(r.key)} selected={u.role === r.role} disabled={u.id === account.user?.id || (account.role !== "owner" && (u.role === "admin" || u.role === "owner"))}
                  onPress={() => u.role !== r.role && role.mutate({ userId: u.id, role: r.role })} />
              ))}
            </Row>
          </View>
        ))}
      </Card>
      <Button label={t("exportCsv")} variant="secondary" icon="download-outline" onPress={() => void exportCsv()} />
    </Screen>
  );
}

export default function AdminScreen() {
  return <StaffGate admin><AdminConsole /></StaffGate>;
}
