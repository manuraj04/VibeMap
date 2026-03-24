import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { CITY_CONFIGS } from "@/src/constants/cities";
import { useVibeStore } from "@/src/store/useVibeStore";
import { CATEGORIES, Category } from "@/src/types/models";

function label(value: string) {
  return value.replace("_", " ");
}

export function OnboardingScreen() {
  const selectedCity = useVibeStore((state) => state.selectedCity);
  const locationMode = useVibeStore((state) => state.locationMode);
  const existing = useVibeStore((state) => state.selectedCategories);
  const completeOnboarding = useVibeStore((state) => state.completeOnboarding);
  console.log('OnboardingScreen mounted', {
    selectedCity,
    locationMode,
    categoriesCount: existing?.length,
  });

  const [step, setStep] = useState<"location" | "interests">("location");
  const [selectedLocationMode, setSelectedLocationMode] = useState<
    "current" | "city"
  >("city");
  const [selectedCityKey, setSelectedCityKey] = useState(selectedCity);
  const [selected, setSelected] = useState<Category[]>(existing);

  const canContinue = useMemo(() => selected.length > 0, [selected.length]);

  const toggle = (category: Category) => {
    setSelected((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  };

  const handleContinue = () => {
    completeOnboarding(selected, selectedCityKey, selectedLocationMode);
    router.replace("/(tabs)");
  };

  const isCurrentSelected = selectedLocationMode === "current";

  return (
    <View style={styles.container}>
      {step === "location" ? (
        <>
          <Text style={styles.title}>Choose Location</Text>
          <Text style={styles.subtitle}>
            Use current location or pick a city to start your map experience.
          </Text>

          <Pressable
            onPress={() => setSelectedLocationMode("current")}
            style={[
              styles.locationCard,
              isCurrentSelected && styles.locationCardActive,
            ]}
          >
            <Text
              style={[
                styles.locationTitle,
                isCurrentSelected && styles.locationTitleActive,
              ]}
            >
              Use Current Location
            </Text>
            <Text
              style={[
                styles.locationSub,
                isCurrentSelected && styles.locationSubActive,
              ]}
            >
              Auto-detect where you are and show nearby vibes.
            </Text>
          </Pressable>

          <Text style={styles.sectionLabel}>Or choose a city</Text>
          <View style={styles.cityList}>
            {CITY_CONFIGS.map((city) => {
              const active =
                selectedLocationMode === "city" && city.key === selectedCityKey;
              return (
                <Pressable
                  key={city.key}
                  onPress={() => {
                    setSelectedLocationMode("city");
                    setSelectedCityKey(city.key);
                  }}
                  style={[styles.cityCard, active && styles.cityCardActive]}
                >
                  <Text
                    style={[styles.cityName, active && styles.cityNameActive]}
                  >
                    {city.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable onPress={() => setStep("interests")} style={styles.button}>
            <Text style={styles.buttonText}>Continue</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.title}>Choose Your Vibe</Text>
          <Text style={styles.subtitle}>
            Pick interests so the map surfaces local stories you care about.
          </Text>
          <ScrollView contentContainerStyle={styles.grid}>
            {CATEGORIES.map((category) => {
              const active = selected.includes(category);
              return (
                <Pressable
                  key={category}
                  onPress={() => toggle(category)}
                  style={[styles.option, active && styles.optionActive]}
                >
                  <Text
                    style={[
                      styles.optionText,
                      active && styles.optionTextActive,
                    ]}
                  >
                    {label(category)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            onPress={handleContinue}
            style={[styles.button, !canContinue && styles.buttonDisabled]}
            disabled={!canContinue}
          >
            <Text style={styles.buttonText}>Start Exploring</Text>
          </Pressable>
          <Pressable
            onPress={() => setStep("location")}
            style={styles.backLink}
          >
            <Text style={styles.backLinkText}>Back to Location</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#F8FAFC",
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 72,
  },
  title: {
    color: "#0F172A",
    fontSize: 34,
    fontWeight: "900",
  },
  subtitle: {
    color: "#334155",
    marginTop: 10,
  },
  locationCard: {
    backgroundColor: "#E2E8F0",
    borderRadius: 14,
    marginTop: 24,
    padding: 16,
  },
  locationCardActive: {
    backgroundColor: "#0E7490",
  },
  locationTitle: {
    color: "#0F172A",
    fontSize: 17,
    fontWeight: "800",
  },
  locationTitleActive: {
    color: "#FFFFFF",
  },
  locationSub: {
    color: "#334155",
    marginTop: 6,
  },
  locationSubActive: {
    color: "#E2E8F0",
  },
  sectionLabel: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginTop: 22,
    textTransform: "uppercase",
  },
  cityList: {
    gap: 10,
    marginTop: 10,
  },
  cityCard: {
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 14,
  },
  cityCardActive: {
    backgroundColor: "#0F172A",
  },
  cityName: {
    color: "#1E293B",
    fontSize: 15,
    fontWeight: "700",
  },
  cityNameActive: {
    color: "#FFFFFF",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 26,
  },
  option: {
    backgroundColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  optionActive: {
    backgroundColor: "#0E7490",
  },
  optionText: {
    color: "#1E293B",
    fontWeight: "700",
    textTransform: "capitalize",
  },
  optionTextActive: {
    color: "#FFFFFF",
  },
  button: {
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderRadius: 12,
    marginBottom: 24,
    marginTop: "auto",
    paddingVertical: 14,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  backLink: {
    alignItems: "center",
    marginBottom: 12,
    marginTop: 8,
  },
  backLinkText: {
    color: "#475569",
    fontWeight: "600",
  },
});
