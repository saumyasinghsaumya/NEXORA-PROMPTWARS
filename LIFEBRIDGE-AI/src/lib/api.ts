import { z } from 'zod';
import type {
  EmergencyAnalysis,
  EvidenceSummary,
  IncidentReport,
  LanguageCode,
  ResourceItem,
  ServiceCategory,
} from '../../shared/schemas';
import {
  EmergencyAnalysisSchema,
  EvidenceSummarySchema,
  IncidentReportSchema,
  ResourceItemSchema,
  ServiceCategorySchema,
} from '../../shared/schemas';

export interface ResourceSearchResponse {
  queryLocation: string;
  queryCategory: ServiceCategory | 'all';
  verifiedResources: ResourceItem[];
  unverifiedDirectoryResources: ResourceItem[];
  noVerifiedLocalResults: boolean;
  notice: string;
}

export interface AnalyzeResponse {
  analysis: EmergencyAnalysis;
  evidenceSummary: EvidenceSummary[];
  resourceDiscovery: ResourceSearchResponse;
}

export interface PaginatedReportsResponse {
  items: IncidentReport[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const ResourceSearchResponseSchema = z.object({
  queryLocation: z.string(),
  queryCategory: ServiceCategorySchema.or(z.literal('all')),
  verifiedResources: z.array(ResourceItemSchema),
  unverifiedDirectoryResources: z.array(ResourceItemSchema),
  noVerifiedLocalResults: z.boolean(),
  notice: z.string(),
});

const AnalyzeResponseSchema = z.object({
  analysis: EmergencyAnalysisSchema,
  evidenceSummary: z.array(EvidenceSummarySchema),
  resourceDiscovery: ResourceSearchResponseSchema,
});

const PaginatedReportsResponseSchema = z.object({
  items: z.array(IncidentReportSchema),
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
});

const ReportEnvelopeSchema = z.object({ report: IncidentReportSchema });

export class ApiClientError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status = 500, code = 'API_ERROR', retryable = false) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function getApiError(payload: unknown, status: number, fallbackMessage: string): ApiClientError {
  const error =
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof payload.error === 'object' &&
    payload.error !== null
      ? payload.error
      : null;
  const message =
    error && 'message' in error && typeof error.message === 'string'
      ? error.message
      : fallbackMessage;
  const code = error && 'code' in error && typeof error.code === 'string' ? error.code : 'API_ERROR';
  const retryable = error && 'retryable' in error && typeof error.retryable === 'boolean'
    ? error.retryable
    : false;
  return new ApiClientError(message, status, code, retryable);
}

function parseSuccessfulPayload<T>(
  payload: unknown,
  status: number,
  schema: z.ZodType<T>,
  fallbackMessage: string,
): T {
  if (status < 200 || status >= 300) {
    throw getApiError(payload, status, fallbackMessage);
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiClientError('Invalid server response.', 502, 'INVALID_SERVER_RESPONSE');
  }
  return parsed.data;
}

async function parseResponse<T>(
  response: Response,
  schema: z.ZodType<T>,
  fallbackMessage: string,
): Promise<T> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError(
      'Invalid server response.',
      response.status || 502,
      'INVALID_SERVER_RESPONSE',
    );
  }
  return parseSuccessfulPayload(payload, response.status, schema, fallbackMessage);
}

export function analyzeIncidentWithProgress(params: {
  description: string;
  reportedLocation: string;
  outputLanguage: LanguageCode;
  outputLocale?: string;
  files: File[];
  onUploadProgress?: (percent: number) => void;
  onUploadComplete?: () => void;
}): Promise<AnalyzeResponse> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('description', params.description);
    formData.append('reportedLocation', params.reportedLocation);
    formData.append('outputLanguage', params.outputLanguage);
    formData.append('outputLocale', params.outputLocale || params.outputLanguage);

    for (const file of params.files) {
      formData.append('attachments', file);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/analyze', true);
    xhr.timeout = 55000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onUploadProgress) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        params.onUploadProgress(pct);
      }
    };

    xhr.upload.onload = () => {
      params.onUploadProgress?.(100);
      params.onUploadComplete?.();
    };

    xhr.onload = () => {
      let payload: unknown;
      try {
        payload = JSON.parse(xhr.responseText || '{}');
      } catch {
        reject(
          new ApiClientError(
            'Invalid server response.',
            xhr.status || 502,
            'INVALID_SERVER_RESPONSE',
          ),
        );
        return;
      }

      try {
        resolve(
          parseSuccessfulPayload(
            payload,
            xhr.status,
            AnalyzeResponseSchema,
            `Request failed with HTTP ${xhr.status}`,
          ),
        );
      } catch (error) {
        reject(
          error instanceof ApiClientError
            ? error
            : new ApiClientError('Invalid server response.', 502, 'INVALID_SERVER_RESPONSE'),
        );
      }
    };

    xhr.onerror = () => {
      reject(new ApiClientError('Network error while contacting server.', 0, 'NETWORK_ERROR', true));
    };

    xhr.ontimeout = () => {
      reject(new ApiClientError('Request timed out. Please retry.', 504, 'TIMEOUT', true));
    };

    xhr.send(formData);
  });
}

export async function searchEmergencyResources(params: {
  location: string;
  category: ServiceCategory | 'all';
  includeUnverifiedDirectory: boolean;
}): Promise<ResourceSearchResponse> {
  const response = await fetch('/api/resources/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseResponse(response, ResourceSearchResponseSchema, 'Failed to search emergency resources.');
}

export async function createIncidentReport(params: {
  analysis: EmergencyAnalysis;
  reportedLocation: string | null;
  evidenceSummary: EvidenceSummary[];
  recommendedResources: ResourceItem[];
  redactSensitiveInfo?: boolean;
  clientSubmissionId?: string;
}): Promise<IncidentReport> {
  const response = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseResponse(response, ReportEnvelopeSchema, 'Failed to save incident report.').then(
    ({ report }) => report,
  );
}

export async function listIncidentReports(page = 1, limit = 10): Promise<PaginatedReportsResponse> {
  const response = await fetch(`/api/reports?page=${page}&limit=${limit}`);
  return parseResponse(response, PaginatedReportsResponseSchema, 'Failed to load incident reports.');
}

export async function getIncidentReport(id: string): Promise<IncidentReport> {
  const response = await fetch(`/api/reports/${encodeURIComponent(id)}`);
  return parseResponse(response, ReportEnvelopeSchema, 'Incident report not found.').then(
    ({ report }) => report,
  );
}
