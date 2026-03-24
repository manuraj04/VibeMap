import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { Contributor, Place } from "@/src/types/models";

type Props = {
  place: Place;
  isSelected?: boolean;
  contributor?: Contributor;
  onPress: () => void;
};

export function VibeCard({ place, isSelected, contributor, onPress }: Props) {
  return (
    <Pressable
      style={[
        styles.card,
        isSelected && styles.cardSelected,
        !isSelected && styles.cardMuted,
      ]}
      onPress={onPress}
    >
      <View style={styles.rowBetween}>
        <Text style={styles.name}>{place.name}</Text>
        <Text style={styles.distance}>{Math.round(place.distanceMeters)}m</Text>
      </View>
      <Text style={styles.tag}>{place.category.replace("_", " ")}</Text>
      <Text numberOfLines={2} style={styles.quote}>{`"${place.quote}"`}</Text>
      <Text numberOfLines={1} style={styles.tips}>
        Tip: {place.tips[0]}
      </Text>
      {contributor?.avatarUrl ? (
        <View style={styles.contributorRow}>
          <Image
            source={{ uri: contributor.avatarUrl }}
            style={styles.avatar}
          />
          <Text style={styles.contributorName}>
            {contributor?.name ?? "Local contributor"}
          </Text>
        </View>
      ) : (
        <View style={styles.contributorRow}>
          <View style={[styles.avatar, styles.avatarPlaceholder]} />
          <Text style={styles.contributorName}>Local contributor</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    elevation: 3,
    gap: 5,
    marginRight: 12,
    padding: 12,
    shadowColor: "#0B1020",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    width: 248,
  },
  cardSelected: {
    borderColor: "#0E7490",
    borderWidth: 2,
  },
  cardMuted: {
    opacity: 0.8,
  },
  rowBetween: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  name: {
    color: "#0F172A",
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    marginRight: 8,
  },
  distance: {
    color: "#0E7490",
    fontWeight: "700",
  },
  tag: {
    color: "#334155",
    fontSize: 12,
    textTransform: "capitalize",
  },
  quote: {
    color: "#111827",
    fontSize: 13,
    fontStyle: "italic",
  },
  tips: {
    color: "#374151",
    fontSize: 12,
  },
  contributorRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  avatar: {
    borderRadius: 12,
    height: 24,
    width: 24,
  },
  avatarPlaceholder: {
    backgroundColor: "#E2E8F0",
  },
  contributorName: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "600",
  },
});
