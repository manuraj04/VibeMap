import { StyleSheet, View } from 'react-native';

import { Category } from '@/src/types/models';

type Props = {
  category: Category;
  isSelected?: boolean;
};

const categoryColor: Record<Category, string> = {
  food: '#F97316',
  art: '#7C3AED',
  sacred: '#0EA5E9',
  music: '#10B981',
  evening_spots: '#EF4444',
  local_life: '#3B82F6',
  photography: '#E11D48',
  shopping: '#F59E0B',
};

export function VibePin({ category, isSelected }: Props) {
  return (
    <View style={[styles.pin, { backgroundColor: categoryColor[category] }, isSelected && styles.selected]}>
      <View style={styles.centerDot} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: {
    borderColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    transform: [{ scale: 1.15 }],
  },
  centerDot: {
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    height: 8,
    width: 8,
  },
});
