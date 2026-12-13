import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { listIncidentReports, type PaginatedReportsResponse } from '../lib/api';

export default function ReportsPage() {
  const { t, i18n } = useTranslation(['reports', 'common']);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [data, setData] = useState<PaginatedReportsResponse | null>(null);

  const dateFmt = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const numberFmt = new Intl.NumberFormat(i18n.language);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setHasError(false);

    listIncidentReports(page, 10)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          void err;
          setHasError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-[#CBB8A0] pb-6 space-y-2 max-w-3xl">
        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
          {t('reports:kicker')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
          {t('reports:title')}
        </h1>
        <p className="text-sm leading-relaxed text-[#4F3D35]">{t('reports:subtitle')}</p>
      </div>

      {loading && (
        <div role="status" className="text-sm text-[#4F3D35] py-6">
          {t('reports:loading')}
        </div>
      )}

      {hasError && (
        <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] p-4 text-xs text-[#7F1D1D] rounded-[2px]">
          {t('reports:error')}
        </div>
      )}

      {!loading && !hasError && data && data.items.length === 0 && (
        <div className="border border-[#CBB8A0] bg-[#F3ECE2] p-8 rounded-[2px] space-y-4">
          <p className="text-sm text-[#4F3D35]">{t('reports:empty')}</p>
          <Link
            to="/analyze"
            className="inline-flex items-center px-4 py-2 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579]"
          >
            {t('common:nav.startAnalysis')}
          </Link>
        </div>
      )}

      {!loading && !hasError && data && data.items.length > 0 && (
        <div className="space-y-6">
          <div className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] divide-y divide-[#CBB8A0]">
            {data.items.map((report) => (
              <article
                key={report.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F3ECE2] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4F3D35]">
                    <span className="font-mono font-semibold text-[#241B17] tabular-nums">
                      {report.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#4F3D35] px-1.5 py-0.5 bg-[#F6D579] border border-[#9D8108]">
                      {t(`common:urgency.${report.analysis.urgency}.label`)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t(`common:categories.${report.category}`)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {dateFmt.format(new Date(report.createdAt))}
                    </span>
                  </div>

                  <h2 className="text-base font-semibold text-[#241B17]">
                    {report.analysis.mainProblem}
                  </h2>

                  <p className="text-sm text-[#4F3D35] line-clamp-2">{report.summary}</p>
                </div>

                <Link
                  to={`/reports/${report.id}`}
                  className="px-4 py-2 text-xs font-semibold border border-[#4F3D35] text-[#4F3D35] bg-[#FAF6F0] rounded-[2px] hover:bg-[#4F3D35] hover:text-[#F6D579] transition-colors whitespace-nowrap self-start md:self-center"
                >
                  {t('reports:openReport')}
                </Link>
              </article>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#4F3D35]">
            <span className="tabular-nums">
              {t('reports:pagination.totalCount', { total: numberFmt.format(data.total) })} ·{' '}
              {t('reports:pagination.pageOf', {
                page: numberFmt.format(data.page),
                totalPages: numberFmt.format(data.totalPages),
              })}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 border border-[#CBB8A0] bg-[#FAF6F0] text-[#241B17] rounded-[2px] hover:bg-[#F3ECE2] disabled:opacity-40"
              >
                {t('reports:pagination.previous')}
              </button>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3.5 py-1.5 border border-[#CBB8A0] bg-[#FAF6F0] text-[#241B17] rounded-[2px] hover:bg-[#F3ECE2] disabled:opacity-40"
              >
                {t('reports:pagination.next')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
