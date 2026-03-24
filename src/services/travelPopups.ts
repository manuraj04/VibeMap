import { Place } from '@/src/types/models';

type LatLng = {
  latitude: number;
  longitude: number;
};

export type PlaceDiscoveryLabel = 'famous' | 'undiscovered';

export type TravelPopup = {
  placeId: string;
  placeName: string;
  distanceMeters: number;
  label: PlaceDiscoveryLabel;
  message: string;
};

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function haversineDistanceMeters(a: LatLng, b: LatLng) {
  const earthRadius = 6371000;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);

  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

function getDiscoveryLabel(place: Place): PlaceDiscoveryLabel {
  const confidence = place.confidenceScore ?? 0.55;

  if (confidence >= 0.7 || place.alongRouteHint) {
    return 'famous';
  }

  return 'undiscovered';
}

function buildPopupMessage(label: PlaceDiscoveryLabel, distanceMeters: number) {
  const distance = Math.round(distanceMeters);
  if (label === 'famous') {
    return `${distance}m ahead. Locals rate this as a must-visit spot.`;
  }

  return `${distance}m away. Quiet gem with lower footfall.`;
}

export function createTravelPopupCandidate(
  userLocation: LatLng,
  places: Place[],
  dismissedPlaceIds: string[]
): TravelPopup | null {
  const dismissed = new Set(dismissedPlaceIds);

  const candidates = places
    .filter((place) => !dismissed.has(place.id))
    .map((place) => {
      const distanceMeters = haversineDistanceMeters(userLocation, {
        latitude: place.lat,
        longitude: place.lng,
      });
      const label = getDiscoveryLabel(place);

      return {
        place,
        distanceMeters,
        label,
        score: (label === 'famous' ? 1.2 : 1) / Math.max(distanceMeters, 120),
      };
    })
    .filter((item) => item.distanceMeters <= 1800)
    .sort((a, b) => b.score - a.score);

  const best = candidates[0];
  if (!best) {
    return null;
  }

  return {
    placeId: best.place.id,
    placeName: best.place.name,
    distanceMeters: best.distanceMeters,
    label: best.label,
    message: buildPopupMessage(best.label, best.distanceMeters),
  };
}
