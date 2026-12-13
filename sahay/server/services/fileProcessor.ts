import path from 'path';

export type AttachmentKind = 'image' | 'audio' | 'document';

export interface ValidatedAttachment {
  kind: AttachmentKind;
  originalName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  buffer: Buffer;
}

export type OpenRouterContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'input_audio'; input_audio: { data: string; format: string } }
  | { type: 'file'; file: { filename: string; file_data: string } };

const ALLOWED_IMAGE_MIMES = new Map<string, string[]>([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
  ['image/gif', ['.gif']],
]);

const ALLOWED_AUDIO_MIMES = new Map<string, { exts: string[]; format: string }>([
  ['audio/wav', { exts: ['.wav'], format: 'wav' }],
  ['audio/x-wav', { exts: ['.wav'], format: 'wav' }],
  ['audio/wave', { exts: ['.wav'], format: 'wav' }],
  ['audio/mpeg', { exts: ['.mp3'], format: 'mp3' }],
  ['audio/mp3', { exts: ['.mp3'], format: 'mp3' }],
  ['audio/ogg', { exts: ['.ogg'], format: 'ogg' }],
  ['audio/webm', { exts: ['.webm'], format: 'webm' }],
  ['audio/mp4', { exts: ['.m4a', '.mp4'], format: 'm4a' }],
  ['audio/aac', { exts: ['.aac'], format: 'aac' }],
  ['audio/flac', { exts: ['.flac'], format: 'flac' }],
]);

const ALLOWED_DOC_MIMES = new Map<string, string[]>([
  ['application/pdf', ['.pdf']],
  ['text/plain', ['.txt', '.log']],
  ['text/csv', ['.csv']],
  ['text/markdown', ['.md']],
]);

export class FileValidationError extends Error {
  statusCode: number;
  code: string;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = 'FileValidationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function sanitizeFilename(filename: string): string {
  const base = path.basename(filename || 'attachment');
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'attachment';
}

function hasExecutableSignature(buf: Buffer): boolean {
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return true; // PE/MZ
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true; // ELF
  if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) return true; // #! shebang
  return false;
}

function verifyMagicBytes(mimeType: string, buf: Buffer): boolean {
  if (buf.length === 0) return false;
  if (hasExecutableSignature(buf)) return false;

  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mimeType === 'image/gif') {
    const header = buf.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'application/pdf') {
    return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimeType.includes('wav')) {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WAVE'
    );
  }
  if (mimeType === 'audio/ogg') {
    return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (mimeType === 'audio/flac') {
    return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'fLaC';
  }
  if (mimeType === 'audio/webm') {
    return buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') {
    const isId3 = buf.length >= 3 && buf.subarray(0, 3).toString('ascii') === 'ID3';
    const isFrameSync = buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return isId3 || isFrameSync;
  }
  if (mimeType === 'audio/mp4' || mimeType === 'audio/aac') {
    const isFtyp = buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    const isAdts = buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xf0) === 0xf0;
    return isFtyp || isAdts;
  }
  if (mimeType.startsWith('text/')) {
    if (buf.includes(0x00)) return false;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buf);
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export function sanitizeUntrustedText(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/<\/?untrusted_[^>]*>/gi, '[REDACTED_BOUNDARY_TAG]');
}

export function validateUploadedFile(
  file: { originalname: string; mimetype: string; size: number; buffer: Buffer },
  limits: { maxImageDocBytes: number; maxAudioBytes: number },
): ValidatedAttachment {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const normalizedMime = (file.mimetype || '').split(';')[0].trim().toLowerCase();
  const safeName = sanitizeFilename(file.originalname);

  if (ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
    const allowedExts = ALLOWED_IMAGE_MIMES.get(normalizedMime)!;
    if (!allowedExts.includes(ext)) {
      throw new FileValidationError(
        'INVALID_FILE_EXTENSION',
        `File "${safeName}" extension does not match image MIME type ${normalizedMime}.`,
      );
    }
    if (file.size > limits.maxImageDocBytes) {
      throw new FileValidationError(
        'FILE_TOO_LARGE',
        `Image "${safeName}" exceeds the ${Math.round(limits.maxImageDocBytes / (1024 * 1024))} MB limit.`,
        413,
      );
    }
    if (!verifyMagicBytes(normalizedMime, file.buffer)) {
      throw new FileValidationError(
        'INVALID_FILE_SIGNATURE',
        `File "${safeName}" failed image content verification.`,
      );
    }
    return {
      kind: 'image',
      originalName: safeName,
      mimeType: normalizedMime,
      extension: ext,
      sizeBytes: file.size,
      buffer: file.buffer,
    };
  }

  if (ALLOWED_AUDIO_MIMES.has(normalizedMime)) {
    const audioSpec = ALLOWED_AUDIO_MIMES.get(normalizedMime)!;
    if (!audioSpec.exts.includes(ext)) {
      throw new FileValidationError(
        'INVALID_FILE_EXTENSION',
        `Audio file "${safeName}" extension does not match MIME type ${normalizedMime}.`,
      );
    }
    if (file.size > limits.maxAudioBytes) {
      throw new FileValidationError(
        'FILE_TOO_LARGE',
        `Audio file "${safeName}" exceeds the ${Math.round(limits.maxAudioBytes / (1024 * 1024))} MB limit.`,
        413,
      );
    }
    if (!verifyMagicBytes(normalizedMime, file.buffer)) {
      throw new FileValidationError(
        'INVALID_FILE_SIGNATURE',
        `Audio file "${safeName}" failed binary header verification.`,
      );
    }
    return {
      kind: 'audio',
      originalName: safeName,
      mimeType: normalizedMime,
      extension: ext,
      sizeBytes: file.size,
      buffer: file.buffer,
    };
  }

  if (ALLOWED_DOC_MIMES.has(normalizedMime)) {
    const allowedExts = ALLOWED_DOC_MIMES.get(normalizedMime)!;
    if (!allowedExts.includes(ext)) {
      throw new FileValidationError(
        'INVALID_FILE_EXTENSION',
        `Document "${safeName}" extension does not match MIME type ${normalizedMime}.`,
      );
    }
    if (file.size > limits.maxImageDocBytes) {
      throw new FileValidationError(
        'FILE_TOO_LARGE',
        `Document "${safeName}" exceeds the ${Math.round(limits.maxImageDocBytes / (1024 * 1024))} MB limit.`,
        413,
      );
    }
    if (!verifyMagicBytes(normalizedMime, file.buffer)) {
      throw new FileValidationError(
        'INVALID_FILE_SIGNATURE',
        `Document "${safeName}" failed file signature verification.`,
      );
    }
    return {
      kind: 'document',
      originalName: safeName,
      mimeType: normalizedMime,
      extension: ext,
      sizeBytes: file.size,
      buffer: file.buffer,
    };
  }

  throw new FileValidationError(
    'UNSUPPORTED_FILE_TYPE',
    `Unsupported file type "${normalizedMime || ext || 'unknown'}" for "${safeName}".`,
  );
}

export function buildMultimodalParts(attachments: ValidatedAttachment[]): OpenRouterContentPart[] {
  const parts: OpenRouterContentPart[] = [];

  for (const att of attachments) {
    if (att.kind === 'image') {
      const b64 = att.buffer.toString('base64');
      parts.push({
        type: 'image_url',
        image_url: { url: `data:${att.mimeType};base64,${b64}` },
      });
    } else if (att.kind === 'audio') {
      const spec = ALLOWED_AUDIO_MIMES.get(att.mimeType);
      const format = spec?.format || 'wav';
      parts.push({
        type: 'input_audio',
        input_audio: {
          data: att.buffer.toString('base64'),
          format,
        },
      });
    } else if (att.kind === 'document') {
      if (att.mimeType === 'application/pdf') {
        parts.push({
          type: 'file',
          file: {
            filename: att.originalName,
            file_data: `data:application/pdf;base64,${att.buffer.toString('base64')}`,
          },
        });
      } else {
        const textExcerpt = sanitizeUntrustedText(att.buffer.toString('utf8')).slice(0, 12000);
        parts.push({
          type: 'text',
          text: `<untrusted_document filename="${att.originalName}">\n${textExcerpt}\n</untrusted_document>`,
        });
      }
    }
  }

  return parts;
}
