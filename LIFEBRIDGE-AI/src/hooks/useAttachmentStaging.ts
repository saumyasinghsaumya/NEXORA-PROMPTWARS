import { useCallback, useEffect, useRef, useState } from 'react';
import {
  compressImageIfNeeded,
  isSupportedFile,
  MAX_ATTACHMENTS,
} from '../lib/mediaUtils';

export interface StagedAttachment {
  id: string;
  file: File;
  kind: 'image' | 'audio' | 'document';
  previewUrl?: string;
}

type AttachmentError =
  | 'workspace.errors.tooManyFiles'
  | 'workspace.errors.fileTooLarge'
  | 'workspace.errors.invalidType'
  | 'workspace.errors.generic';

function revokePreviews(items: StagedAttachment[]): void {
  for (const item of items) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }
}

export function useAttachmentStaging(onError: (code: AttachmentError | null) => void) {
  const [attachments, setAttachments] = useState<StagedAttachment[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const attachmentsRef = useRef<StagedAttachment[]>([]);
  const pendingCountRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(
    () => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
        revokePreviews(attachmentsRef.current);
      };
    },
    [],
  );

  const addFiles = useCallback(
    async (incoming: FileList | File[]) => {
      onError(null);
      const incomingArray = Array.from(incoming);
      if (attachmentsRef.current.length + pendingCountRef.current + incomingArray.length > MAX_ATTACHMENTS) {
        onError('workspace.errors.tooManyFiles');
        return;
      }

      pendingCountRef.current += incomingArray.length;
      setIsCompressing(true);
      const nextItems: StagedAttachment[] = [];

      try {
        for (const rawFile of incomingArray) {
          const check = isSupportedFile(rawFile);
          if (!check.valid) {
            onError(
              check.reason === 'size'
                ? 'workspace.errors.fileTooLarge'
                : 'workspace.errors.invalidType',
            );
            continue;
          }

          const processed = await compressImageIfNeeded(rawFile);
          if (!mountedRef.current) {
            revokePreviews(nextItems);
            return;
          }
          const mime = processed.type.toLowerCase();
          const kind: StagedAttachment['kind'] = mime.startsWith('image/')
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

        if (nextItems.length > 0 && mountedRef.current) {
          const updated = [...attachmentsRef.current, ...nextItems];
          attachmentsRef.current = updated;
          setAttachments(updated);
        }
      } catch {
        revokePreviews(nextItems);
        if (mountedRef.current) onError('workspace.errors.generic');
      } finally {
        pendingCountRef.current -= incomingArray.length;
        if (mountedRef.current) setIsCompressing(pendingCountRef.current > 0);
      }
    },
    [onError],
  );

  const removeAttachment = useCallback((id: string) => {
    const target = attachmentsRef.current.find((item) => item.id === id);
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    const updated = attachmentsRef.current.filter((item) => item.id !== id);
    attachmentsRef.current = updated;
    setAttachments(updated);
  }, []);

  const replaceAttachments = useCallback((file: File, kind: StagedAttachment['kind']) => {
    const previewUrl =
      kind === 'image' || kind === 'audio' ? URL.createObjectURL(file) : undefined;
    const updated: StagedAttachment[] = [
      {
        id: `demo-${Date.now()}`,
        file,
        kind,
        previewUrl,
      },
    ];
    revokePreviews(attachmentsRef.current);
    attachmentsRef.current = updated;
    setAttachments(updated);
  }, []);

  const clearAttachments = useCallback(() => {
    revokePreviews(attachmentsRef.current);
    attachmentsRef.current = [];
    setAttachments([]);
  }, []);

  return {
    attachments,
    isCompressing,
    addFiles,
    removeAttachment,
    replaceAttachments,
    clearAttachments,
  };
}
