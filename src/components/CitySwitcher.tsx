import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { CITY_CONFIGS } from '@/src/constants/cities';
import { CityKey } from '@/src/types/models';

type Props = {
  selectedCity: CityKey;
  onSelect: (city: CityKey) => void;
};

export function CitySwitcher({ selectedCity, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {CITY_CONFIGS.map((city) => {
        const isActive = city.key === selectedCity;

        return (
          <Pressable
            key={city.key}
            onPress={() => onSelect(city.key)}
            style={[styles.pill, isActive && styles.activePill]}>
            <Text style={[styles.pillText, isActive && styles.activePillText]}>{city.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingHorizontal: 12,
  },
  pill: {
    backgroundColor: '#F2F4F8',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  activePill: {
    backgroundColor: '#092635',
  },
  pillText: {
    color: '#243447',
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  activePillText: {
    color: '#FFFFFF',
  },
});
