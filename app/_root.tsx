import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

export default function RootLayout() {
  return (
    <>
      <Stack
        screenOptions={{ headerShown: false }}
        initialRouteName="index">
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="place/[id]"
          options={{
            headerShown: true,
            title: 'Vibe Detail',
            headerBackTitle: 'Map',
          }}
        />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}
