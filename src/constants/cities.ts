import { CityConfig } from '@/src/types/models';

export const CITY_CONFIGS: CityConfig[] = [
  {
    key: 'shivamogga',
    label: 'Shivamogga',
    center: { latitude: 13.9299, longitude: 75.5681 },
    zoomLevel: 11.5,
  },
  {
    key: 'patna',
    label: 'Patna',
    center: { latitude: 25.5941, longitude: 85.1376 },
    zoomLevel: 11.7,
  },
];

export const CITY_MAP = CITY_CONFIGS.reduce<Record<string, CityConfig>>((acc, city) => {
  acc[city.key] = city;
  return acc;
}, {});
