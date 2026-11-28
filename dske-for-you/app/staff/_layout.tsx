import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/components/dske";
import { HapticTab } from "@/components/haptic-tab";
import { StaffGate } from "@/components/staff/gate";
import { useColors } from "@/hooks/use-colors";
import { useAccount } from "@/lib/workspace/use-account";

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (active: IconName, idle: IconName) => function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
  return <Ionicons name={focused ? active : idle} size={size - 1} color={color} />;
};

export default function StaffLayout() {
  const c = useColors();
  const { t, dir } = useT();
  const { isAdmin } = useAccount();
  const insets = useSafeAreaInsets();
  const bottom = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 8);
  return (
    <StaffGate>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarButton: HapticTab,
          tabBarActiveTintColor: c.copperLight,
          tabBarInactiveTintColor: c.onBrandMuted,
          tabBarStyle: { direction: dir, height: 62 + bottom, paddingTop: 8, paddingBottom: bottom, backgroundColor: c.brand, borderTopColor: c.brandLine, borderTopWidth: 1 },
          tabBarLabelStyle: { fontSize: 11.5, fontWeight: "800" },
        }}
      >
        <Tabs.Screen name="index" options={{ title: t("tabDesk"), tabBarIcon: icon("cash", "cash-outline") }} />
        <Tabs.Screen name="kitchen" options={{ title: t("tabKitchen"), tabBarIcon: icon("restaurant", "restaurant-outline") }} />
        <Tabs.Screen name="customers" options={{ title: t("tabCustomers"), tabBarIcon: icon("people", "people-outline") }} />
        <Tabs.Screen name="reports" options={{ title: t("tabReports"), href: isAdmin ? undefined : null, tabBarIcon: icon("analytics", "analytics-outline") }} />
        <Tabs.Screen name="admin" options={{ title: t("tabAdmin"), href: isAdmin ? undefined : null, tabBarIcon: icon("shield-checkmark", "shield-checkmark-outline") }} />
      </Tabs>
    </StaffGate>
  );
}
