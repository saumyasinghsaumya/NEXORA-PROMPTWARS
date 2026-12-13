import {
  FileText,
  Mic,
  Paperclip,
  RefreshCw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import {
  SUPPORTED_LANGUAGES,
  type IncidentReport,
  type LanguageCode,
} from '../../shared/schemas';
import { AnalysisResultsView } from '../components/AnalysisResultsView';
import {
  analyzeIncidentWithProgress,
  ApiClientError,
  createIncidentReport,
  type AnalyzeResponse,
} from '../lib/api';
import {
  compressImageIfNeeded,
  formatBytes,
  getExtensionForAudioMime,
  isSupportedFile,
  MAX_ATTACHMENTS,
} from '../lib/mediaUtils';

interface StagedAttachment {
  id: string;
  file: File;
  kind: 'image' | 'audio' | 'document';
  previewUrl?: string;
}

export default function AnalyzePage() {
  const { t, i18n } = useTranslation(['analyze', 'common']);
  const [searchParams] = useSearchParams();

  const [description, setDescription] = useState('');
  const [reportedLocation, setReportedLocation] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<LanguageCode>(
    (SUPPORTED_LANGUAGES.some((l) => l.code === i18n.language)
      ? i18n.language
      : 'en') as LanguageCode,
  );

  const [attachments, setAttachments] = useState<StagedAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [demoBannerVisible, setDemoBannerVisible] = useState(false);

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // Analysis request state
  const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'done' | 'error'>('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);

  // Report saving state
  const [savingReport, setSavingReport] = useState(false);
  const [savedReport, setSavedReport] = useState<IncidentReport | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const numberFmt = new Intl.NumberFormat(i18n.language);
  const percentFmt = new Intl.NumberFormat(i18n.language, { style: 'percent' });

  useEffect(() => {
    if (SUPPORTED_LANGUAGES.some((l) => l.code === i18n.language)) {
      setOutputLanguage(i18n.language as LanguageCode);
    }
  }, [i18n.language]);

  const cleanupAttachments = useCallback((items: StagedAttachment[]) => {
    for (const item of items) {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  }, []);

  const attachmentsRef = useRef<StagedAttachment[]>([]);
  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        window.clearInterval(recordingTimerRef.current);
      }
      cleanupAttachments(attachmentsRef.current);
    };
  }, [cleanupAttachments]);

  const addFiles = useCallback(
    async (incoming: FileList | File[]) => {
      setErrorCode(null);
      const incomingArray = Array.from(incoming);
      if (attachments.length + incomingArray.length > MAX_ATTACHMENTS) {
        setErrorCode('workspace.errors.tooManyFiles');
        return;
      }

      setIsCompressing(true);
      const nextItems: StagedAttachment[] = [];

      try {
        for (const rawFile of incomingArray) {
          const check = isSupportedFile(rawFile);
          if (!check.valid) {
            setErrorCode(
              check.reason === 'size'
                ? 'workspace.errors.fileTooLarge'
                : 'workspace.errors.invalidType',
            );
            continue;
          }

          const processed = await compressImageIfNeeded(rawFile);
          const mime = processed.type.toLowerCase();
          const kind: 'image' | 'audio' | 'document' = mime.startsWith('image/')
            ? 'image'
            : mime.startsWith('audio/')
              ? 'audio'
              : 'document';

          const previewUrl =
            kind === 'image' || kind === 'audio' ? URL.createObjectURL(processed) : undefined;

          nextItems.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            file: processed,
            kind,
            previewUrl,
          });
        }

        if (nextItems.length > 0) {
          setAttachments((prev) => [...prev, ...nextItems]);
        }
      } finally {
        setIsCompressing(false);
      }
    },
    [attachments.length],
  );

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
        const previewUrl = URL.createObjectURL(demoFile);
        setAttachments((prev) => {
          cleanupAttachments(prev);
          return [
            {
              id: `demo-${Date.now()}`,
              file: demoFile,
              kind: 'image',
              previewUrl,
            },
          ];
        });
      }
    } catch {
      // Demo text remains loaded even if image fetch is blocked
    }
  }, [cleanupAttachments, t]);

  useEffect(() => {
    if (searchParams.get('demo') === 'flood') {
      void loadFloodDemo();
    }
  }, [searchParams, loadFloodDemo]);

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const startAudioRecording = async () => {
    setErrorCode(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorCode('workspace.microphoneError');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
          ? 'audio/ogg'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (recordingTimerRef.current) {
          window.clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          const ext = getExtensionForAudioMime(mimeType);
          const audioFile = new File([blob], `voice-note-${Date.now()}${ext}`, {
            type: mimeType.split(';')[0],
          });
          void addFiles([audioFile]);
        }
        setIsRecording(false);
        setRecordingSeconds(0);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorCode('workspace.microphoneError');
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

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
    cleanupAttachments(attachments);
    setAttachments([]);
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
                onChange={(e) => setOutputLanguage(e.target.value as LanguageCode)}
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
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#241B17]">
              {t('analyze:workspace.attachmentsTitle')}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void addFiles(e.dataTransfer.files);
                }
              }}
              className={`border border-dashed rounded-[2px] p-6 transition-colors ${
                isDragging
                  ? 'border-[#4F3D35] bg-[#F6D579]/35'
                  : 'border-[#9D8108] bg-[#F3ECE2]'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Upload className="w-5 h-5 text-[#4F3D35] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-medium text-[#241B17]">
                      {t('analyze:workspace.dropzoneHint')}
                    </p>
                    <p className="mt-0.5 text-xs text-[#4F3D35]">{t('analyze:workspace.dropzoneLimits')}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.gif,.wav,.mp3,.ogg,.webm,.m4a,.aac,.flac,.pdf,.txt,.csv,.md"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        void addFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                    className="sr-only"
                    aria-label={t('analyze:workspace.browseFiles')}
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#FAF6F0] text-[#241B17] border border-[#4F3D35] rounded-[2px] hover:bg-[#F6D579] transition-colors whitespace-nowrap"
                  >
                    <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('analyze:workspace.browseFiles')}</span>
                  </button>

                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={() => void startAudioRecording()}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#FAF6F0] text-[#241B17] border border-[#4F3D35] rounded-[2px] hover:bg-[#F6D579] transition-colors whitespace-nowrap"
                    >
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('analyze:workspace.recordAudio')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopAudioRecording}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#7F1D1D] text-[#FAF6F0] border border-[#7F1D1D] rounded-[2px] whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {t('analyze:workspace.stopRecording')} ({numberFmt.format(recordingSeconds)}s)
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {isRecording && (
                <div role="status" className="mt-3 text-xs font-medium text-[#7F1D1D]">
                  {t('analyze:workspace.recordingInProgress')}:{' '}
                  <span className="font-mono tabular-nums">{numberFmt.format(recordingSeconds)}s</span>
                </div>
              )}

              {isCompressing && (
                <div role="status" className="mt-3 text-xs font-medium text-[#4F3D35]">
                  {t('analyze:workspace.compressingImage')}
                </div>
              )}
            </div>

            {/* Staged Attachment Previews */}
            {attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px] p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#241B17] truncate">
                          {att.file.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#4F3D35] tabular-nums">
                          {t(`analyze:workspace.attachmentKind.${att.kind}`)} · {formatBytes(att.file.size)}
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-label={`${t('analyze:workspace.removeAttachment')}: ${att.file.name}`}
                        onClick={() => removeAttachment(att.id)}
                        disabled={isBusy}
                        className="p-1.5 text-[#4F3D35] hover:text-[#7F1D1D] border border-transparent hover:border-[#CBB8A0] rounded-[2px]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {att.kind === 'image' && att.previewUrl && (
                      <img
                        src={att.previewUrl}
                        alt={t('analyze:workspace.imagePreviewAlt', { name: att.file.name })}
                        className="w-full h-36 object-cover border border-[#CBB8A0]"
                      />
                    )}

                    {att.kind === 'audio' && att.previewUrl && (
                      <audio controls src={att.previewUrl} className="w-full h-9" />
                    )}

                    {att.kind === 'document' && (
                      <div className="h-16 bg-[#F3ECE2] border border-[#CBB8A0] flex items-center justify-center gap-2 text-xs text-[#4F3D35]">
                        <FileText className="w-4 h-4" aria-hidden="true" />
                        <span>{att.file.type || t('analyze:workspace.documentLabel')}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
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
