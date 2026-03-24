import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { contributors, places } from '@/src/data/mockData';

type Props = {
  placeId: string;
};

export function DetailScreen({ placeId }: Props) {
  const place = places.find((item) => item.id === placeId);
  const contributor = contributors.find((item) => item.id === place?.contributorId);

  if (!place) {
    return (
      <View style={styles.center}>
        <Text style={styles.missing}>Place not found.</Text>
      </View>
    );
  }

  const openNavigation = async () => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}&travelmode=driving`;
    await Linking.openURL(url);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{place.name}</Text>
      <Text style={styles.badge}>{place.category.replace('_', ' ')}</Text>
      <Text style={styles.quote}>{`"${place.quote}"`}</Text>
      <Text style={styles.description}>{place.description}</Text>

      <Text style={styles.sectionTitle}>Insider Tips</Text>
      {place.tips.map((tip) => (
        <Text key={tip} style={styles.tipItem}>
          • {tip}
        </Text>
      ))}

      <Text style={styles.sectionTitle}>Contributor</Text>
      <View style={styles.contributorRow}>
        <Image source={{ uri: contributor?.avatarUrl }} style={styles.avatar} />
        <View>
          <Text style={styles.contributorName}>{contributor?.name}</Text>
          <Text style={styles.contributorRole}>{contributor?.role}</Text>
        </View>
      </View>

      <Pressable style={styles.cta} onPress={openNavigation}>
        <Text style={styles.ctaText}>Navigate Here</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 30,
  },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  missing: {
    color: '#334155',
    fontSize: 18,
  },
  title: {
    color: '#0F172A',
    fontSize: 30,
    fontWeight: '900',
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#D9F3FF',
    borderRadius: 999,
    color: '#0E7490',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    textTransform: 'capitalize',
  },
  quote: {
    color: '#111827',
    fontSize: 18,
    fontStyle: 'italic',
    marginTop: 16,
  },
  description: {
    color: '#334155',
    lineHeight: 22,
    marginTop: 10,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 22,
  },
  tipItem: {
    color: '#334155',
    marginTop: 8,
  },
  contributorRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  avatar: {
    borderRadius: 24,
    height: 48,
    width: 48,
  },
  contributorName: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  contributorRole: {
    color: '#475569',
  },
  cta: {
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    marginTop: 28,
    paddingVertical: 14,
  },
  ctaText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
