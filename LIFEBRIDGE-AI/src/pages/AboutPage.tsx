import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function AboutPage() {
  const { t } = useTranslation(['home', 'common']);
  const [imgFailed, setImgFailed] = useState(false);

  const sections = t('home:about.sections', { returnObjects: true }) as Array<{
    title: string;
    body: string;
  }>;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start border-b border-[#CBB8A0] pb-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-block px-2.5 py-1 bg-[#F6D579] border border-[#9D8108] text-xs font-semibold uppercase tracking-[0.1em] text-[#241B17]">
            {t('home:about.kicker')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-[#241B17]">
            {t('home:about.title')}
          </h1>
          <p className="text-base leading-relaxed text-[#4F3D35] max-w-2xl">
            {t('home:about.subtitle')}
          </p>
          <div className="pt-2">
            <Link
              to="/analyze"
              className="inline-flex items-center px-5 py-2.5 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] transition-colors"
            >
              {t('common:nav.startAnalysis')}
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#CBB8A0] rounded-[2px] bg-[#F3ECE2]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/field_relief_logistics_1797133974312.jpg"
              alt={t('home:about.imageAlt')}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-64 object-cover"
            />
          ) : (
            <div className="w-full h-64 flex items-center justify-center text-sm text-[#4F3D35]">
              {t('home:about.imageFallbackTitle')}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {Array.isArray(sections) &&
          sections.map((section, idx) => (
            <section
              key={section.title}
              className="border border-[#CBB8A0] bg-[#F3ECE2] p-6 rounded-[2px] space-y-3"
            >
              <div className="text-base font-mono font-bold text-[#9D8108]">
                {String(idx + 1).padStart(2, '0')}
              </div>
              <h2 className="text-lg font-semibold text-[#241B17]">{section.title}</h2>
              <p className="text-sm leading-relaxed text-[#4F3D35]">{section.body}</p>
            </section>
          ))}
      </div>
    </div>
  );
}
