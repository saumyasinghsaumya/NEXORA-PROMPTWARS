import { FileText, Mic, Paperclip, Square, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StagedAttachment } from '../hooks/useAttachmentStaging';
import { formatBytes } from '../lib/mediaUtils';

interface AttachmentDropzoneProps {
  attachments: StagedAttachment[];
  isBusy: boolean;
  isCompressing: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  onAddFiles: (files: FileList | File[]) => Promise<void>;
  onRemoveAttachment: (id: string) => void;
  onStartRecording: () => Promise<void>;
  onStopRecording: () => void;
}

export function AttachmentDropzone({
  attachments,
  isBusy,
  isCompressing,
  isRecording,
  recordingSeconds,
  onAddFiles,
  onRemoveAttachment,
  onStartRecording,
  onStopRecording,
}: AttachmentDropzoneProps) {
  const { t, i18n } = useTranslation(['analyze']);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const numberFmt = new Intl.NumberFormat(i18n.language);

  return (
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
            void onAddFiles(e.dataTransfer.files);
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
                  void onAddFiles(e.target.files);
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
                onClick={() => void onStartRecording()}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#FAF6F0] text-[#241B17] border border-[#4F3D35] rounded-[2px] hover:bg-[#F6D579] transition-colors whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('analyze:workspace.recordAudio')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopRecording}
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
                  onClick={() => onRemoveAttachment(att.id)}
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
  );
}
