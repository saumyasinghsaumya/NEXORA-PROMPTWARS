import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import {
  SUPPORTED_LANGUAGES,
  type IncidentReport,
  type LanguageCode,
} from '../../shared/schemas';
import { AnalysisResultsView } from '../components/AnalysisResultsView';
import { AttachmentDropzone } from '../components/AttachmentDropzone';
import { useAttachmentStaging } from '../hooks/useAttachmentStaging';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import {
  analyzeIncidentWithProgress,
  ApiClientError,
  createIncidentReport,
  type AnalyzeResponse,
} from '../lib/api';

function getSupportedLanguage(language: string): LanguageCode {
  return SUPPORTED_LANGUAGES.find((item) => item.code === language)?.code ?? 'en';
}

export default function AnalyzePage() {
  const { t, i18n } = useTranslation(['analyze', 'common']);
  const [searchParams] = useSearchParams();

  const [description, setDescription] = useState('');
  const [reportedLocation, setReportedLocation] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<LanguageCode>(() =>
    getSupportedLanguage(i18n.language),
  );

  const [demoBannerVisible, setDemoBannerVisible] = useState(false);

  // Analysis request state
  const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'done' | 'error'>('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);

  // Report saving state
  const [savingReport, setSavingReport] = useState(false);
  const [savedReport, setSavedReport] = useState<IncidentReport | null>(null);

  const {
    attachments,
    isCompressing,
    addFiles,
    removeAttachment,
    replaceAttachments,
    clearAttachments,
  } = useAttachmentStaging(setErrorCode);
  const { isRecording, recordingSeconds, startAudioRecording, stopAudioRecording } =
    useAudioRecorder((file) => addFiles([file]), setErrorCode);
  const percentFmt = new Intl.NumberFormat(i18n.language, { style: 'percent' });

  useEffect(() => {
    setOutputLanguage(getSupportedLanguage(i18n.language));
  }, [i18n.language]);

  const loadFloodDemo = useCallback(async () => {
    setErrorCode(null);
    setResult(null);
    setSavedReport(null);
    setDescription(t('analyze:workspace.demoDescription'));
    setReportedLocation(t('analyze:workspace.demoLocation'));
    setDemoBannerVisible(true);

    try {
      const response = await fetch('/src/assets/images/demo_flooded_school_street_1797133973352.jpg');
      if (response.ok) {
        const blob = await response.blob();
        const demoFile = new File([blob], 'flooded_school_street.jpg', {
          type: blob.type || 'image/jpeg',
        });
        replaceAttachments(demoFile, 'image');
      }
    } catch {
      // Demo text remains loaded even if image fetch is blocked
    }
  }, [replaceAttachments, t]);

  useEffect(() => {
    if (searchParams.get('demo') === 'flood') {
      void loadFloodDemo();
    }
  }, [searchParams, loadFloodDemo]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorCode(null);
    setSavedReport(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('error');
      setErrorCode('workspace.errors.offline');
      return;
    }

    if (!description.trim() && attachments.length === 0) {
      setStatus('error');
      setErrorCode('workspace.errors.emptyInput');
      return;
    }

    setStatus('uploading');
    setUploadPercent(0);

    try {
      const response = await analyzeIncidentWithProgress({
        description,
        reportedLocation,
        outputLanguage,
        outputLocale: i18n.language,
        files: attachments.map((a) => a.file),
        onUploadProgress: (pct) => setUploadPercent(pct),
        onUploadComplete: () => setStatus('processing'),
      });
      setResult(response);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      if (err instanceof ApiClientError && err.code) {
        setErrorCode(`apiErrors.${err.code}`);
      } else {
        setErrorCode('workspace.errors.generic');
      }
    }
  };

  const handleSaveReport = async () => {
    if (!result) return;
    setSavingReport(true);
    setErrorCode(null);

    try {
      const allResources = [
        ...result.resourceDiscovery.verifiedResources,
        ...result.resourceDiscovery.unverifiedDirectoryResources,
      ];
      const report = await createIncidentReport({
        analysis: result.analysis,
        reportedLocation: reportedLocation.trim() || result.analysis.location?.text || null,
        evidenceSummary: result.evidenceSummary,
        recommendedResources: allResources,
        redactSensitiveInfo: true,
      });
      setSavedReport(report);
    } catch (err) {
      setErrorCode(
        err instanceof ApiClientError && err.code
          ? `apiErrors.${err.code}`
          : 'workspace.errors.generic',
      );
    } finally {
      setSavingReport(false);
    }
  };

  const handleReset = () => {
    clearAttachments();
    setDescription('');
    setReportedLocation('');
    setResult(null);
    setSavedReport(null);
    setErrorCode(null);
    setDemoBannerVisible(false);
    setStatus('idle');
    setUploadPercent(0);
  };

  const isBusy = status === 'uploading' || status === 'processing';
  const resolvedErrorMessage = errorCode
    ? t(`analyze:${errorCode}`, { defaultValue: t('analyze:workspace.errors.generic') })
    : null;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Page Header */}
      <div className="border-b border-[#CBB8A0] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
            {t('analyze:workspace.kicker')}
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
            {t('analyze:workspace.title')}
          </h1>
          <p className="text-sm leading-relaxed text-[#4F3D35]">{t('analyze:workspace.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={() => void loadFloodDemo()}
          disabled={isBusy}
          className="px-4 py-2 text-xs font-semibold border border-[#4F3D35] text-[#4F3D35] bg-[#FAF6F0] rounded-[2px] hover:bg-[#4F3D35] hover:text-[#F6D579] transition-colors whitespace-nowrap self-start lg:self-auto disabled:opacity-50"
        >
          {t('analyze:workspace.loadDemoBtn')}
        </button>
      </div>

      {demoBannerVisible && (
        <div
          role="status"
          className="border border-[#9D8108] bg-[#F6D579] px-4 py-3 text-xs font-semibold text-[#241B17] rounded-[2px]"
        >
          {t('analyze:workspace.demoLoadedBanner')}
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px]">
        <div className="p-5 sm:p-6 space-y-6">
          {/* Incident Description */}
          <div>
            <label
              htmlFor="incident-description"
              className="block text-xs font-semibold uppercase tracking-wider text-[#241B17]"
            >
              {t('analyze:workspace.descriptionLabel')}
            </label>
            <textarea
              id="incident-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('analyze:workspace.descriptionPlaceholder')}
              maxLength={8000}
              className="mt-2 w-full px-3.5 py-2.5 text-sm bg-[#FAF6F0] text-[#241B17] border border-[#CBB8A0] rounded-[2px] focus:border-[#4F3D35]"
            />
          </div>

          {/* Location + Output Language */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="incident-location"
                className="block text-xs font-semibold uppercase tracking-wider text-[#241B17]"
              >
                {t('analyze:workspace.locationLabel')}
              </label>
              <input
                id="incident-location"
                type="text"
                value={reportedLocation}
                onChange={(e) => setReportedLocation(e.target.value)}
                placeholder={t('analyze:workspace.locationPlaceholder')}
                maxLength={240}
                className="mt-2 w-full h-10 px-3.5 text-sm bg-[#FAF6F0] text-[#241B17] border border-[#CBB8A0] rounded-[2px] focus:border-[#4F3D35]"
              />
            </div>

            <div>
              <label
                htmlFor="analysis-output-lang"
                className="block text-xs font-semibold uppercase tracking-wider text-[#241B17]"
              >
                {t('analyze:workspace.outputLanguageLabel')}
              </label>
              <select
                id="analysis-output-lang"
                value={outputLanguage}
                onChange={(e) => setOutputLanguage(getSupportedLanguage(e.target.value))}
                className="mt-2 w-full h-10 px-3 text-sm bg-[#FAF6F0] text-[#241B17] border border-[#CBB8A0] rounded-[2px] focus:border-[#4F3D35]"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName} — {lang.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Multimodal Upload & Audio Recorder */}
          <AttachmentDropzone
            attachments={attachments}
            isBusy={isBusy}
            isCompressing={isCompressing}
            isRecording={isRecording}
            recordingSeconds={recordingSeconds}
            onAddFiles={addFiles}
            onRemoveAttachment={removeAttachment}
            onStartRecording={startAudioRecording}
            onStopRecording={stopAudioRecording}
          />
        </div>

        {/* Progress / Error / Action Bar */}
        <div className="border-t border-[#CBB8A0] bg-[#F3ECE2] px-5 sm:px-6 py-4 space-y-3">
          {isBusy && (
            <div role="status" aria-live="polite" className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-[#241B17]">
                <span>
                  {status === 'uploading'
                    ? t('analyze:workspace.uploadProgressLabel')
                    : t('analyze:workspace.processingStatusLabel')}
                </span>
                <span className="font-mono tabular-nums">
                  {percentFmt.format(uploadPercent / 100)}
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#CBB8A0] overflow-hidden">
                <div
                  className="h-full bg-[#ECB914] transition-all duration-150"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            </div>
          )}

          {resolvedErrorMessage && (
            <div
              role="alert"
              className="border border-[#7F1D1D] bg-[#FEF2F2] px-4 py-3 rounded-[2px] flex flex-wrap items-center justify-between gap-3 text-xs text-[#7F1D1D]"
            >
              <span className="font-medium">{resolvedErrorMessage}</span>
              <button
                type="button"
                onClick={() => void handleSubmit()}
                className="inline-flex items-center gap-1.5 px-3 py-1 font-semibold border border-[#7F1D1D] rounded-[2px] hover:bg-[#FEE2E2]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('analyze:workspace.retryBtn')}</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              disabled={isBusy}
              className="px-4 py-2 text-xs font-medium text-[#4F3D35] border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] hover:text-[#241B17] disabled:opacity-50"
            >
              {t('analyze:workspace.resetBtn')}
            </button>

            <button
              type="submit"
              disabled={isBusy}
              className="px-6 py-2.5 text-sm font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] transition-colors disabled:opacity-60"
            >
              {isBusy ? t('analyze:workspace.analyzingBtn') : t('analyze:workspace.submitBtn')}
            </button>
          </div>
        </div>
      </form>

      {/* Live Analysis Output */}
      {result && (
        <div className="space-y-6 pt-4 border-t-2 border-[#4F3D35]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-serif font-semibold text-[#241B17]">
              {t('analyze:analysis.summary')}
            </h2>

            <div className="flex flex-wrap items-center gap-3">
              {!savedReport ? (
                <button
                  type="button"
                  onClick={() => void handleSaveReport()}
                  disabled={savingReport}
                  className="px-5 py-2.5 text-xs font-bold bg-[#ECB914] text-[#241B17] border border-[#9D8108] rounded-[2px] hover:bg-[#F6D579] disabled:opacity-60"
                >
                  {savingReport
                    ? t('analyze:analysis.savingReportBtn')
                    : t('analyze:analysis.saveReportBtn')}
                </button>
              ) : (
                <Link
                  to={`/reports/${savedReport.id}`}
                  className="px-5 py-2.5 text-xs font-bold border border-[#4F3D35] bg-[#4F3D35] text-[#F6D579] rounded-[2px] hover:bg-[#241B17]"
                >
                  {t('analyze:analysis.viewReportBtn')} ({savedReport.id})
                </Link>
              )}
            </div>
          </div>

          <AnalysisResultsView
            analysis={result.analysis}
            resources={[
              ...result.resourceDiscovery.verifiedResources,
              ...result.resourceDiscovery.unverifiedDirectoryResources,
            ]}
            reportedLocation={reportedLocation || result.analysis.location?.text || null}
          />
        </div>
      )}
    </div>
  );
}
