import { useTranslation } from 'react-i18next';
import type { EmergencyAnalysis, ResourceItem } from '../../shared/schemas';
import { ActionPlanView } from './ActionPlanView';
import { ResourceCard } from './ResourceCard';
import { UrgencyBanner } from './UrgencyBanner';

interface AnalysisResultsViewProps {
  analysis: EmergencyAnalysis;
  resources?: ResourceItem[];
  reportedLocation?: string | null;
}

export function AnalysisResultsView({
  analysis,
  resources = [],
  reportedLocation,
}: AnalysisResultsViewProps) {
  const { t } = useTranslation(['analyze', 'common']);

  const effectiveLocation =
    reportedLocation?.trim() || analysis.location?.text || t('analyze:analysis.emptyList');

  const separationQuadrants = [
    {
      title: t('analyze:analysis.confirmedFacts'),
      items: analysis.confirmedFacts,
      tone: 'bg-[#FAF6F0]',
    },
    {
      title: t('analyze:analysis.observations'),
      items: analysis.observations,
      tone: 'bg-[#F3ECE2]',
    },
    {
      title: t('analyze:analysis.aiInterpretations'),
      items: analysis.aiInterpretations,
      tone: 'bg-[#FAF6F0]',
    },
    {
      title: t('analyze:analysis.unknownInformation'),
      items: analysis.unknownInformation,
      tone: 'bg-[#F6D579]/35',
    },
  ];

  return (
    <div className="space-y-8">
      <UrgencyBanner
        urgency={analysis.urgency}
        rationale={analysis.urgencyRationale}
        confidence={analysis.confidence}
      />

      {/* Situation Summary & Core Metadata */}
      <section
        aria-labelledby="situation-summary-heading"
        className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px]"
      >
        <div className="p-5 sm:p-6 border-b border-[#CBB8A0]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
            {t('analyze:analysis.mainProblem')}
          </div>
          <h2
            id="situation-summary-heading"
            className="mt-1.5 text-xl sm:text-2xl font-serif font-semibold text-[#241B17]"
          >
            {analysis.mainProblem}
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#241B17] max-w-4xl">
            {analysis.summary}
          </p>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#CBB8A0] bg-[#F3ECE2] text-xs">
          <div className="p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
              {t('analyze:analysis.category')}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#241B17]">
              {t(`common:categories.${analysis.category}`)}
            </dd>
          </div>

          <div className="p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
              {t('analyze:analysis.detectedLanguage')}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#241B17]">
              {analysis.detectedLanguage}
            </dd>
          </div>

          <div className="p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
              {t('analyze:analysis.reportedLocation')}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#241B17]">{effectiveLocation}</dd>
          </div>

          <div className="p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#4F3D35]">
              {t('analyze:analysis.affectedPeople')}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#241B17]">
              {analysis.affectedPeople.length > 0
                ? analysis.affectedPeople.join(', ')
                : t('analyze:analysis.emptyList')}
            </dd>
          </div>
        </dl>
      </section>

      {/* Evidence Separation Grid */}
      <section aria-labelledby="evidence-separation-heading" className="space-y-3">
        <h3 id="evidence-separation-heading" className="text-lg font-semibold text-[#241B17]">
          {t('analyze:analysis.factSeparationTitle')}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 border border-[#CBB8A0] rounded-[2px]">
          {separationQuadrants.map((quadrant, idx) => (
            <div
              key={quadrant.title}
              className={`p-5 ${quadrant.tone} ${
                idx < 2 ? 'border-b border-[#CBB8A0]' : ''
              } ${idx % 2 === 0 ? 'md:border-e border-[#CBB8A0]' : ''}`}
            >
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#4F3D35]">
                {quadrant.title}
              </h4>
              {quadrant.items.length === 0 ? (
                <p className="mt-3 text-sm text-[#4F3D35]">{t('analyze:analysis.emptyList')}</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#241B17] list-disc ps-5">
                  {quadrant.items.map((entry, i) => (
                    <li key={i}>{entry}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Hazards & Safety Warnings */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#241B17]">
            {t('analyze:analysis.potentialRisks')}
          </h3>
          {analysis.potentialRisks.length === 0 ? (
            <p className="mt-3 text-sm text-[#4F3D35]">{t('analyze:analysis.emptyList')}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#241B17] list-disc ps-5">
              {analysis.potentialRisks.map((risk, idx) => (
                <li key={idx}>{risk}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="border border-[#9D8108] bg-[#F6D579]/45 rounded-[2px] p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#241B17]">
            {t('analyze:analysis.safetyWarnings')}
          </h3>
          {analysis.safetyWarnings.length === 0 ? (
            <p className="mt-3 text-sm text-[#4F3D35]">{t('analyze:analysis.emptyList')}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#241B17] list-disc ps-5">
              {analysis.safetyWarnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Prioritized Action Plan */}
      <ActionPlanView analysis={analysis} />

      {/* Matched Resources */}
      {resources.length > 0 && (
        <section aria-labelledby="matched-resources-heading" className="space-y-3">
          <h3 id="matched-resources-heading" className="text-lg font-semibold text-[#241B17]">
            {t('analyze:analysis.resourcesTitle')}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {resources.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
