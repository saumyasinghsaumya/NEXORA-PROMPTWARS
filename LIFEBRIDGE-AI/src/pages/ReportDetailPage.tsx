import { ArrowLeft, Check, Copy, Download, Printer, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { IncidentReport } from '../../shared/schemas';
import { AnalysisResultsView } from '../components/AnalysisResultsView';
import { getIncidentReport } from '../lib/api';
import { isSafeExternalUrl } from '../lib/urlSafety';

export default function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation(['reports', 'analyze', 'common']);

  const [report, setReport] = useState<IncidentReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [clipboardError, setClipboardError] = useState(false);

  const dateFmt = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const numberFmt = new Intl.NumberFormat(i18n.language);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    getIncidentReport(id)
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {
        if (active) {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const handleCopySummary = async () => {
    if (!report) return;
    setClipboardError(false);
    const summaryText = [
      t('reports:detail.summaryCopyHeader', { id: report.id }),
      t('reports:detail.summaryCopyCategory', {
        category: t(`common:categories.${report.category}`),
      }),
      t('reports:detail.summaryCopyUrgency', {
        urgency: t(`common:urgency.${report.analysis.urgency}.label`),
      }),
      t('reports:detail.summaryCopyLocation', {
        location: report.reportedLocation || t('reports:pdf.notEstablished'),
      }),
      t('reports:detail.summaryCopySummary', { summary: report.summary }),
      t('reports:detail.summaryCopyNotice', { notice: t('reports:detail.preliminaryNotice') }),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      setClipboardError(true);
    }
  };

  const handleCopyShareLink = async () => {
    setClipboardError(false);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setClipboardError(true);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-[#4F3D35]">
        {t('reports:loading')}
      </div>
    );
  }

  if (notFound || !report) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4">
        <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] p-5 text-sm text-[#7F1D1D] rounded-[2px]">
          {t('reports:detail.notFound')}
        </div>
        <Link to="/reports" className="text-xs font-semibold text-[#4F3D35] underline">
          {t('reports:detail.backToList')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Action Bar */}
      <div className="border-b border-[#CBB8A0] pb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            to="/reports"
            className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F3D35] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{t('reports:detail.backToList')}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#4F3D35]">
            <span className="font-mono font-semibold text-[#241B17] tabular-nums">
              {t('reports:detail.reportId')}: {report.id}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {t('reports:detail.createdAt')}: {dateFmt.format(new Date(report.createdAt))}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
            {report.analysis.mainProblem}
          </h1>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void import('../lib/pdfGenerator').then(({ downloadReportAsPdf }) => downloadReportAsPdf(report, {
                locale: i18n.language,
                dir: i18n.dir() === 'rtl' ? 'rtl' : 'ltr',
              }));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('reports:detail.downloadPdf')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBB8A0] bg-[#FAF6F0] text-[#241B17] rounded-[2px] hover:bg-[#F3ECE2]"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('reports:detail.printReport')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBB8A0] bg-[#FAF6F0] text-[#241B17] rounded-[2px] hover:bg-[#F3ECE2]"
          >
            {copiedSummary ? (
              <Check className="w-3.5 h-3.5 text-[#4F3D35]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {copiedSummary ? t('reports:detail.copiedSummary') : t('reports:detail.copySummary')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBB8A0] bg-[#FAF6F0] text-[#241B17] rounded-[2px] hover:bg-[#F3ECE2]"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {copiedLink ? t('reports:detail.copiedShareLink') : t('reports:detail.copyShareLink')}
            </span>
          </button>
        </div>
      </div>

      {clipboardError && (
        <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#7F1D1D] rounded-[2px]">
          {t('reports:detail.clipboardFailed')}
        </div>
      )}

      {report.redactedForPublicShare && (
        <div className="border border-[#CBB8A0] bg-[#F3ECE2] px-4 py-2.5 text-xs text-[#4F3D35] rounded-[2px]">
          {t('reports:detail.privacyNotice')}
        </div>
      )}

      {/* Evidence Provenance */}
      <section className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] p-5 space-y-3 print-break-inside-avoid">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#241B17]">
          {t('reports:detail.evidenceSection')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          {report.evidenceSummary.map((ev, idx) => {
            const textDescMatch =
              ev.kind === 'text' ? ev.label.match(/^Written incident description \((\d+) chars\)$/) : null;
            const displayLabel = textDescMatch
              ? `${t('analyze:workspace.descriptionLabel')} (${numberFmt.format(Number(textDescMatch[1]))})`
              : ev.label;

            return (
              <div key={idx} className="border border-[#CBB8A0] bg-[#F3ECE2] p-3 rounded-[2px]">
                <div className="font-mono font-semibold text-[#4F3D35]">
                  {t(`reports:detail.evidenceKind.${ev.kind}`)}
                </div>
                <div className="mt-1 font-medium text-[#241B17] truncate">{displayLabel}</div>
              </div>
            );
          })}
        </div>
      </section>

      <AnalysisResultsView
        analysis={report.analysis}
        resources={report.recommendedResources}
        reportedLocation={report.reportedLocation}
      />

      {/* Verification Sources */}
      <section className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] p-5 space-y-3 print-break-inside-avoid">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#241B17]">
          {t('reports:detail.verificationSourcesSection')}
        </h2>
        <ul className="divide-y divide-[#CBB8A0] text-xs">
          {report.verificationSources.map((src, idx) => (
            <li key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#241B17]">
                {src.name} —{' '}
                <span className="font-mono">
                  {t(`reports:detail.verificationStatus.${src.status}`)}
                </span>
              </span>
              {isSafeExternalUrl(src.url) && (
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#4F3D35] underline decoration-[#9D8108]"
                >
                  {src.url}
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
