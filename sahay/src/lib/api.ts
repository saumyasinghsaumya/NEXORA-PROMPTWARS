import type {
  EmergencyAnalysis,
  EvidenceSummary,
  IncidentReport,
  LanguageCode,
  ResourceItem,
  ServiceCategory,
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
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(json as AnalyzeResponse);
        } else {
          const errObj = json?.error || {};
          reject(
            new ApiClientError(
              errObj.message || `Request failed with HTTP ${xhr.status}`,
              xhr.status,
              errObj.code || 'API_ERROR',
              Boolean(errObj.retryable),
            ),
          );
        }
      } catch {
        reject(new ApiClientError('Invalid server response.', xhr.status || 500));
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
  const data = await response.json();
  if (!response.ok) {
    throw new ApiClientError(
      data?.error?.message || 'Failed to search emergency resources.',
      response.status,
      data?.error?.code,
    );
  }
  return data as ResourceSearchResponse;
}

export async function createIncidentReport(params: {
  analysis: EmergencyAnalysis;
  reportedLocation: string | null;
  evidenceSummary: EvidenceSummary[];
  recommendedResources: ResourceItem[];
  redactSensitiveInfo?: boolean;
}): Promise<IncidentReport> {
  const response = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new ApiClientError(
      data?.error?.message || 'Failed to save incident report.',
      response.status,
      data?.error?.code,
    );
  }
  return data.report as IncidentReport;
}

export async function listIncidentReports(page = 1, limit = 10): Promise<PaginatedReportsResponse> {
  const response = await fetch(`/api/reports?page=${page}&limit=${limit}`);
  const data = await response.json();
  if (!response.ok) {
    throw new ApiClientError(
      data?.error?.message || 'Failed to load incident reports.',
      response.status,
      data?.error?.code,
    );
  }
  return data as PaginatedReportsResponse;
}

export async function getIncidentReport(id: string): Promise<IncidentReport> {
  const response = await fetch(`/api/reports/${encodeURIComponent(id)}`);
  const data = await response.json();
  if (!response.ok) {
    throw new ApiClientError(
      data?.error?.message || 'Incident report not found.',
      response.status,
      data?.error?.code,
    );
  }
  return data.report as IncidentReport;
}
