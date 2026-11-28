import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform, View, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LiveBanner, useT } from "@/components/dske";
import { useCustomerAlerts } from "@/lib/workspace/use-live-alerts";
import { HapticTab } from "@/components/haptic-tab";
import { useColors } from "@/hooks/use-colors";

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (active: IconName, idle: IconName) => function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
  return <Ionicons name={focused ? active : idle} size={size - 1} color={color} />;
};

export default function TabLayout() {
  const c = useColors();
  const { t, dir } = useT();
  const insets = useSafeAreaInsets();
  const bottom = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 8);
  const { flash, clear } = useCustomerAlerts();

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: c.primaryText,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { direction: dir, height: 62 + bottom, paddingTop: 8, paddingBottom: bottom, backgroundColor: c.surface, borderTopColor: c.border, borderTopWidth: 1 },
        tabBarLabelStyle: { fontSize: 11.5, fontWeight: "800" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("tabHome"), tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="menu" options={{ title: t("tabMenu"), tabBarIcon: icon("cafe", "cafe-outline") }} />
      <Tabs.Screen name="pay" options={{ title: t("tabPay"), tabBarIcon: icon("wallet", "wallet-outline") }} />
      <Tabs.Screen name="bookings" options={{ title: t("tabBook"), tabBarIcon: icon("calendar", "calendar-outline") }} />
      <Tabs.Screen name="profile" options={{ title: t("tabAccount"), tabBarIcon: icon("person-circle", "person-circle-outline") }} />
    </Tabs>
    {flash ? <LiveBanner text={flash.text} tone={flash.tone} onDismiss={clear} /> : null}
    </View>
  );
}
