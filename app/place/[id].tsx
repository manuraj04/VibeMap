import { useLocalSearchParams } from 'expo-router';

import { DetailScreen } from '@/src/screens/DetailScreen';

export default function PlaceDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <DetailScreen placeId={id ?? ''} />;
}
