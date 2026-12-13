import { useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActionItem, EmergencyAnalysis } from '../../shared/schemas';

interface ActionPlanViewProps {
  analysis: EmergencyAnalysis;
}

type PlanTabKey = 'immediate' | 'next' | 'coordination' | 'followup';

export function ActionPlanView({ analysis }: ActionPlanViewProps) {
  const { t, i18n } = useTranslation(['analyze', 'common']);
  const [activeTab, setActiveTab] = useState<PlanTabKey>('immediate');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isRtl = i18n.dir() === 'rtl';

  const tabItems: Array<{ key: PlanTabKey; label: string; actions: ActionItem[] }> = [
    { key: 'immediate', label: t('analyze:analysis.tabs.immediate'), actions: analysis.immediateActions },
    { key: 'next', label: t('analyze:analysis.tabs.next'), actions: analysis.nextSteps },
    { key: 'coordination', label: t('analyze:analysis.tabs.coordination'), actions: analysis.coordinationRequirements },
    { key: 'followup', label: t('analyze:analysis.tabs.followup'), actions: analysis.followUpActions },
  ];

  const currentTab = tabItems.find((item) => item.key === activeTab) || tabItems[0];

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = isRtl
        ? (index - 1 + tabItems.length) % tabItems.length
        : (index + 1) % tabItems.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = isRtl
        ? (index + 1) % tabItems.length
        : (index - 1 + tabItems.length) % tabItems.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabItems.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(tabItems[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <section aria-labelledby="action-plan-heading" className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px]">
      <div className="px-5 py-4 border-b border-[#CBB8A0] bg-[#F3ECE2] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <h3 id="action-plan-heading" className="text-lg font-semibold text-[#241B17]">
          {t('analyze:analysis.actionPlanTitle')}
        </h3>

        <div role="tablist" aria-label={t('analyze:analysis.actionPlanTitle')} className="flex flex-wrap gap-1.5">
          {tabItems.map((tab, index) => {
            const isSelected = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`action-tab-${tab.key}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`action-panel-${tab.key}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-[2px] border transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[#4F3D35] text-[#F6D579] border-[#4F3D35]'
                    : 'bg-[#FAF6F0] text-[#4F3D35] border-[#CBB8A0] hover:border-[#9D8108] hover:text-[#241B17]'
                }`}
              >
                {tab.label} <span className="tabular-nums">({tab.actions.length})</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={`action-panel-${currentTab.key}`}
        role="tabpanel"
        aria-labelledby={`action-tab-${currentTab.key}`}
        className="divide-y divide-[#CBB8A0]"
      >
        {currentTab.actions.length === 0 ? (
          <div className="p-6 text-sm text-[#4F3D35]">{t('analyze:analysis.emptyList')}</div>
        ) : (
          currentTab.actions.map((action, index) => (
            <article key={`${currentTab.key}-${index}`} className="p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-base font-semibold text-[#241B17]">
                  {String(index + 1).padStart(2, '0')}. {action.title}
                </h4>
                <span className="text-xs font-mono font-semibold uppercase tracking-wide px-2 py-0.5 border border-[#9D8108] bg-[#F6D579] text-[#241B17] rounded-[2px]">
                  {t(`common:urgency.${action.priority}.label`)}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#241B17]">{action.explanation}</p>

              <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#CBB8A0]/60 text-xs">
                <div>
                  <dt className="font-semibold text-[#4F3D35] uppercase tracking-wider text-[11px]">
                    {t('analyze:analysis.actionFields.responsible')}
                  </dt>
                  <dd className="mt-1 text-[#241B17]">{action.responsibleParty}</dd>
                </div>

                <div>
                  <dt className="font-semibold text-[#4F3D35] uppercase tracking-wider text-[11px]">
                    {t('analyze:analysis.actionFields.reason')}
                  </dt>
                  <dd className="mt-1 text-[#241B17]">{action.reason}</dd>
                </div>

                <div>
                  <dt className="font-semibold text-[#4F3D35] uppercase tracking-wider text-[11px]">
                    {t('analyze:analysis.actionFields.resources')}
                  </dt>
                  <dd className="mt-1 text-[#241B17]">
                    {action.requiredResources.length > 0
                      ? action.requiredResources.join(' · ')
                      : t('analyze:analysis.emptyList')}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-[#4F3D35] uppercase tracking-wider text-[11px]">
                    {t('analyze:analysis.actionFields.precautions')}
                  </dt>
                  <dd className="mt-1 text-[#241B17]">
                    {action.safetyPrecautions.length > 0
                      ? action.safetyPrecautions.join(' · ')
                      : t('analyze:analysis.emptyList')}
                  </dd>
                </div>
              </dl>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
