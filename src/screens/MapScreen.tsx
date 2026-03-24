import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    Alert,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import MapView, { Heatmap, Marker, Polyline, UrlTile } from "react-native-maps";

import { CitySwitcher } from "@/src/components/CitySwitcher";
import { InterestFilterBar } from "@/src/components/InterestFilterBar";
import { VibeBottomSheet } from "@/src/components/VibeBottomSheet";
import { VibePin } from "@/src/components/VibePin";
import { CITY_MAP } from "@/src/constants/cities";
import { contributors, places } from "@/src/data/mockData";
import { Coordinate, fetchRoute } from "@/src/services/directions";
import {
    createTravelPopupCandidate,
    TravelPopup,
} from "@/src/services/travelPopups";
import { useVibeStore } from "@/src/store/useVibeStore";
import { CityKey } from "@/src/types/models";

const mapmyIndiaTileTemplate =
  process.env.EXPO_PUBLIC_MAPMYINDIA_TILE_URL_TEMPLATE ?? "";

type LatLng = {
  latitude: number;
  longitude: number;
};

type RouteStep = {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
};

type PlaceCluster = {
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  placeIds: string[];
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

function pointToSegmentDistanceMeters(
  point: LatLng,
  start: LatLng,
  end: LatLng,
) {
  const x = point.longitude;
  const y = point.latitude;
  const x1 = start.longitude;
  const y1 = start.latitude;
  const x2 = end.longitude;
  const y2 = end.latitude;

  const dx = x2 - x1;
  const dy = y2 - y1;

  if (dx === 0 && dy === 0) {
    return haversineDistanceMeters(point, start);
  }

  const t = Math.max(
    0,
    Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)),
  );
  const projection = {
    latitude: y1 + t * dy,
    longitude: x1 + t * dx,
  };

  return haversineDistanceMeters(point, projection);
}

function pointToPathDistanceMeters(point: LatLng, path: LatLng[]) {
  if (path.length < 2) {
    return Number.POSITIVE_INFINITY;
  }

  let minDistance = Number.POSITIVE_INFINITY;
  for (let i = 1; i < path.length; i += 1) {
    const segmentDistance = pointToSegmentDistanceMeters(
      point,
      path[i - 1],
      path[i],
    );
    if (segmentDistance < minDistance) {
      minDistance = segmentDistance;
    }
  }

  return minDistance;
}

function parseCoordinateArray(value: unknown): Coordinate[] | null {
  if (!Array.isArray(value) || value.length < 2) {
    return null;
  }

  const first = value[0];

  if (Array.isArray(first) && first.length >= 2) {
    const converted = value
      .map((pair) => {
        if (!Array.isArray(pair) || pair.length < 2) {
          return null;
        }

        const longitude = Number(pair[0]);
        const latitude = Number(pair[1]);
        if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
          return null;
        }

        return { latitude, longitude };
      })
      .filter((item): item is Coordinate => item !== null);

    return converted.length > 1 ? converted : null;
  }

  if (typeof first === "object" && first !== null) {
    const converted = value
      .map((item) => {
        if (typeof item !== "object" || item === null) {
          return null;
        }

        const possible = item as {
          latitude?: number;
          longitude?: number;
          lat?: number;
          lng?: number;
        };

        const latitude = Number(possible.latitude ?? possible.lat);
        const longitude = Number(possible.longitude ?? possible.lng);
        if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
          return null;
        }

        return { latitude, longitude };
      })
      .filter((item): item is Coordinate => item !== null);

    return converted.length > 1 ? converted : null;
  }

  return null;
}

function extractRouteCoordinates(payload: unknown): Coordinate[] | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const response = payload as {
    routes?: { geometry?: { coordinates?: unknown } }[];
    features?: { geometry?: { coordinates?: unknown } }[];
    route?: { geometry?: { coordinates?: unknown } };
    geometry?: { coordinates?: unknown };
  };

  const candidates = [
    response.routes?.[0]?.geometry?.coordinates,
    response.features?.[0]?.geometry?.coordinates,
    response.route?.geometry?.coordinates,
    response.geometry?.coordinates,
  ];

  for (const candidate of candidates) {
    const parsed = parseCoordinateArray(candidate);
    if (parsed && parsed.length > 1) {
      return parsed;
    }
  }

  return null;
}

function extractRouteSteps(payload: unknown): RouteStep[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const response = payload as {
    routes?: unknown[];
    features?: unknown[];
    route?: unknown;
  };

  const routeCandidate = response.routes?.[0] as
    | {
        legs?: { steps?: unknown[] }[];
        steps?: unknown[];
        distance?: number;
        duration?: number;
      }
    | undefined;

  const featureCandidate = response.features?.[0] as
    | {
        properties?: {
          steps?: unknown[];
        };
      }
    | undefined;

  const routeRootCandidate = response.route as
    | {
        legs?: { steps?: unknown[] }[];
      }
    | undefined;

  const candidates = [
    routeCandidate?.legs?.[0]?.steps,
    routeCandidate?.steps,
    featureCandidate?.properties?.steps,
    routeRootCandidate?.legs?.[0]?.steps,
  ];

  for (const candidate of candidates) {
    if (!Array.isArray(candidate) || !candidate.length) {
      continue;
    }

    const steps = candidate
      .map((rawStep) => {
        if (!rawStep || typeof rawStep !== "object") {
          return null;
        }

        const step = rawStep as {
          maneuver?: { instruction?: string };
          instruction?: string;
          html_instructions?: string;
          name?: string;
          distance?: number;
          length?: number;
          duration?: number;
          time?: number;
        };

        const instruction =
          step.maneuver?.instruction ??
          step.instruction ??
          step.html_instructions ??
          (step.name ? `Continue on ${step.name}` : "Continue");

        const distanceMeters = Number(step.distance ?? step.length ?? 0);
        const durationSeconds = Number(step.duration ?? step.time ?? 0);

        return {
          instruction,
          distanceMeters: Number.isNaN(distanceMeters) ? 0 : distanceMeters,
          durationSeconds: Number.isNaN(durationSeconds) ? 0 : durationSeconds,
        };
      })
      .filter((item): item is RouteStep => item !== null)
      .slice(0, 8);

    if (steps.length) {
      return steps;
    }
  }

  if (routeCandidate && typeof routeCandidate === "object") {
    const distanceMeters = Number(routeCandidate.distance ?? 0);
    const durationSeconds = Number(routeCandidate.duration ?? 0);

    if (!Number.isNaN(distanceMeters) && distanceMeters > 0) {
      return [
        {
          instruction: "Head to destination",
          distanceMeters,
          durationSeconds: Number.isNaN(durationSeconds) ? 0 : durationSeconds,
        },
      ];
    }
  }

  return [];
}

function formatDuration(durationSeconds: number) {
  if (!durationSeconds || durationSeconds <= 0) {
    return "~";
  }

  const minutes = Math.max(1, Math.round(durationSeconds / 60));
  return `${minutes} min`;
}

const getClosestCityKey = (
  latitude: number,
  longitude: number,
  fallbackCity: CityKey,
): CityKey => {
  const cityEntries = Object.entries(CITY_MAP) as [
    CityKey,
    { center: { latitude: number; longitude: number } },
  ][];

  return cityEntries.reduce(
    (best, [cityKey, config]) => {
      const distanceScore =
        Math.pow(config.center.latitude - latitude, 2) +
        Math.pow(config.center.longitude - longitude, 2);

      return distanceScore < best.distanceScore
        ? { cityKey, distanceScore }
        : best;
    },
    {
      cityKey: fallbackCity,
      distanceScore: Number.POSITIVE_INFINITY,
    },
  ).cityKey;
};

const contributorsById = contributors.reduce<
  Record<string, (typeof contributors)[number]>
>((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

export function MapScreen() {
  const isWeb = Platform.OS === "web";
  const mapRef = useRef<MapView | null>(null);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [focusRouteContext, setFocusRouteContext] = useState(false);
  const [mapRegion, setMapRegion] = useState<{
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  } | null>(null);

  const [startPlaceId, setStartPlaceId] = useState<string | null>(null);
  const [startQuery, setStartQuery] = useState("");
  const [destinationQuery, setDestinationQuery] = useState("");
  const [showStartResults, setShowStartResults] = useState(false);
  const [showDestinationResults, setShowDestinationResults] = useState(false);
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);

  const [routeCoordinates, setRouteCoordinates] = useState<Coordinate[] | null>(
    null,
  );
  const [routeSteps, setRouteSteps] = useState<RouteStep[]>([]);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const [routeMessage, setRouteMessage] = useState<string | null>(null);
  const [travelPopup, setTravelPopup] = useState<TravelPopup | null>(null);
  const [dismissedPopupPlaceIds, setDismissedPopupPlaceIds] = useState<
    string[]
  >([]);
  const lastPopupShownAtRef = useRef(0);

  const {
    locationMode,
    selectedCity,
    selectedCategories,
    activeTab,
    selectedPlaceId,
    setLocationMode,
    setCity,
    toggleCategory,
    setTab,
    setSelectedPlaceId,
  } = useVibeStore();

  const cityConfig = CITY_MAP[selectedCity];
  const defaultLatitudeDelta = Math.max(
    0.015,
    360 / Math.pow(2, cityConfig.zoomLevel),
  );
  const defaultLongitudeDelta = defaultLatitudeDelta;

  const cityPlaces = useMemo(
    () =>
      places.filter(
        (item) =>
          item.city === selectedCity &&
          selectedCategories.includes(item.category),
      ),
    [selectedCity, selectedCategories],
  );

  const selectedStartPlace = useMemo(
    () => cityPlaces.find((item) => item.id === startPlaceId) ?? null,
    [cityPlaces, startPlaceId],
  );

  const routeTargetPlace = useMemo(
    () => cityPlaces.find((item) => item.id === selectedPlaceId) ?? null,
    [cityPlaces, selectedPlaceId],
  );

  const routeOrigin = useMemo<LatLng>(() => {
    if (selectedStartPlace) {
      return {
        latitude: selectedStartPlace.lat,
        longitude: selectedStartPlace.lng,
      };
    }

    return userLocation ?? cityConfig.center;
  }, [cityConfig.center, selectedStartPlace, userLocation]);

  const routePath = useMemo(() => {
    if (!routeTargetPlace) {
      return [];
    }

    if (routeCoordinates && routeCoordinates.length > 1) {
      return routeCoordinates;
    }

    return [
      routeOrigin,
      { latitude: routeTargetPlace.lat, longitude: routeTargetPlace.lng },
    ];
  }, [routeCoordinates, routeOrigin, routeTargetPlace]);

  const startSearchPlaces = useMemo(() => {
    const query = startQuery.trim().toLowerCase();
    if (!query) {
      return [];
    }

    return cityPlaces
      .filter((item) => item.id !== selectedPlaceId)
      .filter((item) => item.name.toLowerCase().includes(query))
      .slice(0, 6);
  }, [cityPlaces, selectedPlaceId, startQuery]);

  const destinationSearchPlaces = useMemo(() => {
    const query = destinationQuery.trim().toLowerCase();
    if (!query) {
      return [];
    }

    return cityPlaces
      .filter((item) => item.id !== startPlaceId)
      .filter((item) => item.name.toLowerCase().includes(query))
      .slice(0, 6);
  }, [cityPlaces, destinationQuery, startPlaceId]);

  const alongRoutePlaces = useMemo(() => {
    if (!routeTargetPlace || !routePath.length) {
      return cityPlaces.filter((item) => item.alongRouteHint);
    }

    return cityPlaces
      .filter((item) => item.id !== routeTargetPlace.id)
      .filter((item) => {
        const candidatePoint = { latitude: item.lat, longitude: item.lng };
        const corridorDistance = pointToPathDistanceMeters(
          candidatePoint,
          routePath,
        );
        return corridorDistance <= 600 || item.alongRouteHint;
      })
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [cityPlaces, routePath, routeTargetPlace]);

  const routeContextPlaces = useMemo(() => {
    if (!routeTargetPlace) {
      return [];
    }

    const merged = [routeTargetPlace, ...alongRoutePlaces];
    const unique = new Map(merged.map((item) => [item.id, item]));
    return Array.from(unique.values());
  }, [alongRoutePlaces, routeTargetPlace]);

  const mapPlaces = useMemo(() => {
    if (focusRouteContext && routeTargetPlace) {
      return routeContextPlaces;
    }

    return cityPlaces;
  }, [cityPlaces, focusRouteContext, routeContextPlaces, routeTargetPlace]);

  const nearbyPlaces = useMemo(
    () => mapPlaces.slice().sort((a, b) => a.distanceMeters - b.distanceMeters),
    [mapPlaces],
  );

  const heatmapPoints = useMemo(
    () =>
      mapPlaces.map((item) => ({
        latitude: item.lat,
        longitude: item.lng,
        weight: item.confidenceScore ?? 0.65,
      })),
    [mapPlaces],
  );

  const markerData = useMemo(() => {
    if (
      !mapRegion ||
      focusRouteContext ||
      mapPlaces.length < 6 ||
      mapRegion.latitudeDelta < 0.06
    ) {
      return {
        clusters: [] as PlaceCluster[],
        singles: mapPlaces,
      };
    }

    const cellLatSize = Math.max(mapRegion.latitudeDelta / 10, 0.005);
    const cellLngSize = Math.max(mapRegion.longitudeDelta / 10, 0.005);
    const grouped = new Map<string, typeof mapPlaces>();

    mapPlaces.forEach((place) => {
      const latCell = Math.floor(place.lat / cellLatSize);
      const lngCell = Math.floor(place.lng / cellLngSize);
      const key = `${latCell}:${lngCell}`;
      const existing = grouped.get(key) ?? [];
      grouped.set(key, [...existing, place]);
    });

    const clusters: PlaceCluster[] = [];
    const singles: typeof mapPlaces = [];

    grouped.forEach((items, key) => {
      if (items.length < 3) {
        singles.push(...items);
        return;
      }

      const center = items.reduce(
        (acc, item) => ({
          latitude: acc.latitude + item.lat,
          longitude: acc.longitude + item.lng,
        }),
        { latitude: 0, longitude: 0 },
      );

      clusters.push({
        id: key,
        latitude: center.latitude / items.length,
        longitude: center.longitude / items.length,
        count: items.length,
        placeIds: items.map((item) => item.id),
      });
    });

    return { clusters, singles };
  }, [focusRouteContext, mapPlaces, mapRegion]);

  const routeDistanceKm = useMemo(() => {
    if (routePath.length < 2) {
      return 0;
    }

    let distance = 0;
    for (let i = 1; i < routePath.length; i += 1) {
      distance += haversineDistanceMeters(routePath[i - 1], routePath[i]);
    }

    return distance / 1000;
  }, [routePath]);

  const travelPopupCandidate = useMemo(() => {
    if (!userLocation || !mapPlaces.length) {
      return null;
    }

    return createTravelPopupCandidate(
      userLocation,
      mapPlaces,
      dismissedPopupPlaceIds,
    );
  }, [dismissedPopupPlaceIds, mapPlaces, userLocation]);

  const initialRegion = useMemo(
    () => ({
      latitude: cityConfig.center.latitude,
      longitude: cityConfig.center.longitude,
      latitudeDelta: defaultLatitudeDelta,
      longitudeDelta: defaultLongitudeDelta,
    }),
    [
      cityConfig.center.latitude,
      cityConfig.center.longitude,
      defaultLatitudeDelta,
      defaultLongitudeDelta,
    ],
  );

  useEffect(() => {
    if (locationMode !== "current") {
      setUserLocation(null);
      return;
    }

    let locationSubscription: Location.LocationSubscription | null = null;
    let timeoutId: NodeJS.Timeout | null = null;
    let isMounted = true;

    const startLocationTracking = async () => {
      try {
        // Add 10 second timeout for permission request
        const permissionPromise = Location.requestForegroundPermissionsAsync();
        const permissionTimeout = new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error("Permission request timeout")),
            10000,
          ),
        );

        const { status } = (await Promise.race([
          permissionPromise,
          permissionTimeout,
        ])) as {
          status: string;
        };

        if (!isMounted) return;

        if (status !== "granted") {
          Alert.alert(
            "Location permission needed",
            "Enable location to automatically find nearby places.",
          );
          setLocationMode("city");
          return;
        }

        // Add 10 second timeout for getCurrentPosition
        const positionPromise = Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const positionTimeout = new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error("Position request timeout")),
            10000,
          ),
        );

        const currentPosition = (await Promise.race([
          positionPromise,
          positionTimeout,
        ])) as Location.LocationObject;

        if (!isMounted) return;

        const nextLocation = {
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
        };

        setUserLocation(nextLocation);
        const nearestCity = getClosestCityKey(
          nextLocation.latitude,
          nextLocation.longitude,
          selectedCity,
        );
        if (nearestCity !== selectedCity) {
          setCity(nearestCity);
        }

        locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 50,
            timeInterval: 20000,
          },
          (position) => {
            if (!isMounted) return;

            const liveLocation = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            };

            setUserLocation(liveLocation);
          },
        );
      } catch (error) {
        if (!isMounted) return;

        console.warn("Location error:", error);
        Alert.alert(
          "Current location unavailable",
          "Using city mode. You can still switch cities manually.",
        );
        setLocationMode("city");
      }
    };

    startLocationTracking();

    return () => {
      isMounted = false;
      if (timeoutId) clearTimeout(timeoutId);
      locationSubscription?.remove();
    };
  }, [locationMode, selectedCity, setCity, setLocationMode]);

  useEffect(() => {
    if (!cityPlaces.some((item) => item.id === startPlaceId)) {
      setStartPlaceId(null);
      setStartQuery("");
    }
  }, [cityPlaces, startPlaceId]);

  useEffect(() => {
    if (!routeTargetPlace) {
      setRouteCoordinates(null);
      setRouteSteps([]);
      setIsRouteLoading(false);
      setRouteMessage(null);
      return;
    }

    let cancelled = false;
    const target = {
      latitude: routeTargetPlace.lat,
      longitude: routeTargetPlace.lng,
    };

    const loadRoute = async () => {
      setIsRouteLoading(true);
      setRouteMessage(null);

      try {
        const payload = await fetchRoute(routeOrigin, target);
        if (cancelled) {
          return;
        }

        const parsedRoute = extractRouteCoordinates(payload);
        const parsedSteps = extractRouteSteps(payload);
        setRouteSteps(parsedSteps);

        if (parsedRoute && parsedRoute.length > 1) {
          setRouteCoordinates(parsedRoute);
        } else {
          setRouteCoordinates([routeOrigin, target]);
          setRouteMessage(
            "Using straight route preview. Add full directions API geometry for road-level accuracy.",
          );
        }
      } catch {
        if (cancelled) {
          return;
        }

        setRouteCoordinates([routeOrigin, target]);
        setRouteSteps([
          {
            instruction: "Head to destination",
            distanceMeters: haversineDistanceMeters(routeOrigin, target),
            durationSeconds: 0,
          },
        ]);
        setRouteMessage("Live route API unavailable. Showing direct path.");
      } finally {
        if (!cancelled) {
          setIsRouteLoading(false);
        }
      }
    };

    loadRoute();

    return () => {
      cancelled = true;
    };
  }, [routeOrigin, routeTargetPlace]);

  useEffect(() => {
    if (!routePath.length || !mapRef.current) {
      return;
    }

    mapRef.current.fitToCoordinates(routePath, {
      edgePadding: {
        top: 120,
        right: 48,
        bottom: 260,
        left: 48,
      },
      animated: true,
    });
  }, [routePath]);

  useEffect(() => {
    if (locationMode !== "current" || !travelPopupCandidate) {
      setTravelPopup(null);
      return;
    }

    const now = Date.now();

    if (travelPopup?.placeId === travelPopupCandidate.placeId) {
      return;
    }

    if (now - lastPopupShownAtRef.current < 15000) {
      return;
    }

    setTravelPopup(travelPopupCandidate);
    lastPopupShownAtRef.current = now;
  }, [locationMode, travelPopup, travelPopupCandidate]);

  useEffect(() => {
    if (routeTargetPlace || !userLocation || !mapRef.current) {
      return;
    }

    mapRef.current.animateToRegion(
      {
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        latitudeDelta: 0.06,
        longitudeDelta: 0.06,
      },
      500,
    );
  }, [routeTargetPlace, userLocation]);

  useEffect(() => {
    if (locationMode !== "city" || routeTargetPlace || !mapRef.current) {
      return;
    }

    mapRef.current.animateToRegion(
      {
        latitude: cityConfig.center.latitude,
        longitude: cityConfig.center.longitude,
        latitudeDelta: defaultLatitudeDelta,
        longitudeDelta: defaultLongitudeDelta,
      },
      500,
    );
  }, [
    cityConfig.center.latitude,
    cityConfig.center.longitude,
    defaultLatitudeDelta,
    defaultLongitudeDelta,
    locationMode,
    routeTargetPlace,
  ]);

  const handleCurrentLocationPress = async () => {
    try {
      setIsLocating(true);

      // Add 10 second timeout for permission request
      const permissionPromise = Location.requestForegroundPermissionsAsync();
      const permissionTimeout = new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("Permission request timeout")),
          10000,
        ),
      );

      const { status } = (await Promise.race([
        permissionPromise,
        permissionTimeout,
      ])) as {
        status: string;
      };

      if (status !== "granted") {
        Alert.alert(
          "Location permission needed",
          "Enable location access to use your current location.",
        );
        return;
      }

      // Add 10 second timeout for getCurrentPosition
      const positionPromise = Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const positionTimeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Position request timeout")), 10000),
      );

      const currentPosition = (await Promise.race([
        positionPromise,
        positionTimeout,
      ])) as Location.LocationObject;

      const nextLocation = {
        latitude: currentPosition.coords.latitude,
        longitude: currentPosition.coords.longitude,
      };

      setUserLocation(nextLocation);
      setStartPlaceId(null);
      setStartQuery("");
      setLocationMode("current");

      const nearestCity = getClosestCityKey(
        nextLocation.latitude,
        nextLocation.longitude,
        selectedCity,
      );
      if (nearestCity !== selectedCity) {
        setCity(nearestCity);
      }

      if (!routeTargetPlace) {
        mapRef.current?.animateToRegion(
          {
            latitude: nextLocation.latitude,
            longitude: nextLocation.longitude,
            latitudeDelta: 0.06,
            longitudeDelta: 0.06,
          },
          500,
        );
      }
    } catch (error) {
      console.warn("Location error:", error);
      Alert.alert(
        "Current location unavailable",
        "Could not fetch your live location right now. Check location permissions.",
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleStartPick = (placeId: string) => {
    const selected = cityPlaces.find((item) => item.id === placeId);
    setStartPlaceId(placeId);
    setStartQuery(selected?.name ?? "");
    setShowStartResults(false);
  };

  const handleDestinationPick = (placeId: string) => {
    const selected = cityPlaces.find((item) => item.id === placeId);
    setSelectedPlaceId(placeId);
    setTab("along_route");
    setDestinationQuery(selected?.name ?? "");
    setShowDestinationResults(false);
  };

  const handleCardOrPinPress = (placeId: string) => {
    const selected = cityPlaces.find((item) => item.id === placeId);
    setSelectedPlaceId(placeId);
    setTab("along_route");
    setDestinationQuery(selected?.name ?? "");
  };

  const clearRoute = () => {
    setSelectedPlaceId(null);
    setDestinationQuery("");
    setRouteCoordinates(null);
    setRouteMessage(null);
    setTab("nearby");
  };

  const openTravelPopupPlace = () => {
    if (!travelPopup) {
      return;
    }

    const selected = cityPlaces.find((item) => item.id === travelPopup.placeId);
    setSelectedPlaceId(travelPopup.placeId);
    setTab("along_route");
    setDestinationQuery(selected?.name ?? travelPopup.placeName);
    setTravelPopup(null);
  };

  const dismissTravelPopup = () => {
    if (!travelPopup) {
      return;
    }

    setDismissedPopupPlaceIds((current) => [...current, travelPopup.placeId]);
    setTravelPopup(null);
  };

  return (
    <View style={styles.container}>
      {isWeb ? (
        <View style={styles.webMapFallback}>
          <Text style={styles.webFallbackTitle}>Mobile Web Preview</Text>
          <Text style={styles.webFallbackSubTitle}>
            Map interactions are simplified for browser preview.
          </Text>
          {routeTargetPlace ? (
            <Text style={styles.webFallbackRoute}>
              Route to {routeTargetPlace.name}
            </Text>
          ) : (
            <Text style={styles.webFallbackRoute}>
              Pick a destination to preview route mode.
            </Text>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.webFallbackPins}
          >
            {mapPlaces.slice(0, 10).map((place) => (
              <Pressable
                key={`web-place-${place.id}`}
                style={[
                  styles.webFallbackPin,
                  selectedPlaceId === place.id && styles.webFallbackPinActive,
                ]}
                onPress={() => handleCardOrPinPress(place.id)}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.webFallbackPinText,
                    selectedPlaceId === place.id &&
                      styles.webFallbackPinTextActive,
                  ]}
                >
                  {place.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          onRegionChangeComplete={(region) => setMapRegion(region)}
          showsCompass
          showsUserLocation={locationMode === "current" && !selectedStartPlace}
        >
          {mapmyIndiaTileTemplate ? (
            <UrlTile
              flipY={false}
              maximumZ={20}
              minimumZ={3}
              shouldReplaceMapContent
              urlTemplate={mapmyIndiaTileTemplate}
              zIndex={1}
            />
          ) : null}

          {Platform.OS === "android" && heatmapPoints.length ? (
            <Heatmap points={heatmapPoints} radius={50} opacity={0.45} />
          ) : null}

          {routePath.length > 1 ? (
            <Polyline
              coordinates={routePath}
              strokeColor="#0F172A"
              strokeWidth={4}
            />
          ) : null}

          {selectedStartPlace ? (
            <Marker
              coordinate={{
                latitude: selectedStartPlace.lat,
                longitude: selectedStartPlace.lng,
              }}
              pinColor="#0284C7"
              title="Start"
            />
          ) : null}

          {markerData.clusters.map((cluster) => (
            <Marker
              key={`cluster-${cluster.id}`}
              coordinate={{
                latitude: cluster.latitude,
                longitude: cluster.longitude,
              }}
              onPress={() => {
                const points = mapPlaces
                  .filter((item) => cluster.placeIds.includes(item.id))
                  .map((item) => ({ latitude: item.lat, longitude: item.lng }));

                if (points.length && mapRef.current) {
                  mapRef.current.fitToCoordinates(points, {
                    edgePadding: {
                      top: 120,
                      right: 48,
                      bottom: 260,
                      left: 48,
                    },
                    animated: true,
                  });
                }
              }}
            >
              <View style={styles.clusterMarker}>
                <Text style={styles.clusterMarkerText}>{cluster.count}</Text>
              </View>
            </Marker>
          ))}

          {markerData.singles.map((place) => (
            <Marker
              key={place.id}
              coordinate={{ latitude: place.lat, longitude: place.lng }}
              onPress={() => handleCardOrPinPress(place.id)}
            >
              <View
                style={
                  selectedPlaceId && selectedPlaceId !== place.id
                    ? styles.nonSelectedMarker
                    : undefined
                }
              >
                <VibePin
                  category={place.category}
                  isSelected={selectedPlaceId === place.id}
                />
              </View>
            </Marker>
          ))}
        </MapView>
      )}

      <View style={styles.topOverlay}>
        <View style={styles.headerCard}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.heading}>Vibe Map</Text>
            <Text style={styles.subHeading}>
              {routeTargetPlace
                ? "Route mode active"
                : "Tap a pin or card to preview a route"}
            </Text>
          </View>
          <View style={styles.headerActionRow}>
            <Pressable
              style={styles.iconActionButton}
              onPress={handleCurrentLocationPress}
            >
              <Text style={styles.iconActionButtonText}>
                {isLocating ? "..." : "GPS"}
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.iconActionButton,
                isPlannerOpen && styles.iconActionButtonActive,
              ]}
              onPress={() => setIsPlannerOpen((current) => !current)}
            >
              <Text
                style={[
                  styles.iconActionButtonText,
                  isPlannerOpen && styles.iconActionButtonTextActive,
                ]}
              >
                {isPlannerOpen ? "Hide" : "Plan"}
              </Text>
            </Pressable>
          </View>
        </View>

        {routeTargetPlace ? (
          <Text style={styles.routeHint}>
            {isRouteLoading
              ? "Loading route..."
              : `To ${routeTargetPlace.name} • ${routeDistanceKm.toFixed(1)} km`}
          </Text>
        ) : null}

        {routeMessage ? (
          <Text style={styles.routeMessage}>{routeMessage}</Text>
        ) : null}

        {travelPopup ? (
          <View style={styles.travelPopupCard}>
            <View>
              <Text style={styles.travelPopupBadge}>
                {travelPopup.label === "famous"
                  ? "Famous Nearby"
                  : "Undiscovered Nearby"}
              </Text>
              <Text style={styles.travelPopupTitle}>
                {travelPopup.placeName}
              </Text>
              <Text style={styles.travelPopupMessage}>
                {travelPopup.message}
              </Text>
            </View>
            <View style={styles.travelPopupActions}>
              <Pressable
                onPress={openTravelPopupPlace}
                style={styles.travelPopupViewButton}
              >
                <Text style={styles.travelPopupViewButtonText}>View</Text>
              </Pressable>
              <Pressable
                onPress={dismissTravelPopup}
                style={styles.travelPopupDismissButton}
              >
                <Text style={styles.travelPopupDismissButtonText}>Dismiss</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {locationMode === "city" || !userLocation ? (
          <View style={styles.citySwitchWrap}>
            <CitySwitcher selectedCity={selectedCity} onSelect={setCity} />
          </View>
        ) : null}

        <View style={styles.filterWrap}>
          <InterestFilterBar
            selected={selectedCategories}
            onToggle={toggleCategory}
          />
        </View>

        {isPlannerOpen ? (
          <View style={styles.plannerCard}>
            <View style={styles.actionRow}>
              <Pressable
                style={[
                  styles.routeContextButton,
                  focusRouteContext && styles.routeContextButtonActive,
                ]}
                onPress={() => setFocusRouteContext((current) => !current)}
              >
                <Text
                  style={[
                    styles.routeContextButtonText,
                    focusRouteContext && styles.routeContextButtonTextActive,
                  ]}
                >
                  Route Focus
                </Text>
              </Pressable>
              <Pressable style={styles.clearButton} onPress={clearRoute}>
                <Text style={styles.clearButtonText}>Clear Route</Text>
              </Pressable>
            </View>

            <View style={styles.searchWrapCompact}>
              <Text style={styles.inputLabel}>Start</Text>
              <TextInput
                value={startQuery}
                onChangeText={(value) => {
                  setStartQuery(value);
                  setShowStartResults(true);
                }}
                onFocus={() => {
                  setIsPlannerOpen(true);
                  setShowStartResults(true);
                }}
                placeholder={
                  selectedStartPlace
                    ? "Search starting point"
                    : "Current location or search start"
                }
                placeholderTextColor="#64748B"
                style={styles.searchInputCompact}
              />

              {showStartResults ? (
                <View style={styles.searchResults}>
                  <Pressable
                    onPress={async () => {
                      setShowStartResults(false);
                      await handleCurrentLocationPress();
                    }}
                    style={styles.searchResultItem}
                  >
                    <Text style={styles.searchResultName}>
                      Use my current location
                    </Text>
                    <Text style={styles.searchResultMeta}>
                      Live GPS position
                    </Text>
                  </Pressable>
                  {startSearchPlaces.map((place) => (
                    <Pressable
                      key={place.id}
                      onPress={() => handleStartPick(place.id)}
                      style={styles.searchResultItem}
                    >
                      <Text style={styles.searchResultName}>{place.name}</Text>
                      <Text style={styles.searchResultMeta}>
                        Set as route start
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <View style={styles.searchWrapCompact}>
              <Text style={styles.inputLabel}>Destination</Text>
              <TextInput
                value={destinationQuery}
                onChangeText={(value) => {
                  setDestinationQuery(value);
                  setShowDestinationResults(true);
                }}
                onFocus={() => {
                  setIsPlannerOpen(true);
                  setShowDestinationResults(true);
                }}
                placeholder="Search destination"
                placeholderTextColor="#64748B"
                style={styles.searchInputCompact}
              />

              {showDestinationResults && destinationSearchPlaces.length ? (
                <View style={styles.searchResults}>
                  {destinationSearchPlaces.map((place) => (
                    <Pressable
                      key={place.id}
                      onPress={() => handleDestinationPick(place.id)}
                      style={styles.searchResultItem}
                    >
                      <Text style={styles.searchResultName}>{place.name}</Text>
                      <Text style={styles.searchResultMeta}>
                        {Math.round(place.distanceMeters)}m away
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            {routeMessage ? (
              <Text style={styles.routeMessage}>{routeMessage}</Text>
            ) : null}

            {routeSteps.length ? (
              <View style={styles.stepsWrap}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.stepsRow}
                >
                  {routeSteps.map((step, index) => (
                    <View
                      key={`${step.instruction}-${index}`}
                      style={styles.stepCard}
                    >
                      <Text style={styles.stepNumber}>Step {index + 1}</Text>
                      <Text style={styles.stepInstruction} numberOfLines={2}>
                        {step.instruction}
                      </Text>
                      <Text style={styles.stepMeta}>
                        {Math.round(step.distanceMeters)}m •{" "}
                        {formatDuration(step.durationSeconds)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </View>
        ) : null}

        {!mapmyIndiaTileTemplate ? (
          <Text style={styles.warning}>
            Set EXPO_PUBLIC_MAPMYINDIA_TILE_URL_TEMPLATE to render MapmyIndia
            tiles.
          </Text>
        ) : null}
      </View>

      <VibeBottomSheet
        activeTab={activeTab}
        selectedPlaceId={selectedPlaceId}
        nearbyPlaces={nearbyPlaces}
        alongRoutePlaces={alongRoutePlaces}
        contributorsById={contributorsById}
        onChangeTab={setTab}
        onSelectPlace={handleCardOrPinPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  webMapFallback: {
    alignItems: "center",
    backgroundColor: "#DFF5FF",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingTop: 110,
  },
  webFallbackTitle: {
    color: "#0F172A",
    fontSize: 24,
    fontWeight: "800",
  },
  webFallbackSubTitle: {
    color: "#334155",
    fontSize: 13,
    marginTop: 6,
  },
  webFallbackRoute: {
    backgroundColor: "#F8FAFC",
    borderColor: "#94A3B8",
    borderRadius: 999,
    borderWidth: 1,
    color: "#0F172A",
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  webFallbackPins: {
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 6,
  },
  webFallbackPin: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 180,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  webFallbackPinActive: {
    backgroundColor: "#0F172A",
    borderColor: "#0F172A",
  },
  webFallbackPinText: {
    color: "#0F172A",
    fontWeight: "700",
  },
  webFallbackPinTextActive: {
    color: "#FFFFFF",
  },
  topOverlay: {
    gap: 8,
    left: 0,
    paddingTop: 48,
    position: "absolute",
    right: 0,
  },
  headerCard: {
    alignItems: "center",
    backgroundColor: "rgba(248,250,252,0.95)",
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  headerActionRow: {
    flexDirection: "row",
    gap: 8,
  },
  iconActionButton: {
    alignItems: "center",
    backgroundColor: "#E2E8F0",
    borderRadius: 999,
    justifyContent: "center",
    minWidth: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  iconActionButtonActive: {
    backgroundColor: "#0F172A",
  },
  iconActionButtonText: {
    color: "#0F172A",
    fontSize: 12,
    fontWeight: "800",
  },
  iconActionButtonTextActive: {
    color: "#FFFFFF",
  },
  heading: {
    color: "#0F172A",
    fontSize: 24,
    fontWeight: "800",
  },
  subHeading: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  citySwitchWrap: {
    marginTop: 2,
  },
  filterWrap: {
    backgroundColor: "rgba(248,250,252,0.92)",
    borderRadius: 14,
    marginHorizontal: 12,
    paddingVertical: 6,
  },
  plannerCard: {
    backgroundColor: "rgba(248,250,252,0.97)",
    borderRadius: 16,
    marginHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
  },
  currentLocationButton: {
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderRadius: 999,
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  currentLocationButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  clearButton: {
    alignItems: "center",
    backgroundColor: "#E2E8F0",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  clearButtonText: {
    color: "#0F172A",
    fontWeight: "700",
  },
  routeContextButton: {
    alignItems: "center",
    backgroundColor: "#E2E8F0",
    borderRadius: 999,
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  routeContextButtonActive: {
    backgroundColor: "#0E7490",
  },
  routeContextButtonText: {
    color: "#0F172A",
    fontWeight: "700",
  },
  routeContextButtonTextActive: {
    color: "#FFFFFF",
  },
  searchWrapCompact: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  inputLabel: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
    textTransform: "uppercase",
  },
  searchInputCompact: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
    borderRadius: 12,
    borderWidth: 1,
    color: "#0F172A",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchResults: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    maxHeight: 190,
    overflow: "hidden",
  },
  searchResultItem: {
    borderBottomColor: "#E2E8F0",
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchResultName: {
    color: "#0F172A",
    fontWeight: "700",
  },
  searchResultMeta: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 2,
  },
  routeHint: {
    backgroundColor: "#0F172A",
    borderRadius: 999,
    color: "#FFFFFF",
    fontSize: 12,
    alignSelf: "flex-start",
    marginHorizontal: 12,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  routeMessage: {
    color: "#9A3412",
    fontSize: 12,
    marginHorizontal: 12,
  },
  travelPopupCard: {
    backgroundColor: "#ECFEFF",
    borderColor: "#67E8F9",
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 12,
    padding: 10,
  },
  travelPopupBadge: {
    color: "#0E7490",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  travelPopupTitle: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "800",
    marginTop: 3,
  },
  travelPopupMessage: {
    color: "#155E75",
    marginTop: 3,
  },
  travelPopupActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  travelPopupViewButton: {
    alignItems: "center",
    backgroundColor: "#0E7490",
    borderRadius: 999,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  travelPopupViewButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  travelPopupDismissButton: {
    alignItems: "center",
    backgroundColor: "#E2E8F0",
    borderRadius: 999,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  travelPopupDismissButtonText: {
    color: "#0F172A",
    fontWeight: "700",
  },
  stepsWrap: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  stepsRow: {
    gap: 8,
    paddingBottom: 2,
  },
  stepCard: {
    backgroundColor: "#FFFFFF",
    borderColor: "#CBD5E1",
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    width: 168,
  },
  stepNumber: {
    color: "#0E7490",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  stepInstruction: {
    color: "#0F172A",
    fontWeight: "700",
    marginTop: 4,
  },
  stepMeta: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 5,
  },
  warning: {
    backgroundColor: "#FFF7ED",
    borderColor: "#FDBA74",
    borderWidth: 1,
    color: "#9A3412",
    marginHorizontal: 12,
    marginTop: 2,
    padding: 8,
  },
  nonSelectedMarker: {
    opacity: 0.55,
  },
  clusterMarker: {
    alignItems: "center",
    backgroundColor: "#0F172A",
    borderColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 2,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  clusterMarkerText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
});
