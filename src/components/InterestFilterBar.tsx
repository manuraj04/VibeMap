import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { CATEGORIES, Category } from "@/src/types/models";

type Props = {
  selected: Category[];
  onToggle: (category: Category) => void;
};

function formatLabel(value: string) {
  return value.replace("_", " ");
}

export function InterestFilterBar({ selected, onToggle }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {CATEGORIES.map((category) => {
        const isActive = selected.includes(category);

        return (
          <Pressable
            key={category}
            onPress={() => onToggle(category)}
            style={[styles.pill, isActive && styles.activePill]}
          >
            <Text style={[styles.pillText, isActive && styles.activePillText]}>
              {formatLabel(category)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingHorizontal: 10,
  },
  pill: {
    backgroundColor: "#FFFFFF",
    borderColor: "#D4D9E2",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  activePill: {
    backgroundColor: "#D9F3FF",
    borderColor: "#0E7490",
  },
  pillText: {
    color: "#374151",
    fontSize: 13,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  activePillText: {
    color: "#0E7490",
  },
});
