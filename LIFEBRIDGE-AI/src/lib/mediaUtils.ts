export const MAX_IMAGE_DOC_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
export const MAX_ATTACHMENTS = 5;

const ALLOWED_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.wav',
  '.mp3',
  '.ogg',
  '.webm',
  '.m4a',
  '.aac',
  '.flac',
  '.pdf',
  '.txt',
  '.csv',
  '.md',
];

export const SUPPORTED_FILE_ACCEPT = ALLOWED_EXTENSIONS.join(',');

export function isSupportedFile(file: File): { valid: boolean; reason?: 'type' | 'size' } {
  const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
  const mime = (file.type || '').split(';')[0].trim().toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return { valid: false, reason: 'type' };
  }

  const isAudio = mime.startsWith('audio/') || ['.wav', '.mp3', '.ogg', '.webm', '.m4a', '.aac', '.flac'].includes(ext);
  const maxBytes = isAudio ? MAX_AUDIO_BYTES : MAX_IMAGE_DOC_BYTES;

  if (file.size > maxBytes || file.size === 0) {
    return { valid: false, reason: 'size' };
  }

  return { valid: true };
}

export async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') {
    return file;
  }

  // Only compress larger photos (> 750 KB) to preserve bandwidth on slow networks
  if (file.size <= 750 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1600;
      let { width, height } = img;

      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const ext = outputType === 'image/png' ? '.png' : '.jpg';
          resolve(new File([blob], `${baseName}${ext}`, { type: outputType }));
        },
        outputType,
        0.82,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getExtensionForAudioMime(mimeType: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('wav')) return '.wav';
  if (lower.includes('ogg')) return '.ogg';
  if (lower.includes('mp4') || lower.includes('m4a')) return '.m4a';
  if (lower.includes('mpeg') || lower.includes('mp3')) return '.mp3';
  return '.webm';
}
