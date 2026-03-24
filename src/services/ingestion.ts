import type { Place } from '@/src/types/models';

export type RawSourceItem = {
  sourcePlatform: 'reddit' | 'facebook' | 'instagram' | 'google' | 'other';
  sourceUrl: string;
  rawText: string;
  capturedAt: string;
  engagementCount?: number;
  placeHint?: string;
};

export type ExtractedInsight = {
  title: string;
  quote: string;
  placeHint?: string;
  categoryHint: Place['category'];
  confidenceScore: number;
  popularityScore: number;
  discoveryLabel: 'famous' | 'undiscovered';
};

export type ModerationQueueItem = {
  id: string;
  source: RawSourceItem;
  extracted: ExtractedInsight;
  moderationStatus: 'needs_review' | 'approved' | 'rejected';
};

const categoryKeywordMap: Record<Place['category'], string[]> = {
  food: ['food', 'dish', 'street food', 'snack', 'restaurant', 'chai', 'litti', 'kachori'],
  art: ['art', 'mural', 'painting', 'gallery', 'installation'],
  sacred: ['temple', 'ghat', 'prayer', 'shrine', 'sacred', 'devotional'],
  music: ['music', 'concert', 'folk', 'drum', 'performance', 'jam'],
  evening_spots: ['night', 'evening', 'sunset', 'hangout', 'arcade'],
  local_life: ['local', 'market', 'community', 'daily life', 'bazaar'],
  photography: ['photo', 'photography', 'camera', 'portrait', 'golden hour'],
  shopping: ['shopping', 'store', 'stall', 'souvenir', 'handloom'],
};

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function createFingerprint(value: string) {
  // Fast non-cryptographic fingerprint used for dedupe and source redaction keys.
  let hash = 2166136261;

  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }

  return (hash >>> 0).toString(16);
}

function redactPersonalSignals(text: string) {
  return normalizeWhitespace(text)
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\+?\d[\d\s\-()]{7,}\d/g, '[phone]')
    .replace(/(^|\s)@[a-z0-9_.-]+/gi, '$1[user]')
    .replace(/(^|\s)u\/[a-z0-9_-]+/gi, '$1[user]')
    .replace(/(^|\s)#[a-z0-9_]+/gi, '$1[tag]');
}

function anonymizeSourceUrl(url: string, platform: RawSourceItem['sourcePlatform']) {
  const normalized = url.trim().toLowerCase();
  const token = createFingerprint(normalized);
  return `${platform}://post/${token}`;
}

function getCategoryHintFromText(text: string): Place['category'] {
  const normalized = text.toLowerCase();

  for (const [category, keywords] of Object.entries(categoryKeywordMap) as [Place['category'], string[]][]) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      return category;
    }
  }

  return 'local_life';
}

function getPlatformScore(platform: RawSourceItem['sourcePlatform']) {
  switch (platform) {
    case 'instagram':
      return 0.16;
    case 'facebook':
      return 0.14;
    case 'reddit':
      return 0.12;
    case 'google':
      return 0.1;
    default:
      return 0.06;
  }
}

function getPopularityScore(item: RawSourceItem) {
  const base = getPlatformScore(item.sourcePlatform);
  const engagement = Math.min(0.36, Math.log10((item.engagementCount ?? 0) + 1) / 10);
  const textDensity = Math.min(0.2, normalizeWhitespace(item.rawText).length / 500);
  return Math.min(1, base + engagement + textDensity + 0.2);
}

function classifyDiscovery(popularityScore: number): 'famous' | 'undiscovered' {
  return popularityScore >= 0.62 ? 'famous' : 'undiscovered';
}

function buildTitle(rawText: string, placeHint?: string) {
  if (placeHint && placeHint.trim()) {
    return `${placeHint.trim()} signal`;
  }

  const concise = normalizeWhitespace(rawText).slice(0, 48);
  return concise.length < rawText.length ? `${concise}...` : concise;
}

export function normalizeSourceItems(items: RawSourceItem[]): RawSourceItem[] {
  const dedupe = new Set<string>();
  const normalized: RawSourceItem[] = [];

  items.forEach((item) => {
    const cleanedText = redactPersonalSignals(item.rawText);
    const cleanedUrl = item.sourceUrl.trim();

    if (!cleanedText || !cleanedUrl) {
      return;
    }

    if (cleanedText.length < 20) {
      return;
    }

    const sourceToken = anonymizeSourceUrl(cleanedUrl, item.sourcePlatform);
    const dedupeKey = `${item.sourcePlatform}:${sourceToken}:${cleanedText.slice(0, 48).toLowerCase()}`;
    if (dedupe.has(dedupeKey)) {
      return;
    }

    dedupe.add(dedupeKey);
    normalized.push({
      ...item,
      sourceUrl: sourceToken,
      rawText: cleanedText,
      capturedAt: item.capturedAt || new Date().toISOString(),
    });
  });

  return normalized;
}

export function toExtractedInsight(item: RawSourceItem): ExtractedInsight {
  const popularityScore = getPopularityScore(item);
  const categoryHint = getCategoryHintFromText(item.rawText);
  const discoveryLabel = classifyDiscovery(popularityScore);
  const confidenceScore = Math.min(1, popularityScore + (item.placeHint ? 0.08 : 0));

  return {
    title: buildTitle(item.rawText, item.placeHint),
    quote: item.rawText,
    placeHint: item.placeHint,
    categoryHint,
    confidenceScore,
    popularityScore,
    discoveryLabel,
  };
}

export async function fetchSourceItemsStub(): Promise<RawSourceItem[]> {
  // Intentionally left as a stub for connector-based ingestion.
  // Persist only de-identified public knowledge signals, not profile identity.
  return [];
}

export async function extractInsightsStub(items: RawSourceItem[]): Promise<ExtractedInsight[]> {
  const normalized = normalizeSourceItems(items);
  return normalized.map(toExtractedInsight);
}

export async function enqueueForModerationStub(
  insights: ExtractedInsight[]
): Promise<ModerationQueueItem[]> {
  return insights.map((extracted, index) => ({
    id: `moderation-${index + 1}`,
    source: {
      sourcePlatform: extracted.discoveryLabel === 'famous' ? 'instagram' : 'reddit',
      sourceUrl: 'about:blank',
      rawText: extracted.quote,
      capturedAt: new Date().toISOString(),
      placeHint: extracted.placeHint,
    },
    extracted,
    moderationStatus: 'needs_review',
  }));
}
