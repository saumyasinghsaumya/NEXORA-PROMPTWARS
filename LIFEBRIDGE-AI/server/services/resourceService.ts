import { z } from 'zod';
import type { ResourceItem, ServiceCategory } from '../../shared/schemas.ts';
import { VERIFIED_OFFICIAL_REGISTRY } from '../data/verifiedResources.ts';

export interface ResourceSearchResult {
  queryLocation: string;
  queryCategory: ServiceCategory | 'all';
  verifiedResources: ResourceItem[];
  unverifiedDirectoryResources: ResourceItem[];
  noVerifiedLocalResults: boolean;
  notice: string;
}

const NominatimPlaceSchema = z.object({
  place_id: z.number(),
  display_name: z.string(),
  type: z.string().optional(),
});

const ALLOWED_EXTERNAL_HOST = 'nominatim.openstreetmap.org';

function mapCategoryToOsmQuery(category: ServiceCategory | 'all'): string {
  switch (category) {
    case 'hospital':
    case 'ambulance':
      return 'hospital';
    case 'police':
      return 'police';
    case 'fire_rescue':
      return 'fire station';
    case 'shelter':
      return 'emergency shelter';
    case 'food_distribution':
      return 'food bank';
    default:
      return 'hospital';
  }
}

export class ResourceDiscoveryService {
  private readonly fetchImpl: typeof fetch;
  private readonly enableLiveDirectoryLookup: boolean;
  private readonly directoryCache = new Map<string, { expiresAt: number; resources: ResourceItem[] }>();
  private readonly directoryCacheTtlMs = 5 * 60 * 1000;

  constructor(options?: { fetchImpl?: typeof fetch; enableLiveDirectoryLookup?: boolean }) {
    this.fetchImpl = options?.fetchImpl ?? fetch;
    this.enableLiveDirectoryLookup = options?.enableLiveDirectoryLookup ?? true;
  }

  async searchResources(params: {
    location: string;
    category: ServiceCategory | 'all';
    includeUnverifiedDirectory: boolean;
  }): Promise<ResourceSearchResult> {
    const locationClean = params.location.trim();
    const locationLower = locationClean.toLowerCase();

    const matchedVerified = VERIFIED_OFFICIAL_REGISTRY.filter((item) => {
      const categoryMatch =
        params.category === 'all' || item.serviceCategory === params.category;

      if (!locationLower) {
        return categoryMatch;
      }

      const keywordMatch = item.keywords.some((kw) => locationLower.includes(kw));
      const locationTextMatch = item.location.toLowerCase().includes(locationLower);
      const isGlobalFallback = item.countryCode === 'GLOBAL';

      return categoryMatch && (keywordMatch || locationTextMatch || isGlobalFallback);
    }).map(({ keywords: _kw, ...rest }) => rest);

    // Check if there is a region-specific verified match (non-GLOBAL)
    const hasRegionSpecificVerified = matchedVerified.some((r) => r.countryCode !== 'GLOBAL');

    let unverifiedDirectoryResources: ResourceItem[] = [];

    if (
      this.enableLiveDirectoryLookup &&
      params.includeUnverifiedDirectory &&
      locationClean.length >= 2
    ) {
      unverifiedDirectoryResources = await this.lookupOpenStreetMapDirectory(
        locationClean,
        params.category,
      );
    }

    const noVerifiedLocalResults = Boolean(locationClean) && !hasRegionSpecificVerified;

    const notice = noVerifiedLocalResults
      ? 'No region-specific verified local government dispatch record matched this exact location in our audited registry. National or global official directories are listed when available; any external community map listings below are marked UNVERIFIED and must be confirmed directly before relying on them.'
      : 'Verified entries originate exclusively from audited statutory government and primary humanitarian portals. Any external directory entries are explicitly labeled UNVERIFIED.';

    return {
      queryLocation: locationClean,
      queryCategory: params.category,
      verifiedResources: matchedVerified,
      unverifiedDirectoryResources,
      noVerifiedLocalResults,
      notice,
    };
  }

  private async lookupOpenStreetMapDirectory(
    location: string,
    category: ServiceCategory | 'all',
  ): Promise<ResourceItem[]> {
    const cacheKey = `${location.trim().toLocaleLowerCase()}|${category}`;
    const cached = this.directoryCache.get(cacheKey);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      return cached.resources;
    }
    if (cached) {
      this.directoryCache.delete(cacheKey);
    }

    const queryTerm = mapCategoryToOsmQuery(category);
    const searchUrl = new URL(`https://${ALLOWED_EXTERNAL_HOST}/search`);
    searchUrl.searchParams.set('q', `${queryTerm} near ${location}`);
    searchUrl.searchParams.set('format', 'jsonv2');
    searchUrl.searchParams.set('limit', '4');

    // Enforce SSRF host allowlist strictly
    if (searchUrl.protocol !== 'https:' || searchUrl.hostname !== ALLOWED_EXTERNAL_HOST) {
      return [];
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    try {
      const response = await this.fetchImpl(searchUrl.toString(), {
        headers: {
          'User-Agent': 'LIFEBRIDGE AI-Emergency-Intelligence/1.0',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        return [];
      }

      const parsedPlaces = NominatimPlaceSchema.array().safeParse(await response.json());
      if (!parsedPlaces.success) {
        return [];
      }

      const checkedAt = new Date().toISOString();
      const resources: ResourceItem[] = parsedPlaces.data
        .filter((p) => typeof p.display_name === 'string' && p.display_name.trim().length > 0)
        .slice(0, 4)
        .map((place) => {
          const parts = place.display_name.split(',');
          const orgName = parts[0]?.trim() || 'Listed Facility';
          const resolvedCategory: ServiceCategory =
            category !== 'all'
              ? category
              : place.type === 'police'
                ? 'police'
                : place.type === 'fire_station'
                  ? 'fire_rescue'
                  : 'hospital';

          return {
            id: `osm-${place.place_id}`,
            organizationName: orgName,
            serviceCategory: resolvedCategory,
            location: place.display_name,
            countryCode: '',
            contactInfo: {
              address: place.display_name,
            },
            officialWebsite: `https://www.openstreetmap.org/search?query=${encodeURIComponent(orgName)}`,
            sourceName: 'OpenStreetMap Nominatim Community Directory',
            verificationStatus: 'UNVERIFIED',
            verificationNote:
              'Unverified community map entry. Live operational status and phone number have not been verified against an official government registry.',
            lastCheckedAt: checkedAt,
          };
        });

      this.directoryCache.set(cacheKey, {
        expiresAt: Date.now() + this.directoryCacheTtlMs,
        resources,
      });
      if (this.directoryCache.size > 100) {
        const oldestKey = this.directoryCache.keys().next().value;
        if (typeof oldestKey === 'string') this.directoryCache.delete(oldestKey);
      }
      return resources;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
}
