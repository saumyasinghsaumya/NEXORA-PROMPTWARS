import multer from 'multer';
import { randomUUID } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { ServerConfig } from '../config.ts';

export const MAX_TOTAL_UPLOAD_BYTES = 35 * 1024 * 1024;

export function exceedsTotalUploadLimit(
  files: readonly Pick<Express.Multer.File, 'size'>[],
): boolean {
  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.size;
    if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) return true;
  }
  return false;
}

export function createUploadMiddleware(config: ServerConfig) {
  const maxFileBytes = Math.max(config.maxImageDocBytes, config.maxAudioBytes);
  const uploadDirectory = path.join(os.tmpdir(), 'lifebridge-uploads');
  fs.mkdirSync(uploadDirectory, { recursive: true });

  return multer({
    storage: multer.diskStorage({
      destination: uploadDirectory,
      filename: (_req, _file, callback) => {
        callback(null, randomUUID());
      },
    }),
    limits: {
      files: config.maxFilesPerRequest,
      fileSize: maxFileBytes,
      fieldSize: 32 * 1024,
    },
  });
}
