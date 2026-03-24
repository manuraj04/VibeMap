import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0E7490",
        tabBarLabelStyle: { fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Map",
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Profile",
        }}
      />
    </Tabs>
  );
}
