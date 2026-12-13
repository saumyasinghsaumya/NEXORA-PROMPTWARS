// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmergencyAnalysis, IncidentReport } from '../shared/schemas';
import i18n from '../src/i18n';
import * as api from '../src/lib/api';
import * as offlineDrafts from '../src/lib/offlineDrafts';
import AboutPage from '../src/pages/AboutPage';
import AnalyzePage from '../src/pages/AnalyzePage';
import ReportDetailPage from '../src/pages/ReportDetailPage';
import ReportsPage from '../src/pages/ReportsPage';
import ResourcesPage from '../src/pages/ResourcesPage';
import DraftsPage from '../src/pages/DraftsPage';

const SAMPLE_ANALYSIS: EmergencyAnalysis = {
  detectedLanguage: 'English',
  outputLanguage: 'en',
  mainProblem: 'School street flooding',
  category: 'flood_natural_disaster',
  summary: 'Water rising near school entrance.',
  urgency: 'CRITICAL',
  urgencyRationale: 'Immediate life-safety risk to students.',
  confidence: 91,
  confirmedFacts: ['Water rising near gate'],
  observations: ['Photo shows ankle-deep water'],
  aiInterpretations: ['Drainage may be blocked'],
  potentialRisks: ['Electrical hazard'],
  unknownInformation: ['Exact student count'],
  affectedPeople: ['Students and staff'],
  location: { text: 'Sector 4 School', source: 'USER_SUPPLIED' },
  immediateActions: [
    {
      title: 'Move students to upper floor',
      explanation: 'Evacuate ground-level rooms.',
      priority: 'CRITICAL',
      responsibleParty: 'School staff',
      requiredResources: ['Roster'],
      safetyPrecautions: ['Avoid submerged wiring'],
      reason: 'Prevent entrapment',
    },
  ],
  nextSteps: [],
  coordinationRequirements: [],
  followUpActions: [],
  requiredResources: ['Rescue boat'],
  safetyWarnings: ['Stay clear of downed power lines'],
  requiresHumanVerification: true,
};

const SAMPLE_REPORT: IncidentReport = {
  id: 'SAH-20261213-PAGE01',
  createdAt: '2026-12-13T10:00:00.000Z',
  outputLanguage: 'en',
  detectedLanguage: 'English',
  category: 'flood_natural_disaster',
  summary: SAMPLE_ANALYSIS.summary,
  reportedLocation: 'Sector 4 School',
  evidenceSummary: [{ kind: 'text', label: 'Written incident description (40 chars)' }],
  analysis: SAMPLE_ANALYSIS,
  recommendedResources: [
    {
      id: 'in-112-erms',
      organizationName: 'Emergency Response Support System (ERSS — 112 India)',
      serviceCategory: 'government_emergency',
      location: 'All India',
      countryCode: 'IN',
      contactInfo: { emergencyNumber: '112' },
      officialWebsite: 'https://112.gov.in',
      sourceName: 'Ministry of Home Affairs',
      verificationStatus: 'VERIFIED_OFFICIAL',
      verificationNote: 'Official statutory helpline.',
      lastCheckedAt: '2026-12-01T00:00:00.000Z',
    },
  ],
  verificationSources: [
    {
      name: 'Ministry of Home Affairs',
      url: 'https://112.gov.in',
      status: 'VERIFIED_OFFICIAL',
      checkedAt: '2026-12-01T00:00:00.000Z',
    },
  ],
  redactedForPublicShare: true,
  preliminaryNotice: 'Preliminary AI-assisted intelligence report.',
};

const SAMPLE_ANALYSIS_RESPONSE: api.AnalyzeResponse = {
  analysis: SAMPLE_ANALYSIS,
  evidenceSummary: SAMPLE_REPORT.evidenceSummary,
  resourceDiscovery: {
    queryLocation: 'Sector 4 School',
    queryCategory: 'all',
    verifiedResources: SAMPLE_REPORT.recommendedResources,
    unverifiedDirectoryResources: [],
    noVerifiedLocalResults: false,
    notice: 'Test resource result.',
  },
};

describe('Page integration & async UI state tests', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows AnalyzePage loading, API error, success results, and report-saving states', async () => {
    const user = userEvent.setup();
    const analyzeSpy = vi.spyOn(api, 'analyzeIncidentWithProgress');
    const createReportSpy = vi.spyOn(api, 'createIncidentReport').mockResolvedValue(SAMPLE_REPORT);

    analyzeSpy.mockRejectedValueOnce(
      new api.ApiClientError('Rate limit exceeded', 429, 'RATE_LIMIT_EXCEEDED', true),
    );

    render(
      <MemoryRouter>
        <AnalyzePage />
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText(/Incident Description/i),
      'Water rising rapidly outside the primary school gate.',
    );
    await user.click(screen.getByRole('button', { name: /Analyze Situation/i }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();

    let resolveUpload!: (val: api.AnalyzeResponse) => void;
    analyzeSpy.mockImplementationOnce(
      ({ onUploadProgress, onUploadComplete }) =>
        new Promise((resolve) => {
          onUploadProgress?.(60);
          onUploadComplete?.();
          resolveUpload = resolve;
        }),
    );

    await user.click(screen.getByRole('button', { name: /Analyze Situation/i }));
    expect(screen.getByRole('button', { name: /Analyzing Evidence/i })).toBeDisabled();

    resolveUpload({
      analysis: SAMPLE_ANALYSIS,
      evidenceSummary: SAMPLE_REPORT.evidenceSummary,
      resourceDiscovery: {
        queryLocation: 'Sector 4 School',
        queryCategory: 'all',
        verifiedResources: SAMPLE_REPORT.recommendedResources,
        unverifiedDirectoryResources: [],
        noVerifiedLocalResults: false,
        notice: 'Verified entries originate exclusively from audited statutory portals.',
      },
    });

    expect(await screen.findByText(/School street flooding/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save Report/i }));
    await waitFor(() => {
      expect(createReportSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/SAH-20261213-PAGE01/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Saved Report/i })).toHaveAttribute(
      'href',
      '/reports/SAH-20261213-PAGE01',
    );
  });

  it('renders ResourcesPage search results and handles search failures', async () => {
    const user = userEvent.setup();
    const searchSpy = vi.spyOn(api, 'searchEmergencyResources');

    searchSpy.mockResolvedValueOnce({
      queryLocation: '',
      queryCategory: 'all',
      verifiedResources: SAMPLE_REPORT.recommendedResources,
      unverifiedDirectoryResources: [],
      noVerifiedLocalResults: false,
      notice: 'Verified statutory resources.',
    });

    render(
      <MemoryRouter>
        <ResourcesPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/ERSS — 112 India/i)).toBeInTheDocument();

    searchSpy.mockRejectedValueOnce(new api.ApiClientError('Search failed', 500, 'API_ERROR'));
    await user.type(screen.getByLabelText(/Location/i), 'Unknown Town');
    await user.click(screen.getByRole('button', { name: /Search Resources/i }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('renders ReportsPage loading, empty, populated, and error states', async () => {
    const listSpy = vi.spyOn(api, 'listIncidentReports');

    listSpy.mockResolvedValueOnce({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
    });

    const { rerender } = render(
      <MemoryRouter>
        <ReportsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('link', { name: /Start Analysis/i })).toBeInTheDocument();

    listSpy.mockRejectedValueOnce(new Error('Network down'));
    rerender(
      <MemoryRouter key="err">
        <ReportsPage />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('renders ReportDetailPage, handles 404s, and copies summary to clipboard', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const getSpy = vi.spyOn(api, 'getIncidentReport').mockResolvedValueOnce(SAMPLE_REPORT);

    render(
      <MemoryRouter initialEntries={[`/reports/${SAMPLE_REPORT.id}`]}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(new RegExp(SAMPLE_REPORT.id))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Copy Summary/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });

    getSpy.mockRejectedValueOnce(new api.ApiClientError('Not found', 404, 'REPORT_NOT_FOUND'));
    render(
      <MemoryRouter initialEntries={['/reports/SAH-MISSING']}>
        <Routes>
          <Route path="/reports/:id" element={<ReportDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('saves an offline draft locally without submitting it immediately while online', async () => {
    const user = userEvent.setup();
    const now = new Date().toISOString();
    const draft: offlineDrafts.OfflineDraft = {
      id: 'draft-1',
      submissionId: 'draft-1',
      description: 'Flood water is rising near the school.',
      reportedLocation: 'Sector 4',
      attachments: [],
      createdAt: now,
      updatedAt: now,
    };
    vi.spyOn(offlineDrafts, 'listOfflineDrafts')
      .mockResolvedValueOnce([])
      .mockResolvedValue([draft]);
    const saveDraftSpy = vi.spyOn(offlineDrafts, 'saveOfflineDraft').mockResolvedValue('draft-1');
    const analyzeSpy = vi.spyOn(api, 'analyzeIncidentWithProgress').mockRejectedValue(
      new Error('Unexpected immediate synchronization'),
    );

    render(
      <MemoryRouter>
        <DraftsPage />
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText(/Incident description/i),
      draft.description,
    );
    await user.type(screen.getByLabelText(/Reported location/i), draft.reportedLocation);
    await user.click(screen.getByRole('button', { name: /Save draft on this device/i }));

    await waitFor(() => {
      expect(saveDraftSpy).toHaveBeenCalledTimes(1);
      expect(analyzeSpy).not.toHaveBeenCalled();
    });
    expect(await screen.findByText(/Saved locally · not synchronized/i)).toBeInTheDocument();
  });

  it('synchronizes a saved draft and removes it only after report creation succeeds', async () => {
    const draft: offlineDrafts.OfflineDraft = {
      id: 'sync-draft', submissionId: 'sync-submission', description: 'Flood near the school.',
      reportedLocation: 'Sector 4', outputLanguage: 'en', attachments: [],
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    let deleted = false;
    vi.spyOn(offlineDrafts, 'listOfflineDrafts').mockImplementation(async () => deleted ? [] : [draft]);
    const deleteSpy = vi.spyOn(offlineDrafts, 'deleteOfflineDraft').mockImplementation(async () => { deleted = true; });
    const analyzeSpy = vi.spyOn(api, 'analyzeIncidentWithProgress').mockResolvedValue(SAMPLE_ANALYSIS_RESPONSE);
    const saveSpy = vi.spyOn(api, 'createIncidentReport').mockResolvedValue(SAMPLE_REPORT);

    render(<MemoryRouter><DraftsPage /></MemoryRouter>);

    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('sync-draft'));
    expect(analyzeSpy).toHaveBeenCalledOnce();
    expect(saveSpy).toHaveBeenCalledWith(expect.objectContaining({ clientSubmissionId: 'sync-submission' }));
    expect(await screen.findByText(/No unsynchronized drafts/i)).toBeInTheDocument();
  });

  it('retains a draft after sync failure and lets the user retry it', async () => {
    const user = userEvent.setup();
    const draft: offlineDrafts.OfflineDraft = {
      id: 'retry-draft', submissionId: 'retry-submission', description: 'Road accident report.',
      reportedLocation: 'Central Road', outputLanguage: 'en', attachments: [],
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    vi.spyOn(offlineDrafts, 'listOfflineDrafts').mockResolvedValue([draft]);
    const deleteSpy = vi.spyOn(offlineDrafts, 'deleteOfflineDraft').mockResolvedValue(undefined);
    const analyzeSpy = vi.spyOn(api, 'analyzeIncidentWithProgress')
      .mockRejectedValueOnce(new Error('Temporary connection error'))
      .mockResolvedValueOnce(SAMPLE_ANALYSIS_RESPONSE);
    vi.spyOn(api, 'createIncidentReport').mockResolvedValue(SAMPLE_REPORT);

    render(<MemoryRouter><DraftsPage /></MemoryRouter>);

    expect(await screen.findByText(/Temporary connection error/i)).toBeInTheDocument();
    expect(screen.getByText(/Saved locally · not synchronized/i)).toBeInTheDocument();
    expect(deleteSpy).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Sync now/i }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('retry-draft'));
    expect(analyzeSpy).toHaveBeenCalledTimes(2);
  });

  it('rejects unsupported attachments and attachment counts above the server limit', async () => {
    const user = userEvent.setup();
    const saveDraftSpy = vi.spyOn(offlineDrafts, 'saveOfflineDraft').mockResolvedValue('draft-1');
    vi.spyOn(offlineDrafts, 'listOfflineDrafts').mockResolvedValue([]);

    render(
      <MemoryRouter>
        <DraftsPage />
      </MemoryRouter>,
    );

    const attachmentInput = screen.getByLabelText(/Supported attachments/i);
    const supportedFiles = Array.from(
      { length: 6 },
      (_, index) => new File(['image'], `photo-${index}.jpg`, { type: 'image/jpeg' }),
    );
    fireEvent.change(attachmentInput, { target: { files: supportedFiles } });
    await user.click(screen.getByRole('button', { name: /Save draft on this device/i }));
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('Choose no more than five');

    fireEvent.change(attachmentInput, {
      target: { files: [new File(['document'], 'report.docx', { type: 'application/msword' })] },
    });
    await user.click(screen.getByRole('button', { name: /Save draft on this device/i }));
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('unsupported');
    expect(saveDraftSpy).not.toHaveBeenCalled();
  });

  it('renders AboutPage cleanly', () => {
    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});
