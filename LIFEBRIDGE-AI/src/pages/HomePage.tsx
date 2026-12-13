import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function HomePage() {
  const { t } = useTranslation('home');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const inputItems = t('inputsSection.items', { returnObjects: true }) as Array<{
    title: string;
    body: string;
  }>;
  const workflowSteps = t('workflowSection.steps', { returnObjects: true }) as Array<{
    num: string;
    title: string;
    body: string;
  }>;
  const categories = t('categoriesSection.categories', { returnObjects: true }) as string[];
  const trustPoints = t('trustSection.points', { returnObjects: true }) as Array<{
    title: string;
    body: string;
  }>;

  return (
    <div>
      {/* Editorial Hero Split */}
      <section className="border-b border-[#CBB8A0] bg-[#FAF6F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="inline-block px-2.5 py-1 bg-[#F6D579] border border-[#9D8108] text-xs font-semibold uppercase tracking-[0.12em] text-[#241B17]">
                {t('kicker')}
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-serif font-semibold leading-[1.12] tracking-tight text-[#241B17]">
                {t('headline')}
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-[#4F3D35] max-w-xl">
                {t('subheadline')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/analyze"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] transition-colors whitespace-nowrap"
              >
                <span>{t('primaryCta')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </Link>

              <Link
                to="/analyze?demo=flood"
                className="inline-flex items-center px-5 py-3 text-sm font-semibold border border-[#4F3D35] text-[#4F3D35] bg-[#FAF6F0] rounded-[2px] hover:bg-[#4F3D35] hover:text-[#F6D579] transition-colors whitespace-nowrap"
              >
                {t('secondaryCta')}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <figure className="flex-1 flex flex-col border border-[#CBB8A0] bg-[#F3ECE2] rounded-[2px]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_emergency_desk_1797133974129.jpg"
                  alt={t('heroCaption')}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-64 sm:h-80 lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-64 sm:h-80 lg:h-full bg-[#F3ECE2] flex items-center justify-center p-8 text-center">
                  <span className="font-serif text-lg text-[#4F3D35]">
                    {t('heroFallbackTitle')}
                  </span>
                </div>
              )}
              <figcaption className="px-4 py-2.5 border-t border-[#CBB8A0] text-xs font-serif italic text-[#4F3D35] bg-[#F3ECE2]">
                {t('heroCaption')}
              </figcaption>
            </figure>
          </div>
        </div>

        {/* 4-Column Operational Spec Strip */}
        <div className="border-t border-[#9D8108] bg-[#4F3D35] text-[#FAF6F0]">
          <dl className="max-w-[1280px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#CBB8A0]/30">
            <div className="px-6 py-5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#CBB8A0]">
                {t('metrics.inputsLabel')}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#F6D579]">
                {t('metrics.inputsValue')}
              </dd>
            </div>
            <div className="px-6 py-5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#CBB8A0]">
                {t('metrics.languagesLabel')}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#F6D579]">
                {t('metrics.languagesValue')}
              </dd>
            </div>
            <div className="px-6 py-5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#CBB8A0]">
                {t('metrics.verificationLabel')}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#F6D579]">
                {t('metrics.verificationValue')}
              </dd>
            </div>
            <div className="px-6 py-5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#CBB8A0]">
                {t('metrics.preliminaryLabel')}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-[#F6D579]">
                {t('metrics.preliminaryValue')}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Section 01: Input Modalities */}
      <section className="border-b border-[#CBB8A0] py-16 bg-[#FAF6F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
              {t('inputsSection.kicker')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
              {t('inputsSection.title')}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#4F3D35]">
              {t('inputsSection.description')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 border border-[#CBB8A0] rounded-[2px]">
            {Array.isArray(inputItems) &&
              inputItems.map((item, idx) => (
                <div
                  key={item.title}
                  className={`p-6 sm:p-8 bg-[#FAF6F0] ${
                    idx < 2 ? 'border-b border-[#CBB8A0]' : ''
                  } ${idx % 2 === 0 ? 'md:border-e border-[#CBB8A0]' : ''}`}
                >
                  <div className="text-base font-mono font-bold text-[#9D8108]">
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-[#241B17]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4F3D35]">{item.body}</p>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* Section 02: How LIFEBRIDGE AI Works */}
      <section className="border-b border-[#CBB8A0] bg-[#F3ECE2] py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
              {t('workflowSection.kicker')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
              {t('workflowSection.title')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] divide-y lg:divide-y-0 lg:divide-x divide-[#CBB8A0]">
            {Array.isArray(workflowSteps) &&
              workflowSteps.map((step) => (
                <div key={step.num} className="p-6 space-y-3">
                  <div className="text-base font-mono font-bold text-[#9D8108] tabular-nums">
                    {step.num}
                  </div>
                  <h3 className="text-base font-semibold text-[#241B17]">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-[#4F3D35]">{step.body}</p>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* Section 03 & 04: Emergency Categories & Verified Resource Discovery */}
      <section className="border-b border-[#CBB8A0] py-16 bg-[#FAF6F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
                {t('categoriesSection.kicker')}
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
                {t('categoriesSection.title')}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 border border-[#CBB8A0] rounded-[2px] bg-[#F3ECE2]">
              {Array.isArray(categories) &&
                categories.map((cat, idx) => (
                  <div
                    key={cat}
                    className={`px-4 py-3.5 text-sm font-medium text-[#241B17] border-[#CBB8A0] ${
                      idx < categories.length - 2 ? 'border-b' : ''
                    } ${idx % 2 === 0 ? 'sm:border-e' : ''}`}
                  >
                    {cat}
                  </div>
                ))}
            </div>
          </div>

          <div className="lg:col-span-5 border border-[#4F3D35] bg-[#4F3D35] text-[#FAF6F0] p-8 rounded-[2px] flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#F6D579]">
                {t('resourcesPreview.kicker')}
              </div>
              <h2 className="text-2xl font-serif font-semibold text-[#FAF6F0]">
                {t('resourcesPreview.title')}
              </h2>
              <p className="text-sm leading-relaxed text-[#CBB8A0]">
                {t('resourcesPreview.body')}
              </p>
            </div>

            <div>
              <Link
                to="/resources"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] transition-colors"
              >
                <span>{t('resourcesPreview.cta')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 05: Trust, Privacy & Safety */}
      <section className="py-16 bg-[#FAF6F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
              {t('trustSection.kicker')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
              {t('trustSection.title')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Array.isArray(trustPoints) &&
              trustPoints.map((pt) => (
                <div key={pt.title} className="border border-[#CBB8A0] bg-[#F3ECE2] p-6 rounded-[2px] space-y-2">
                  <h3 className="text-base font-semibold text-[#241B17]">{pt.title}</h3>
                  <p className="text-sm leading-relaxed text-[#4F3D35]">{pt.body}</p>
                </div>
              ))}
          </div>
        </div>
      </section>
    </div>
  );
}
