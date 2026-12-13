import { ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ResourceItem } from '../../shared/schemas';
import { isSafeExternalUrl } from '../lib/urlSafety';

export function ResourceCard({ resource }: { resource: ResourceItem }) {
  const { t, i18n } = useTranslation('resources');
  const isVerified = resource.verificationStatus === 'VERIFIED_OFFICIAL';
  const formattedLastChecked = resource.lastCheckedAt
    ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
        new Date(resource.lastCheckedAt),
      )
    : t('fields.unavailable');

  return (
    <article className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#4F3D35]">
            {t(`categories.${resource.serviceCategory}`)}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold tracking-wide border rounded-[2px] ${
              isVerified
                ? 'border-[#4F3D35] bg-[#4F3D35] text-[#F6D579]'
                : 'border-[#9D8108] bg-[#F6D579] text-[#241B17]'
            }`}
          >
            {isVerified ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{t(`verificationBadge.${resource.verificationStatus}`)}</span>
          </span>
        </div>

        <h4 className="text-base font-semibold text-[#241B17] leading-snug">
          {resource.organizationName}
        </h4>

        <p className="text-xs leading-relaxed text-[#4F3D35]">
          {t(`statusNotes.${resource.verificationStatus}`)}
        </p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#CBB8A0]/60 text-xs">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[#4F3D35] font-semibold">
              {t('fields.location')}
            </dt>
            <dd className="mt-0.5 text-[#241B17]">{resource.location}</dd>
          </div>

          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[#4F3D35] font-semibold">
              {t('fields.emergencyNumber')}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-[#241B17] tabular-nums">
              {resource.contactInfo?.emergencyNumber ||
                resource.contactInfo?.phone ||
                t('fields.unavailable')}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[#4F3D35] font-semibold">
              {t('fields.source')}
            </dt>
            <dd className="mt-0.5 text-[#241B17]">{resource.sourceName}</dd>
          </div>

          <div>
            <dt className="text-[11px] uppercase tracking-wider text-[#4F3D35] font-semibold">
              {t('fields.lastChecked')}
            </dt>
            <dd className="mt-0.5 font-mono text-[#4F3D35] tabular-nums">
              {formattedLastChecked}
            </dd>
          </div>
        </dl>
      </div>

      {isSafeExternalUrl(resource.officialWebsite) && (
        <div className="pt-2 border-t border-[#CBB8A0]">
          <a
            href={resource.officialWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F3D35] hover:text-[#241B17] underline decoration-[#9D8108] underline-offset-4"
          >
            <span>{t('fields.visitOfficial')}</span>
            <ExternalLink className="w-3.5 h-3.5 rtl:scale-x-[-1]" aria-hidden="true" />
          </a>
        </div>
      )}
    </article>
  );
}
