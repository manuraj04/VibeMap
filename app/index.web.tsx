import { Redirect } from "expo-router";

import { useVibeStore } from "@/src/store/useVibeStore";

export default function WebEntryScreen() {
  const onboardingComplete = useVibeStore((state) => state.onboardingComplete);

  return <Redirect href={onboardingComplete ? "/(tabs)" : "/onboarding"} />;
}
