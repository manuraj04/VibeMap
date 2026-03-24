import axios from 'axios';

const directionsUrlTemplate = process.env.EXPO_PUBLIC_DIRECTIONS_URL_TEMPLATE ?? '';

export type Coordinate = {
  latitude: number;
  longitude: number;
};

export async function fetchRoute(start: Coordinate, end: Coordinate) {
  if (!directionsUrlTemplate) {
    return null;
  }

  const requestUrl = directionsUrlTemplate
    .replace('{start_lng}', String(start.longitude))
    .replace('{start_lat}', String(start.latitude))
    .replace('{end_lng}', String(end.longitude))
    .replace('{end_lat}', String(end.latitude));

  const response = await axios.get(requestUrl);

  return response.data;
}
