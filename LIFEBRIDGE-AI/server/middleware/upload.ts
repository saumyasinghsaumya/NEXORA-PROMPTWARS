import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { ServerConfig } from '../config.ts';

export const MAX_TOTAL_UPLOAD_BYTES = 35 * 1024 * 1024;

export function createUploadMiddleware(config: ServerConfig) {
  const maxFileBytes = Math.max(config.maxImageDocBytes, config.maxAudioBytes);
  const uploadDirectory = path.join(os.tmpdir(), 'lifebridge-uploads');
  fs.mkdirSync(uploadDirectory, { recursive: true });

  return multer({
    storage: multer.diskStorage({
      destination: uploadDirectory,
      filename: (_req, file, callback) => {
        const uniqueName = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}-${file.originalname}`;
        callback(null, uniqueName);
      },
    }),
    limits: {
      files: config.maxFilesPerRequest,
      fileSize: maxFileBytes,
      fieldSize: 32 * 1024,
    },
  });
}
