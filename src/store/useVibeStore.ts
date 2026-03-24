import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { CATEGORIES, Category, CityKey, SheetTab } from "@/src/types/models";

type VibeStore = {
  locationMode: "current" | "city";
  selectedCity: CityKey;
  selectedCategories: Category[];
  activeTab: SheetTab;
  selectedPlaceId: string | null;
  onboardingComplete: boolean;
  setLocationMode: (mode: "current" | "city") => void;
  setCity: (city: CityKey) => void;
  toggleCategory: (category: Category) => void;
  setTab: (tab: SheetTab) => void;
  setSelectedPlaceId: (placeId: string | null) => void;
  completeOnboarding: (
    categories: Category[],
    city: CityKey,
    locationMode: "current" | "city",
  ) => void;
};

export const useVibeStore = create<VibeStore>()(
  persist(
    (set) => ({
      locationMode: "city",
      selectedCity: "shivamogga",
      selectedCategories: [...CATEGORIES],
      activeTab: "nearby",
      selectedPlaceId: null,
      onboardingComplete: false,
      setLocationMode: (locationMode) => set({ locationMode }),
      setCity: (city) => set({ selectedCity: city, selectedPlaceId: null }),
      toggleCategory: (category) =>
        set((state) => {
          const exists = state.selectedCategories.includes(category);
          const selectedCategories = exists
            ? state.selectedCategories.filter((item) => item !== category)
            : [...state.selectedCategories, category];

          return {
            selectedCategories: selectedCategories.length
              ? selectedCategories
              : [category],
          };
        }),
      setTab: (tab) => set({ activeTab: tab }),
      setSelectedPlaceId: (selectedPlaceId) => set({ selectedPlaceId }),
      completeOnboarding: (categories, city, locationMode) =>
        set({
          onboardingComplete: true,
          locationMode,
          selectedCity: city,
          selectedCategories: categories.length ? categories : [...CATEGORIES],
        }),
    }),
    {
      name: "vibe-map-store",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        onboardingComplete: state.onboardingComplete,
        locationMode: state.locationMode,
        selectedCategories: state.selectedCategories,
        selectedCity: state.selectedCity,
      }),
    },
  ),
);
