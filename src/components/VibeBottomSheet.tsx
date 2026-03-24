import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { VibeCard } from '@/src/components/VibeCard';
import { Contributor, Place, SheetTab } from '@/src/types/models';

type Props = {
  activeTab: SheetTab;
  selectedPlaceId: string | null;
  nearbyPlaces: Place[];
  alongRoutePlaces: Place[];
  contributorsById: Record<string, Contributor>;
  onChangeTab: (tab: SheetTab) => void;
  onSelectPlace: (placeId: string) => void;
};

export function VibeBottomSheet({
  activeTab,
  selectedPlaceId,
  nearbyPlaces,
  alongRoutePlaces,
  contributorsById,
  onChangeTab,
  onSelectPlace,
}: Props) {
  const places = activeTab === 'nearby' ? nearbyPlaces : alongRoutePlaces;

  return (
    <View style={styles.sheet}>
      <View style={styles.handle} />
      <View style={styles.tabRow}>
        <Pressable
          onPress={() => onChangeTab('nearby')}
          style={[styles.tab, activeTab === 'nearby' && styles.activeTab]}>
          <Text style={[styles.tabText, activeTab === 'nearby' && styles.activeTabText]}>Nearby</Text>
        </Pressable>
        <Pressable
          onPress={() => onChangeTab('along_route')}
          style={[styles.tab, activeTab === 'along_route' && styles.activeTab]}>
          <Text style={[styles.tabText, activeTab === 'along_route' && styles.activeTabText]}>
            Along Route
          </Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardsRow}>
        {places.map((place) => (
          <VibeCard
            key={place.id}
            place={place}
            isSelected={selectedPlaceId === place.id}
            contributor={contributorsById[place.contributorId]}
            onPress={() => onSelectPlace(place.id)}
          />
        ))}
        {!places.length ? <Text style={styles.empty}>No places match current filters.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    bottom: 0,
    paddingBottom: 26,
    paddingTop: 10,
    position: 'absolute',
    width: '100%',
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: '#CBD5E1',
    borderRadius: 999,
    height: 4,
    marginBottom: 10,
    width: 44,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
  },
  tab: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  activeTab: {
    backgroundColor: '#0F172A',
  },
  tabText: {
    color: '#334155',
    fontWeight: '700',
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  cardsRow: {
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  empty: {
    color: '#64748B',
    paddingHorizontal: 12,
    paddingVertical: 20,
  },
});
