import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UrgencyLevel } from '../../shared/schemas';

interface UrgencyBannerProps {
  urgency: UrgencyLevel;
  rationale: string;
  confidence: number;
}

const URGENCY_STYLES: Record<UrgencyLevel, string> = {
  CRITICAL: 'border-[#7F1D1D] bg-[#4F3D35] text-[#F6D579]',
  HIGH: 'border-[#9D8108] bg-[#ECB914] text-[#241B17]',
  MODERATE: 'border-[#9D8108] bg-[#F6D579] text-[#241B17]',
  LOW: 'border-[#CBB8A0] bg-[#F3ECE2] text-[#4F3D35]',
};

export function UrgencyBanner({ urgency, rationale, confidence }: UrgencyBannerProps) {
  const { t, i18n } = useTranslation(['analyze', 'common']);
  const numberFmt = new Intl.NumberFormat(i18n.language);

  return (
    <section aria-label={t('analyze:analysis.urgencyLabel')} className="space-y-3">
      {/* Mandatory Preliminary Notice */}
      <div
        role="note"
        className="border border-[#9D8108] bg-[#F6D579] px-4 py-3 rounded-[2px] flex items-start gap-3 text-xs leading-relaxed text-[#241B17]"
      >
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#4F3D35]" aria-hidden="true" />
        <p className="font-semibold">{t('analyze:analysis.preliminaryBanner')}</p>
      </div>

      {/* Urgency + Model Uncertainty Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-[#CBB8A0] rounded-[2px]">
        <div className={`p-5 border-b md:border-b-0 md:border-e border-[#CBB8A0] ${URGENCY_STYLES[urgency]}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-90">
            {t('analyze:analysis.urgencyLabel')}
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight">
            {t(`common:urgency.${urgency}.label`)}
          </div>
          <p className="mt-1 text-xs leading-relaxed opacity-90">
            {t(`common:urgency.${urgency}.description`)}
          </p>
        </div>

        <div className="p-5 border-b md:border-b-0 md:border-e border-[#CBB8A0] bg-[#FAF6F0]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
            {t('analyze:analysis.confidenceLabel')}
          </div>
          <div className="mt-1.5 text-2xl font-mono font-semibold tabular-nums text-[#241B17]">
            {numberFmt.format(Math.round(confidence))} / {numberFmt.format(100)}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#4F3D35]">
            {t('analyze:analysis.confidenceNote')}
          </p>
        </div>

        <div className="p-5 bg-[#FAF6F0]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
            {t('analyze:analysis.urgencyRationaleLabel')}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#241B17]">{rationale}</p>
        </div>
      </div>
    </section>
  );
}
