import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ServiceCategory } from '../../shared/schemas';
import { ResourceCard } from '../components/ResourceCard';
import {
  ApiClientError,
  searchEmergencyResources,
  type ResourceSearchResponse,
} from '../lib/api';

const CATEGORY_OPTIONS: Array<ServiceCategory | 'all'> = [
  'all',
  'government_emergency',
  'ambulance',
  'fire_rescue',
  'police',
  'hospital',
  'disaster_response',
  'verified_ngo',
  'shelter',
  'food_distribution',
  'local_support',
];

export default function ResourcesPage() {
  const { t, i18n } = useTranslation(['resources', 'analyze']);
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<ServiceCategory | 'all'>('all');
  const [includeUnverified, setIncludeUnverified] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [data, setData] = useState<ResourceSearchResponse | null>(null);

  const numberFmt = new Intl.NumberFormat(i18n.language);

  const runSearch = async (loc = location, cat = category, inc = includeUnverified) => {
    setLoading(true);
    setErrorCode(null);
    try {
      const result = await searchEmergencyResources({
        location: loc,
        category: cat,
        includeUnverifiedDirectory: inc,
      });
      setData(result);
    } catch (err) {
      setErrorCode(
        err instanceof ApiClientError && err.code
          ? `analyze:apiErrors.${err.code}`
          : 'resources:searchFailed',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch('', 'all', true);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  const resolvedError = errorCode
    ? t(errorCode, { defaultValue: t('resources:searchFailed') })
    : null;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#CBB8A0] pb-6 space-y-2 max-w-3xl">
        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
          {t('resources:kicker')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
          {t('resources:title')}
        </h1>
        <p className="text-sm leading-relaxed text-[#4F3D35]">{t('resources:subtitle')}</p>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={handleSubmit}
        className="border border-[#CBB8A0] bg-[#F3ECE2] rounded-[2px] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <label
              htmlFor="resource-location-input"
              className="block text-xs font-semibold uppercase tracking-wider text-[#241B17]"
            >
              {t('resources:fields.location')}
            </label>
            <input
              id="resource-location-input"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t('resources:locationPlaceholder')}
              className="mt-1.5 w-full h-10 px-3.5 text-sm bg-[#FAF6F0] text-[#241B17] border border-[#CBB8A0] rounded-[2px] focus:border-[#4F3D35]"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="resource-category-select"
              className="block text-xs font-semibold uppercase tracking-wider text-[#241B17]"
            >
              {t('resources:categoryLabel')}
            </label>
            <select
              id="resource-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as ServiceCategory | 'all')}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-[#FAF6F0] text-[#241B17] border border-[#CBB8A0] rounded-[2px] focus:border-[#4F3D35]"
            >
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`resources:categories.${cat}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] transition-colors disabled:opacity-60"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{t('resources:searchBtn')}</span>
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#4F3D35] cursor-pointer">
          <input
            type="checkbox"
            checked={includeUnverified}
            onChange={(e) => setIncludeUnverified(e.target.checked)}
            className="w-4 h-4 accent-[#4F3D35]"
          />
          <span>{t('resources:includeUnverifiedLabel')}</span>
        </label>
      </form>

      {loading && (
        <div role="status" className="text-sm text-[#4F3D35] py-4">
          {t('resources:searching')}
        </div>
      )}

      {resolvedError && (
        <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] p-4 text-xs text-[#7F1D1D] rounded-[2px]">
          {resolvedError}
        </div>
      )}

      {data && !loading && (
        <div className="space-y-10">
          {data.noVerifiedLocalResults && (
            <div
              role="status"
              className="border border-[#9D8108] bg-[#F6D579] p-4 rounded-[2px] space-y-1"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-[#241B17]">
                {t('resources:noVerifiedTitle')}
              </div>
              <p className="text-xs leading-relaxed text-[#241B17]">
                {t('resources:noVerifiedNotice')}
              </p>
            </div>
          )}

          {/* Verified Official Section */}
          <section aria-labelledby="verified-resources-heading" className="space-y-4">
            <h2 id="verified-resources-heading" className="text-lg font-semibold text-[#241B17]">
              {t('resources:verifiedHeading')} ({numberFmt.format(data.verifiedResources.length)})
            </h2>

            {data.verifiedResources.length === 0 ? (
              <div className="border border-[#CBB8A0] bg-[#F3ECE2] p-6 text-sm text-[#4F3D35] rounded-[2px]">
                {t('resources:noResults')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.verifiedResources.map((item) => (
                  <ResourceCard key={item.id} resource={item} />
                ))}
              </div>
            )}
          </section>

          {/* Unverified Directory Section */}
          {data.unverifiedDirectoryResources.length > 0 && (
            <section aria-labelledby="unverified-resources-heading" className="space-y-4">
              <h2 id="unverified-resources-heading" className="text-lg font-semibold text-[#4F3D35]">
                {t('resources:unverifiedHeading')} (
                {numberFmt.format(data.unverifiedDirectoryResources.length)})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.unverifiedDirectoryResources.map((item) => (
                  <ResourceCard key={item.id} resource={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
