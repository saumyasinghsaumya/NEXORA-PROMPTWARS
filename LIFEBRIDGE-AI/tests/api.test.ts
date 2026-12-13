import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EmergencyAnalysis, IncidentReport } from '../shared/schemas';
import {
  analyzeIncidentWithProgress,
  ApiClientError,
  createIncidentReport,
  getIncidentReport,
  listIncidentReports,
  searchEmergencyResources,
} from '../src/lib/api';

const SAMPLE_ANALYSIS: EmergencyAnalysis = {
  detectedLanguage: 'English',
  outputLanguage: 'en',
  mainProblem: 'Road flooding near bridge',
  category: 'flood_natural_disaster',
  summary: 'Water level rising near bridge approach.',
  urgency: 'HIGH',
  urgencyRationale: 'Active flooding obstructing transit.',
  confidence: 78,
  confirmedFacts: ['Water rising near bridge'],
  observations: [],
  aiInterpretations: ['Potential road closure needed'],
  potentialRisks: ['Vehicle stalling'],
  unknownInformation: ['Exact water depth'],
  affectedPeople: ['Commuters'],
  location: { text: 'River Bridge', source: 'USER_SUPPLIED' },
  immediateActions: [],
  nextSteps: [],
  coordinationRequirements: [],
  followUpActions: [],
  requiredResources: ['Traffic police'],
  safetyWarnings: ['Avoid driving through floodwater'],
  requiresHumanVerification: true,
};

const SAMPLE_REPORT: IncidentReport = {
  id: 'SAH-20261213-ABC123',
  createdAt: '2026-12-13T10:00:00.000Z',
  outputLanguage: 'en',
  detectedLanguage: 'English',
  category: 'flood_natural_disaster',
  summary: SAMPLE_ANALYSIS.summary,
  reportedLocation: 'River Bridge',
  evidenceSummary: [{ kind: 'text', label: 'Written incident description (30 chars)' }],
  analysis: SAMPLE_ANALYSIS,
  recommendedResources: [],
  verificationSources: [],
  redactedForPublicShare: true,
  preliminaryNotice: 'Preliminary AI-assisted intelligence report.',
};

class MockXHR {
  static nextBehavior:
    | { type: 'success'; status: number; body: unknown }
    | { type: 'invalid-json'; status: number }
    | { type: 'network-error' }
    | { type: 'timeout' } = { type: 'success', status: 200, body: {} };

  status = 200;
  responseText = '';
  timeout = 0;
  upload = {
    onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null,
    onload: null as (() => void) | null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;

  open = vi.fn();
  send = vi.fn(() => {
    this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
    this.upload.onload?.();

    const behavior = MockXHR.nextBehavior;
    if (behavior.type === 'network-error') {
      this.onerror?.();
      return;
    }
    if (behavior.type === 'timeout') {
      this.ontimeout?.();
      return;
    }
    if (behavior.type === 'invalid-json') {
      this.status = behavior.status;
      this.responseText = 'not-json';
      this.onload?.();
      return;
    }
    this.status = behavior.status;
    this.responseText = JSON.stringify(behavior.body);
    this.onload?.();
  });
}

describe('API client response handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects successful responses that do not match the resource response schema', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ queryLocation: 'Test City' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(
      searchEmergencyResources({
        location: 'Test City',
        category: 'hospital',
        includeUnverifiedDirectory: true,
      }),
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      code: 'INVALID_SERVER_RESPONSE',
      status: 502,
    });
  });

  it('normalizes API error responses and preserves retryability', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'RATE_LIMIT_EXCEEDED',
              message: 'Please retry later.',
              retryable: true,
            },
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(
      searchEmergencyResources({
        location: 'Test City',
        category: 'hospital',
        includeUnverifiedDirectory: true,
      }),
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Please retry later.',
      status: 429,
      retryable: true,
    } satisfies Partial<ApiClientError>);
  });

  it('rejects malformed non-JSON fetch responses with INVALID_SERVER_RESPONSE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502 })),
    );

    await expect(listIncidentReports(1, 10)).rejects.toMatchObject({
      name: 'ApiClientError',
      code: 'INVALID_SERVER_RESPONSE',
      status: 502,
    });
  });

  it('creates, lists, and retrieves incident reports via fetch', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ report: SAMPLE_REPORT }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [SAMPLE_REPORT],
            page: 1,
            limit: 10,
            total: 1,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ report: SAMPLE_REPORT }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const created = await createIncidentReport({
      analysis: SAMPLE_ANALYSIS,
      reportedLocation: 'River Bridge',
      evidenceSummary: SAMPLE_REPORT.evidenceSummary,
      recommendedResources: [],
      redactSensitiveInfo: true,
    });
    expect(created.id).toBe(SAMPLE_REPORT.id);

    const listed = await listIncidentReports(1, 10);
    expect(listed.items).toHaveLength(1);
    expect(listed.total).toBe(1);

    const fetched = await getIncidentReport(SAMPLE_REPORT.id);
    expect(fetched.id).toBe(SAMPLE_REPORT.id);
  });

  it('tracks XHR upload progress and resolves valid analyze responses', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXHR);
    MockXHR.nextBehavior = {
      type: 'success',
      status: 200,
      body: {
        analysis: SAMPLE_ANALYSIS,
        evidenceSummary: SAMPLE_REPORT.evidenceSummary,
        resourceDiscovery: {
          queryLocation: 'River Bridge',
          queryCategory: 'all',
          verifiedResources: [],
          unverifiedDirectoryResources: [],
          noVerifiedLocalResults: true,
          notice: 'No verified local results.',
        },
      },
    };

    const progressValues: number[] = [];
    const onUploadComplete = vi.fn();

    const result = await analyzeIncidentWithProgress({
      description: 'Road flooding near bridge',
      reportedLocation: 'River Bridge',
      outputLanguage: 'en',
      files: [],
      onUploadProgress: (pct) => progressValues.push(pct),
      onUploadComplete,
    });

    expect(progressValues).toEqual([50, 100]);
    expect(onUploadComplete).toHaveBeenCalledTimes(1);
    expect(result.analysis.mainProblem).toBe('Road flooding near bridge');
  });

  it('normalizes XHR error, invalid JSON, network error, and timeout paths', async () => {
    vi.stubGlobal('XMLHttpRequest', MockXHR);

    MockXHR.nextBehavior = {
      type: 'success',
      status: 429,
      body: { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Slow down', retryable: true } },
    };
    await expect(
      analyzeIncidentWithProgress({
        description: 'test',
        reportedLocation: '',
        outputLanguage: 'en',
        files: [],
      }),
    ).rejects.toMatchObject({ code: 'RATE_LIMIT_EXCEEDED', status: 429, retryable: true });

    MockXHR.nextBehavior = { type: 'invalid-json', status: 502 };
    await expect(
      analyzeIncidentWithProgress({
        description: 'test',
        reportedLocation: '',
        outputLanguage: 'en',
        files: [],
      }),
    ).rejects.toMatchObject({ code: 'INVALID_SERVER_RESPONSE', status: 502 });

    MockXHR.nextBehavior = { type: 'network-error' };
    await expect(
      analyzeIncidentWithProgress({
        description: 'test',
        reportedLocation: '',
        outputLanguage: 'en',
        files: [],
      }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0, retryable: true });

    MockXHR.nextBehavior = { type: 'timeout' };
    await expect(
      analyzeIncidentWithProgress({
        description: 'test',
        reportedLocation: '',
        outputLanguage: 'en',
        files: [],
      }),
    ).rejects.toMatchObject({ code: 'TIMEOUT', status: 504, retryable: true });
  });
});
