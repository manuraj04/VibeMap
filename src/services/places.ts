import { places } from '@/src/data/mockData';
import { CityKey, Place } from '@/src/types/models';

export async function getPlacesByCity(city: CityKey): Promise<Place[]> {
  return places.filter((place) => place.city === city);
}

export async function getPlaceById(placeId: string): Promise<Place | undefined> {
  return places.find((place) => place.id === placeId);
}
