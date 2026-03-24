export const CATEGORIES = [
  'food',
  'art',
  'sacred',
  'music',
  'evening_spots',
  'local_life',
  'photography',
  'shopping',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type CityKey = 'shivamogga' | 'patna';

export type SheetTab = 'nearby' | 'along_route';

export type VoteType = 'upvote' | 'flag';

export type ModerationStatus = 'draft' | 'approved' | 'rejected' | 'needs_review';

export type Contributor = {
  id: string;
  name: string;
  role: string;
  avatarUrl: string;
};

export type Place = {
  id: string;
  city: CityKey;
  name: string;
  lat: number;
  lng: number;
  category: Category;
  description: string;
  quote: string;
  tips: string[];
  contributorId: string;
  source: string;
  createdAt: string;
  distanceMeters: number;
  alongRouteHint: boolean;
  sourcePlatform?: string;
  sourceUrl?: string;
  capturedAt?: string;
  attributionText?: string;
  confidenceScore?: number;
  moderationStatus?: ModerationStatus;
};

export type UserInterests = {
  userId: string;
  categories: Category[];
};

export type PlaceVote = {
  userId: string;
  placeId: string;
  type: VoteType;
};

export type CityConfig = {
  key: CityKey;
  label: string;
  center: {
    latitude: number;
    longitude: number;
  };
  zoomLevel: number;
};