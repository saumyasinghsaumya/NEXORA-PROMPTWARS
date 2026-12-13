import { Router } from 'express';
import fs from 'fs/promises';
import multer from 'multer';
import { z } from 'zod';
import { LanguageCodeSchema } from '../../shared/schemas.ts';
import type { ServerConfig } from '../config.ts';
import {
  createUploadMiddleware,
  exceedsTotalUploadLimit,
  MAX_TOTAL_UPLOAD_BYTES,
} from '../middleware/upload.ts';
import { AIServiceError, type EmergencyAIService } from '../services/aiService.ts';
import {
  buildMultimodalParts,
  FileValidationError,
  validateUploadedFile,
  type ValidatedAttachment,
} from '../services/fileProcessor.ts';
import type { ResourceDiscoveryService } from '../services/resourceService.ts';

const AnalyzeBodySchema = z.object({
  description: z.string().max(8000).optional().default(''),
  reportedLocation: z.string().max(240).optional().default(''),
  outputLanguage: LanguageCodeSchema.optional().default('en'),
  outputLocale: z.string().max(24).optional(),
});

export function createAnalyzeRouter(deps: {
  config: ServerConfig;
  aiService: EmergencyAIService;
  resourceService: ResourceDiscoveryService;
}) {
  const router = Router();
  const upload = createUploadMiddleware(deps.config);

  router.post(
    '/',
    (req, res, next) => {
      // Allow both multipart/form-data and application/json seamlessly
      if (req.is('multipart/form-data')) {
        const contentLength = Number(req.headers['content-length'] || 0);
        if (contentLength > MAX_TOTAL_UPLOAD_BYTES) {
          res.status(413).json({
            error: {
              code: 'TOTAL_UPLOAD_TOO_LARGE',
              message: 'The combined attachment size exceeds the 35 MB request limit.',
            },
          });
          return;
        }
        upload.array('attachments', deps.config.maxFilesPerRequest)(req, res, (err) => {
          const uploadedFiles = Array.isArray(req.files)
            ? (req.files as Express.Multer.File[])
            : [];
          const removeUploadedFiles = async () => {
            await Promise.all(
              uploadedFiles
                .filter((file) => Boolean(file.path))
                .map(async (file) => {
                  try {
                    await fs.unlink(file.path);
                  } catch (cleanupError) {
                    if (
                      !(cleanupError instanceof Error) ||
                      !('code' in cleanupError) ||
                      cleanupError.code !== 'ENOENT'
                    ) {
                      throw cleanupError;
                    }
                  }
                }),
            );
          };

          if (err instanceof multer.MulterError) {
            void removeUploadedFiles()
              .then(() => {
                if (err.code === 'LIMIT_FILE_SIZE') {
                  res.status(413).json({
                    error: {
                      code: 'FILE_TOO_LARGE',
                      message:
                        'One or more uploaded attachments exceed the maximum allowed file size.',
                    },
                  });
                  return;
                }
                if (err.code === 'LIMIT_FILE_COUNT') {
                  res.status(400).json({
                    error: {
                      code: 'TOO_MANY_FILES',
                      message: `Maximum ${deps.config.maxFilesPerRequest} attachments are allowed per analysis.`,
                    },
                  });
                  return;
                }
                res.status(400).json({
                  error: {
                    code: 'UPLOAD_ERROR',
                    message: 'Invalid multipart upload request.',
                  },
                });
              })
              .catch(next);
            return;
          }
          if (err) {
            void removeUploadedFiles().then(() => next(err)).catch(next);
            return;
          }
          if (exceedsTotalUploadLimit(uploadedFiles)) {
            void removeUploadedFiles()
              .then(() => {
                res.status(413).json({
                  error: {
                    code: 'TOTAL_UPLOAD_TOO_LARGE',
                    message: 'The combined attachment size exceeds the 35 MB request limit.',
                  },
                });
              })
              .catch(next);
            return;
          }
          next();
        });
      } else {
        next();
      }
    },
    async (req, res, next) => {
      const uploadedFiles = Array.isArray(req.files)
        ? (req.files as Express.Multer.File[])
        : [];
      try {
        const parsedBody = AnalyzeBodySchema.safeParse(req.body || {});
        if (!parsedBody.success) {
          res.status(400).json({
            error: {
              code: 'INVALID_REQUEST_BODY',
              message: 'Analysis request fields failed validation.',
            },
          });
          return;
        }

        const { description, reportedLocation, outputLanguage, outputLocale } = parsedBody.data;
        if (!description.trim() && uploadedFiles.length === 0) {
          res.status(400).json({
            error: {
              code: 'EMPTY_INPUT',
              message:
                'Provide an incident description or attach at least one supported image, audio recording, or document.',
            },
          });
          return;
        }

        const validatedAttachments: ValidatedAttachment[] = [];
        for (const file of uploadedFiles) {
          const buffer = file.path ? await fs.readFile(file.path) : file.buffer;
          const validated = validateUploadedFile({ ...file, buffer }, {
            maxImageDocBytes: deps.config.maxImageDocBytes,
            maxAudioBytes: deps.config.maxAudioBytes,
          });
          validatedAttachments.push(validated);
        }

        const attachmentParts = buildMultimodalParts(validatedAttachments);

        const analysis = await deps.aiService.analyzeSituation({
          description,
          reportedLocation,
          outputLanguage,
          outputLocale,
          attachmentParts,
          hasAttachments: validatedAttachments.length > 0,
        });

        const effectiveLocation = reportedLocation.trim() || analysis.location?.text || '';
        const resourceDiscovery = await deps.resourceService.searchResources({
          location: effectiveLocation,
          category: 'all',
          includeUnverifiedDirectory: true,
        });

        const evidenceSummary = [
          ...(description.trim()
            ? [
                {
                  kind: 'text' as const,
                  label: `Written incident description (${description.trim().length} chars)`,
                },
              ]
            : []),
          ...validatedAttachments.map((att) => ({
            kind: att.kind,
            label: att.originalName,
            mimeType: att.mimeType,
            sizeBytes: att.sizeBytes,
          })),
        ];

        res.json({
          analysis,
          evidenceSummary,
          resourceDiscovery,
        });
      } catch (err) {
        if (err instanceof FileValidationError) {
          res.status(err.statusCode).json({
            error: {
              code: err.code,
              message: err.message,
            },
          });
          return;
        }
        if (err instanceof AIServiceError) {
          res.status(err.statusCode).json({
            error: {
              code: err.code,
              message: err.message,
              retryable: err.retryable,
            },
          });
          return;
        }
        next(err);
      } finally {
        await Promise.all(
          uploadedFiles
            .filter((file) => Boolean(file.path))
            .map((file) => fs.unlink(file.path).catch(() => undefined)),
        );
      }
    },
  );

  return router;
}
