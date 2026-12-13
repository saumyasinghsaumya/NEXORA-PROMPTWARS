import { RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { SUPPORTED_LANGUAGES } from '../../shared/schemas';
import { synchronizeOfflineDraft } from '../lib/draftSync';
import {
  isSupportedFile,
  MAX_ATTACHMENTS,
  SUPPORTED_FILE_ACCEPT,
} from '../lib/mediaUtils';
import {
  createDraftId,
  deleteOfflineDraft,
  listOfflineDrafts,
  saveOfflineDraft,
  type OfflineDraft,
} from '../lib/offlineDrafts';

const buttonClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold border border-[#9D8108] bg-[#ECB914] text-[#241B17] rounded-[2px] hover:bg-[#F6D579] disabled:opacity-50';
const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold border border-[#CBB8A0] bg-[#FAF6F0] text-[#241B17] rounded-[2px] hover:bg-[#F3ECE2] disabled:opacity-50';
const inputClass =
  'mt-1.5 w-full h-10 px-3 text-sm bg-[#FAF6F0] text-[#241B17] border border-[#CBB8A0] rounded-[2px] focus:border-[#4F3D35]';

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function DraftsPage() {
  const { t } = useTranslation('common');
  const [drafts, setDrafts] = useState<OfflineDraft[]>([]);
  const draftsRef = useRef<OfflineDraft[]>([]);
  const autoSyncIds = useRef(new Set<string>());
  const syncingIds = useRef(new Set<string>());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [description, setDescription] = useState('');
  const [reportedLocation, setReportedLocation] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [pageError, setPageError] = useState('');
  const [syncErrors, setSyncErrors] = useState<Record<string, string>>({});
  const [syncing, setSyncing] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [outputLanguage, setOutputLanguage] = useState('en');

  const setDraftList = (next: OfflineDraft[]) => {
    draftsRef.current = next;
    setDrafts(next);
  };

  const refreshDrafts = useCallback(async (queueForSync = false) => {
    try {
      const saved = await listOfflineDrafts();
      setDraftList(saved);
      if (queueForSync && navigator.onLine) {
        saved.forEach((draft) => autoSyncIds.current.add(draft.id));
      }
      setPageError('');
    } catch (error) {
      setPageError(errorText(error, t('offlineDrafts.loadFailure')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const syncDraft = useCallback(async (draft: OfflineDraft) => {
    if (!navigator.onLine || syncingIds.current.has(draft.id)) return;
    syncingIds.current.add(draft.id);
    setSyncing((current) => ({ ...current, [draft.id]: true }));
    setSyncErrors((current) => {
      const next = { ...current };
      delete next[draft.id];
      return next;
    });

    try {
      await synchronizeOfflineDraft(draft);
      await deleteOfflineDraft(draft.id);
      await refreshDrafts();
    } catch (error) {
      setSyncErrors((current) => ({
        ...current,
        [draft.id]: errorText(error, t('offlineDrafts.syncFailure')),
      }));
    } finally {
      syncingIds.current.delete(draft.id);
      setSyncing((current) => {
        const next = { ...current };
        delete next[draft.id];
        return next;
      });
    }
  }, [outputLanguage, refreshDrafts, t]);

  useEffect(() => {
    void refreshDrafts(true);
  }, [refreshDrafts]);

  useEffect(() => {
    const handleOffline = () => setIsOnline(false);
    const handleOnline = () => {
      draftsRef.current.forEach((draft) => autoSyncIds.current.add(draft.id));
      setIsOnline(true);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    drafts.forEach((draft) => {
      if (autoSyncIds.current.delete(draft.id) && !syncErrors[draft.id]) {
        void syncDraft(draft);
      }
    });
  }, [drafts, isOnline, syncErrors, syncDraft]);

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPageError('');
    if (!description.trim() && attachments.length === 0) {
      setPageError(t('offlineDrafts.descriptionRequired'));
      return;
    }
    if (attachments.length > MAX_ATTACHMENTS) {
      setPageError(t('offlineDrafts.attachmentCountLimit'));
      return;
    }
    if (attachments.some((file) => !isSupportedFile(file).valid)) {
      setPageError(t('offlineDrafts.unsupportedAttachment'));
      return;
    }
    if (attachments.reduce((total, file) => total + file.size, 0) > 35 * 1024 * 1024) {
      setPageError(t('offlineDrafts.attachmentLimit'));
      return;
    }

    setSaving(true);
    const id = createDraftId();
    const now = new Date().toISOString();
    try {
      await saveOfflineDraft({
        id,
        submissionId: id,
        description: description.trim(),
        reportedLocation: reportedLocation.trim(),
        outputLanguage:
          SUPPORTED_LANGUAGES.find((language) => language.code === outputLanguage)?.code || 'en',
        attachments: attachments.map((file) => ({
          name: file.name,
          type: file.type,
          size: file.size,
          blob: file,
        })),
        createdAt: now,
        updatedAt: now,
      });
      setDescription('');
      setReportedLocation('');
      setAttachments([]);
      if (!navigator.onLine) autoSyncIds.current.add(id);
      await refreshDrafts();
    } catch (error) {
      setPageError(errorText(error, t('offlineDrafts.loadFailure')));
    } finally {
      setSaving(false);
    }
  };

  const removeDraft = async (draft: OfflineDraft) => {
    if (!window.confirm(t('offlineDrafts.deleteConfirmation'))) return;
    try {
      await deleteOfflineDraft(draft.id);
      await refreshDrafts();
      setSyncErrors((current) => {
        const next = { ...current };
        delete next[draft.id];
        return next;
      });
    } catch (error) {
      setPageError(errorText(error, t('offlineDrafts.loadFailure')));
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="max-w-3xl border-b border-[#CBB8A0] pb-6 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4F3D35]">
          {t('offlineDrafts.title')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-[#241B17]">
          {t('offlineDrafts.title')}
        </h1>
        <p className="text-sm leading-relaxed text-[#4F3D35]">{t('offlineDrafts.intro')}</p>
        <p className="text-xs leading-relaxed text-[#4F3D35]">{t('offlineDrafts.syncingNotice')}</p>
        <div role="status" className="inline-flex items-center gap-2 text-xs font-medium text-[#4F3D35]">
          {isOnline ? <Wifi className="h-4 w-4" aria-hidden="true" /> : <WifiOff className="h-4 w-4" aria-hidden="true" />}
          {isOnline ? t('offlineDrafts.onlineStatus') : t('offlineDrafts.offlineStatus')}
        </div>
      </header>

      <form onSubmit={(event) => void saveDraft(event)} className="max-w-3xl border border-[#CBB8A0] bg-[#F3ECE2] p-5 rounded-[2px] space-y-4">
        <label className="block text-xs font-semibold text-[#241B17]">
          {t('offlineDrafts.description')}
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={8000}
            rows={5}
            placeholder={t('offlineDrafts.descriptionPlaceholder')}
            className="mt-1.5 w-full resize-y border border-[#CBB8A0] bg-[#FAF6F0] p-3 text-sm text-[#241B17] rounded-[2px]"
          />
        </label>
        <label className="block text-xs font-semibold text-[#241B17]">
          {t('offlineDrafts.location')}
          <input
            value={reportedLocation}
            onChange={(event) => setReportedLocation(event.target.value)}
            maxLength={240}
            className={inputClass}
          />
        </label>
        <label className="block text-xs font-semibold text-[#241B17]">
          {t('offlineDrafts.outputLanguage')}
          <select
            value={outputLanguage}
            onChange={(event) => setOutputLanguage(event.target.value)}
            className={inputClass}
          >
            {SUPPORTED_LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>
                {language.nativeName}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-[#241B17]">
          {t('offlineDrafts.attachments')}
          <input
            type="file"
            multiple
            accept={SUPPORTED_FILE_ACCEPT}
            onChange={(event) => setAttachments(Array.from(event.target.files || []))}
            className="mt-1.5 block w-full text-xs text-[#4F3D35] file:me-3 file:border file:border-[#CBB8A0] file:bg-[#FAF6F0] file:px-3 file:py-2 file:text-xs"
          />
        </label>
        {attachments.length > 0 && (
          <ul className="space-y-1 text-xs text-[#4F3D35]">
            {attachments.map((file, index) => (
              <li key={`${file.name}-${index}`}>{file.name} · {(file.size / 1024).toFixed(0)} KB</li>
            ))}
          </ul>
        )}
        {pageError && (
          <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] p-3 text-xs text-[#7F1D1D] rounded-[2px]">
            {pageError}
          </div>
        )}
        <button type="submit" disabled={saving} className={buttonClass}>
          {saving ? t('offlineDrafts.saving') : t('offlineDrafts.saveDraft')}
        </button>
        <p className="text-[11px] leading-relaxed text-[#4F3D35]">{t('offlineDrafts.storageNotice')}</p>
      </form>

      <section className="max-w-4xl space-y-3" aria-labelledby="saved-drafts-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="saved-drafts-heading" className="text-base font-semibold text-[#241B17]">
            {t('offlineDrafts.savedDrafts')}
          </h2>
          <span className="text-[11px] text-[#4F3D35]">
            {isOnline ? t('offlineDrafts.onlineSync') : t('offlineDrafts.offlineStatus')}
          </span>
        </div>
        {loading ? (
          <div role="status" className="py-5 text-sm text-[#4F3D35]">{t('offlineDrafts.loading')}</div>
        ) : pageError && drafts.length === 0 ? (
          <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] p-4 text-xs text-[#7F1D1D] rounded-[2px]">{pageError}</div>
        ) : drafts.length === 0 ? (
          <div className="border border-[#CBB8A0] bg-[#F3ECE2] p-5 text-sm text-[#4F3D35] rounded-[2px]">
            {t('offlineDrafts.empty')} <Link to="/analyze" className="underline">{t('offlineDrafts.createReport')}</Link>.
          </div>
        ) : (
          <div className="divide-y divide-[#CBB8A0] border border-[#CBB8A0] bg-[#FAF6F0] rounded-[2px]">
            {drafts.map((draft) => (
              <article key={draft.id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#241B17]">
                      {syncing[draft.id] ? <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />}
                      {syncing[draft.id] ? t('offlineDrafts.synchronizing') : t('offlineDrafts.saved')}
                    </div>
                    <p className="mt-1 line-clamp-3 text-sm text-[#4F3D35]">
                      {draft.description || t('offlineDrafts.attachmentOnly')}
                    </p>
                    <p className="mt-1 text-[11px] text-[#4F3D35]">
                      {draft.reportedLocation || t('offlineDrafts.locationMissing')} · {t('offlineDrafts.reportedAt')} {new Date(draft.updatedAt).toLocaleString()} · {draft.attachments.length} {t('offlineDrafts.attachmentsCount')}
                    </p>
                    {draft.attachments.map((file) => (
                      <p key={`${draft.id}-${file.name}`} className="text-[11px] text-[#4F3D35]">{file.name}</p>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!isOnline || Boolean(syncing[draft.id])}
                      onClick={() => void syncDraft(draft)}
                      className={buttonClass}
                    >
                      {t('offlineDrafts.syncNow')}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(syncing[draft.id])}
                      onClick={() => void removeDraft(draft)}
                      className={secondaryButtonClass}
                      aria-label={t('offlineDrafts.deleteDraft')}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('offlineDrafts.delete')}
                    </button>
                  </div>
                </div>
                {syncErrors[draft.id] && (
                  <div role="alert" className="border border-[#7F1D1D] bg-[#FEF2F2] p-3 text-xs text-[#7F1D1D] rounded-[2px]">
                    {t('offlineDrafts.syncFailure')} {syncErrors[draft.id]}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
