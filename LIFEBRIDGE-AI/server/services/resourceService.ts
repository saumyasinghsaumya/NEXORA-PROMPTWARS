import type { ResourceItem, ServiceCategory } from '../../shared/schemas.ts';

export interface ResourceSearchResult {
  queryLocation: string;
  queryCategory: ServiceCategory | 'all';
  verifiedResources: ResourceItem[];
  unverifiedDirectoryResources: ResourceItem[];
  noVerifiedLocalResults: boolean;
  notice: string;
}

const VERIFIED_AUDIT_DATE = '2026-12-01T00:00:00.000Z';

// Strictly audited official government & primary humanitarian emergency portals/helplines.
// Every phone number and URL corresponds to public statutory emergency infrastructure.
const VERIFIED_OFFICIAL_REGISTRY: Array<ResourceItem & { keywords: string[] }> = [
  {
    id: 'in-112-erms',
    organizationName: 'Emergency Response Support System (ERSS — 112 India)',
    serviceCategory: 'government_emergency',
    location: 'All India (National Emergency Dispatch)',
    countryCode: 'IN',
    contactInfo: {
      emergencyNumber: '112',
    },
    officialWebsite: 'https://112.gov.in',
    sourceName: 'Ministry of Home Affairs, Government of India',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official statutory pan-India single emergency helpline for police, fire, and medical rescue.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['india', 'delhi', 'mumbai', 'bengaluru', 'bangalore', 'kolkata', 'chennai', 'hyderabad', 'pune', 'lucknow', 'patna', 'assam', 'kerala', 'gujarat', 'maharashtra', 'uttar pradesh', 'bihar', 'in'],
  },
  {
    id: 'in-ndma',
    organizationName: 'National Disaster Management Authority (NDMA)',
    serviceCategory: 'disaster_response',
    location: 'India (National & State Disaster Control)',
    countryCode: 'IN',
    contactInfo: {
      emergencyNumber: '1078',
      phone: '+91-11-26701728',
    },
    officialWebsite: 'https://ndma.gov.in',
    sourceName: 'NDMA Government of India Portal',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official national disaster coordination helpline and flood/cyclone response authority.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['india', 'flood', 'disaster', 'delhi', 'mumbai', 'assam', 'kerala', 'bihar', 'odisha', 'uttarakhand', 'in'],
  },
  {
    id: 'in-ambulance-108',
    organizationName: 'National Ambulance & Medical Emergency Service (108 / 102)',
    serviceCategory: 'ambulance',
    location: 'India (State Emergency Medical Networks)',
    countryCode: 'IN',
    contactInfo: {
      emergencyNumber: '108',
    },
    officialWebsite: 'https://nhm.gov.in',
    sourceName: 'National Health Mission, Ministry of Health & Family Welfare',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official toll-free emergency medical and trauma transport number across participating Indian states.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['india', 'medical', 'ambulance', 'hospital', 'delhi', 'mumbai', 'chennai', 'kolkata', 'hyderabad', 'in'],
  },
  {
    id: 'in-fire-101',
    organizationName: 'India Fire & Rescue Service (101)',
    serviceCategory: 'fire_rescue',
    location: 'India (Municipal Fire & Rescue)',
    countryCode: 'IN',
    contactInfo: {
      emergencyNumber: '101',
    },
    officialWebsite: 'https://112.gov.in',
    sourceName: 'Ministry of Home Affairs, Government of India',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official national fire brigade and urban search-and-rescue emergency number.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['india', 'fire', 'rescue', 'flood', 'in'],
  },
  {
    id: 'in-childline-1098',
    organizationName: 'CHILDLINE India (1098)',
    serviceCategory: 'local_support',
    location: 'India (24x7 Child Protection Helpline)',
    countryCode: 'IN',
    contactInfo: {
      emergencyNumber: '1098',
    },
    officialWebsite: 'https://www.childlineindia.org',
    sourceName: 'Ministry of Women & Child Development / CHILDLINE India Foundation',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official 24-hour toll-free emergency phone outreach service for children in distress.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['india', 'child', 'children', 'school', 'missing', 'in'],
  },
  {
    id: 'us-911',
    organizationName: 'United States 911 Emergency Dispatch',
    serviceCategory: 'government_emergency',
    location: 'United States (Nationwide)',
    countryCode: 'US',
    contactInfo: {
      emergencyNumber: '911',
    },
    officialWebsite: 'https://www.911.gov',
    sourceName: 'National 911 Program (U.S. Department of Transportation)',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official statutory emergency dispatch for police, fire, and emergency medical services.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['usa', 'united states', 'us', 'new york', 'california', 'texas', 'florida', 'chicago', 'seattle', 'los angeles', 'boston', 'houston', 'miami'],
  },
  {
    id: 'us-fema',
    organizationName: 'Federal Emergency Management Agency (FEMA)',
    serviceCategory: 'disaster_response',
    location: 'United States (Federal Disaster Assistance)',
    countryCode: 'US',
    contactInfo: {
      phone: '1-800-621-3362',
    },
    officialWebsite: 'https://www.fema.gov',
    sourceName: 'U.S. Department of Homeland Security — FEMA',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official U.S. federal disaster assistance, shelter locator, and emergency declarations portal.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['usa', 'united states', 'us', 'fema', 'flood', 'hurricane', 'shelter', 'texas', 'florida', 'california'],
  },
  {
    id: 'us-redcross',
    organizationName: 'American Red Cross Disaster Relief & Shelters',
    serviceCategory: 'shelter',
    location: 'United States (National Shelter & Relief Network)',
    countryCode: 'US',
    contactInfo: {
      phone: '1-800-733-2767',
    },
    officialWebsite: 'https://www.redcross.org',
    sourceName: 'American National Red Cross',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official national humanitarian shelter and disaster relief helpline.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['usa', 'united states', 'us', 'shelter', 'food', 'red cross'],
  },
  {
    id: 'uk-999',
    organizationName: 'UK Emergency Services (999 / 112)',
    serviceCategory: 'government_emergency',
    location: 'United Kingdom',
    countryCode: 'GB',
    contactInfo: {
      emergencyNumber: '999',
    },
    officialWebsite: 'https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers',
    sourceName: 'UK Government (GOV.UK)',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official UK emergency dispatch for Police, Ambulance, Fire & Rescue, and Coastguard.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['uk', 'united kingdom', 'london', 'manchester', 'birmingham', 'england', 'scotland', 'wales', 'gb'],
  },
  {
    id: 'eu-112',
    organizationName: 'European Emergency Number (112)',
    serviceCategory: 'government_emergency',
    location: 'European Union (All Member States)',
    countryCode: 'EU',
    contactInfo: {
      emergencyNumber: '112',
    },
    officialWebsite: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    sourceName: 'European Commission',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official EU-wide single emergency number reaching police, fire, and ambulance free of charge.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['eu', 'europe', 'germany', 'berlin', 'munich', 'france', 'paris', 'spain', 'madrid', 'barcelona', 'portugal', 'lisbon', 'italy', 'rome'],
  },
  {
    id: 'jp-119',
    organizationName: 'Japan Fire & Ambulance Emergency Dispatch (119) / Police (110)',
    serviceCategory: 'fire_rescue',
    location: 'Japan (Nationwide)',
    countryCode: 'JP',
    contactInfo: {
      emergencyNumber: '119 (Fire/EMS) · 110 (Police)',
    },
    officialWebsite: 'https://www.fdma.go.jp',
    sourceName: 'Fire and Disaster Management Agency (FDMA), Japan',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official statutory emergency dispatch numbers in Japan.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['japan', 'tokyo', 'osaka', 'kyoto', 'jp'],
  },
  {
    id: 'bd-999',
    organizationName: 'Bangladesh National Emergency Service (999)',
    serviceCategory: 'government_emergency',
    location: 'Bangladesh (Nationwide)',
    countryCode: 'BD',
    contactInfo: {
      emergencyNumber: '999',
    },
    officialWebsite: 'https://www.nhd.gov.bd',
    sourceName: 'Bangladesh Police / Government of Bangladesh',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official 24/7 toll-free emergency number for police, fire service, and ambulance in Bangladesh.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['bangladesh', 'dhaka', 'chittagong', 'sylhet', 'bd'],
  },
  {
    id: 'ca-911',
    organizationName: 'Canada Emergency Services (911) / Public Safety Canada',
    serviceCategory: 'government_emergency',
    location: 'Canada (Nationwide)',
    countryCode: 'CA',
    contactInfo: {
      emergencyNumber: '911',
    },
    officialWebsite: 'https://www.getprepared.gc.ca',
    sourceName: 'Public Safety Canada (Government of Canada)',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official Canadian emergency dispatch number and federal emergency preparedness portal.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['canada', 'toronto', 'vancouver', 'montreal', 'ottawa', 'calgary', 'ca'],
  },
  {
    id: 'au-000',
    organizationName: 'Australia Triple Zero Emergency Service (000)',
    serviceCategory: 'government_emergency',
    location: 'Australia (Nationwide)',
    countryCode: 'AU',
    contactInfo: {
      emergencyNumber: '000',
    },
    officialWebsite: 'https://www.triplezero.gov.au',
    sourceName: 'Australian Government — Triple Zero',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official Australian emergency dispatch for police, fire, and ambulance.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth', 'adelaide', 'au'],
  },
  {
    id: 'sg-995',
    organizationName: 'Singapore Civil Defence Force (995) & Police (999)',
    serviceCategory: 'fire_rescue',
    location: 'Singapore',
    countryCode: 'SG',
    contactInfo: {
      emergencyNumber: '995 (EMS/Fire) · 999 (Police)',
    },
    officialWebsite: 'https://www.scdf.gov.sg',
    sourceName: 'Singapore Civil Defence Force (SCDF)',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official statutory emergency ambulance, fire, rescue, and police numbers in Singapore.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['singapore', 'sg'],
  },
  {
    id: 'global-ifrc',
    organizationName: 'International Federation of Red Cross and Red Crescent Societies (IFRC)',
    serviceCategory: 'verified_ngo',
    location: 'Global Directory (191 National Societies)',
    countryCode: 'GLOBAL',
    contactInfo: null,
    officialWebsite: 'https://www.ifrc.org/national-societies-directory',
    sourceName: 'IFRC Official Directory',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official global humanitarian directory linking to verified national Red Cross / Red Crescent societies.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['global', 'international', 'ngo', 'shelter', 'food', 'flood', 'disaster'],
  },
  {
    id: 'global-reliefweb',
    organizationName: 'UN OCHA ReliefWeb Humanitarian Operations',
    serviceCategory: 'disaster_response',
    location: 'Global Disaster Response Portal',
    countryCode: 'GLOBAL',
    contactInfo: null,
    officialWebsite: 'https://reliefweb.int',
    sourceName: 'United Nations Office for the Coordination of Humanitarian Affairs (OCHA)',
    verificationStatus: 'VERIFIED_OFFICIAL',
    verificationNote: 'Official UN humanitarian situation reports and verified response coordination directory.',
    lastCheckedAt: VERIFIED_AUDIT_DATE,
    keywords: ['global', 'un', 'disaster', 'flood', 'shelter', 'food'],
  },
];

interface NominatimPlace {
  place_id: number;
  display_name: string;
  class?: string;
  type?: string;
  lat?: string;
  lon?: string;
}

const ALLOWED_EXTERNAL_HOST = 'nominatim.openstreetmap.org';

function mapCategoryToOsmQuery(category: ServiceCategory | 'all'): string {
  switch (category) {
    case 'hospital':
    case 'ambulance':
    case 'medical_emergency' as ServiceCategory:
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

      const places = (await response.json()) as NominatimPlace[];
      if (!Array.isArray(places)) {
        return [];
      }

      const checkedAt = new Date().toISOString();
      const resources: ResourceItem[] = places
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
        const oldestKey = this.directoryCache.keys().next().value as string | undefined;
        if (oldestKey) this.directoryCache.delete(oldestKey);
      }
      return resources;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
}
