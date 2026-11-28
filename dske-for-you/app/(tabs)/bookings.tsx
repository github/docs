import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { RoomPicker, useRoomName, useRoomRate } from "@/components/bookings/room-picker";
import { Badge, Button, Card, Chip, ConfirmSheet, EmptyState, Header, Loading, Notice, Row, Screen, SectionTitle, useFlash, useNow, useT } from "@/components/dske";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { durationLabel, type BookableRoom } from "@/lib/workspace/data";
import { cairoDate } from "@/lib/workspace/time";
import { useAccount } from "@/lib/workspace/use-account";

const DURATIONS = [60, 90, 120, 180, 240];
const STEP_MIN = 30;

export default function BookingsScreen() {
  const c = useColors();
  const { t, err, money, lang, align } = useT();
  const account = useAccount();
  const utils = trpc.useUtils();
  const { flash, show } = useFlash();
  const locale = lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  const now = useNow(30_000);
  const today = cairoDate(new Date(now));
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => cairoDate(new Date(new Date(`${today}T12:00:00Z`).getTime() + i * 86400_000))), [today]);
  const [date, setDate] = useState(days[0]!);
  const [room, setRoom] = useState<BookableRoom>("room_small");
  const [minutes, setMinutes] = useState(90);
  const rate = useRoomRate();
  const roomName = useRoomName();
  const [start, setStart] = useState<Date | null>(null);
  const [cancelId, setCancelId] = useState<number | null>(null);

  const day = trpc.workspace.bookings.day.useQuery({ date, spaceCode: room }, { enabled: !!account.user });
  const mine = trpc.workspace.bookings.mine.useQuery(undefined, { enabled: !!account.user });
  const create = trpc.workspace.bookings.create.useMutation({
    onSuccess: () => { show(t("booked")); setStart(null); void utils.workspace.bookings.invalidate(); },
    onError: (e) => { show(err(e), "error"); void day.refetch(); },
  });
  const cancel = trpc.workspace.bookings.cancel.useMutation({
    onSuccess: () => { setCancelId(null); void utils.workspace.bookings.invalidate(); },
    onError: (e) => { setCancelId(null); show(err(e), "error"); },
  });

  const fmtTime = (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });
  const slots = useMemo(() => {
    const w = day.data?.window;
    if (!w) return [];
    const busy = day.data?.busy ?? [];
    const out: { at: Date; free: boolean }[] = [];
    for (let at = new Date(w.opens).getTime(); at + minutes * 60_000 <= new Date(w.closes).getTime(); at += STEP_MIN * 60_000) {
      const end = at + minutes * 60_000;
      const clash = busy.some((b) => new Date(b.startsAt).getTime() < end && new Date(b.endsAt).getTime() > at);
      out.push({ at: new Date(at), free: !clash && at > now });
    }
    return out;
  }, [day.data, minutes, now]);

  if (!account.user) {
    return (
      <Screen>
        <Header title={t("bookTitle")} subtitle={t("bookSubtitle")} />
        <Notice text={t("signInBody")} tone="info" action={t("signIn")} onAction={() => void account.signIn()} />
      </Screen>
    );
  }

  const upcoming = (mine.data ?? []).filter((b) => b.status === "booked" && new Date(b.endsAt).getTime() > now);
  return (
    <Screen onRefresh={() => void Promise.all([day.refetch(), mine.refetch()])} refreshing={day.isRefetching}>
      <Header title={t("bookTitle")} subtitle={t("bookSubtitle")} />
      {flash ? <Notice text={flash.text} tone={flash.tone} /> : null}

      <SectionTitle title={t("bookRoom")} icon="easel-outline" />
      <RoomPicker value={room} onChange={(r) => { setRoom(r); setStart(null); }} />

      <SectionTitle title={t("bookDay")} icon="calendar-outline" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {days.map((d, i) => {
          const at = new Date(`${d}T12:00:00Z`);
          const selected = d === date;
          return (
            <Pressable key={d} onPress={() => { setDate(d); setStart(null); }} accessibilityRole="button" accessibilityState={{ selected }}
              style={{ width: 66, paddingVertical: 12, borderRadius: 18, alignItems: "center", gap: 2, backgroundColor: selected ? c.foreground : c.surface, borderWidth: 1, borderColor: selected ? c.foreground : c.border }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: selected ? c.background : c.muted }}>{i === 0 ? t("today") : at.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })}</Text>
              <Text style={{ fontSize: 20, fontWeight: "900", color: selected ? c.background : c.foreground }}>{Number(d.slice(8))}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionTitle title={t("bookDuration")} icon="hourglass-outline" />
      <Row style={{ flexWrap: "wrap" }}>
        {DURATIONS.map((m) => <Chip key={m} label={durationLabel(m, lang)} selected={minutes === m} onPress={() => { setMinutes(m); setStart(null); }} />)}
      </Row>

      <SectionTitle title={t("bookStart")} icon="time-outline" />
      {day.isLoading ? <Loading text={t("loading")} /> : !day.data?.window ? <EmptyState icon="moon-outline" text={t("dayClosed")} /> : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {slots.map((s) => {
            const selected = start?.getTime() === s.at.getTime();
            return (
              <Pressable key={s.at.toISOString()} disabled={!s.free} onPress={() => setStart(s.at)} accessibilityRole="button" accessibilityState={{ selected, disabled: !s.free }}
                style={{ width: "23%", minWidth: 74, paddingVertical: 12, borderRadius: 14, alignItems: "center", backgroundColor: selected ? c.primary : s.free ? c.surface : c.surfaceAlt, borderWidth: 1, borderColor: selected ? c.primary : c.border, opacity: s.free ? 1 : 0.55 }}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: selected ? c.onPrimary : s.free ? c.foreground : c.muted, textDecorationLine: s.free ? "none" : "line-through" }}>{fmtTime(s.at)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Button label={start ? t("bookNow", { time: fmtTime(start) }) : t("bookPick")} icon="checkmark-circle-outline" disabled={!start} loading={create.isPending}
        onPress={() => start && create.mutate({ spaceCode: room, startsAt: start.toISOString(), minutes })} />
      {rate(room) != null ? <Text style={{ fontSize: 14, fontWeight: "800", color: c.foreground, textAlign: "center" }}>{t("bookEstimate", { amount: money(((rate(room) ?? 0) * minutes) / 60) })}</Text> : null}
      <Text style={{ fontSize: 12.5, color: c.muted, textAlign: "center" }}>{t("classroomPriceNote")}</Text>

      <SectionTitle title={t("myBookings")} icon="bookmark-outline" />
      {upcoming.length ? upcoming.map((b) => (
        <Card key={b.id}>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ gap: 3, flexShrink: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "800", color: c.primaryText, textAlign: align }}>{roomName(b.spaceCode)}{b.estimate != null ? ` · ${t("bookEstimate", { amount: money(b.estimate) })}` : ""}</Text>
              <Text style={{ fontSize: 15.5, fontWeight: "800", color: c.foreground, textAlign: align }}>{new Date(b.startsAt).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Cairo" })}</Text>
              <Text style={{ fontSize: 14, color: c.muted, textAlign: align }}>{fmtTime(new Date(b.startsAt))} – {fmtTime(new Date(b.endsAt))}</Text>
            </View>
            <Badge label={t("booked")} tone="success" />
          </Row>
          {new Date(b.startsAt).getTime() > now ? <Button label={t("cancelBooking")} variant="secondary" size="sm" icon="close-outline" onPress={() => setCancelId(b.id)} /> : null}
        </Card>
      )) : <EmptyState icon="calendar-clear-outline" text={t("noBookings")} />}
      <ConfirmSheet visible={cancelId != null} title={t("cancelBookingConfirm")} confirmLabel={t("cancelBooking")} cancelLabel={t("back")} danger loading={cancel.isPending}
        onCancel={() => setCancelId(null)} onConfirm={() => cancelId != null && cancel.mutate({ id: cancelId })} />
    </Screen>
  );
}
