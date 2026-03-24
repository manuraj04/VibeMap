import { Redirect } from 'expo-router';

import { useVibeStore } from '@/src/store/useVibeStore';

export default function EntryScreen() {
  const onboardingComplete = useVibeStore((state) => state.onboardingComplete);

  // Debug: Log the state to see what's happening
  console.log('EntryScreen - onboardingComplete:', onboardingComplete);
  
  if (!onboardingComplete) {
    // For testing: just redirect to onboarding
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(tabs)" />;
}
