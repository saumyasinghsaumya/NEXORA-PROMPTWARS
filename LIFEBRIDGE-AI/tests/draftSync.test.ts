import { describe, expect, it, vi } from 'vitest';
import type { AnalyzeResponse } from '../src/lib/api';
import type { OfflineDraft } from '../src/lib/offlineDrafts';
import { synchronizeOfflineDraft } from '../src/lib/draftSync';
import type { IncidentReport } from '../shared/schemas';

const sampleReport = { id: 'report-1', analysis: { location: null }, evidenceSummary: [], recommendedResources: [] } as unknown as IncidentReport;

const response: AnalyzeResponse = {
  analysis: sampleReport.analysis,
  evidenceSummary: sampleReport.evidenceSummary,
  resourceDiscovery: {
    queryLocation: 'Sector 4',
    queryCategory: 'all',
    verifiedResources: sampleReport.recommendedResources,
    unverifiedDirectoryResources: [],
    noVerifiedLocalResults: false,
    notice: 'Test response',
  },
};

function makeDraft(): OfflineDraft {
  return {
    id: 'draft-1',
    submissionId: 'stable-submission-1',
    description: 'Flood water is rising.',
    reportedLocation: 'Sector 4',
    outputLanguage: 'hi',
    attachments: [{ name: 'scene.png', type: 'image/png', size: 4, blob: new Blob(['data'], { type: 'image/png' }) }],
    createdAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-13T10:00:00.000Z',
  };
}

describe('offline draft synchronization', () => {
  it('preserves report inputs and uses a stable idempotency key', async () => {
    const analyze = vi.fn().mockResolvedValue(response);
    const saveReport = vi.fn().mockResolvedValue(sampleReport);

    await synchronizeOfflineDraft(makeDraft(), { analyze, saveReport });

    expect(analyze).toHaveBeenCalledWith(expect.objectContaining({
      description: 'Flood water is rising.',
      reportedLocation: 'Sector 4',
      outputLanguage: 'hi',
      outputLocale: 'hi',
      files: [expect.objectContaining({ name: 'scene.png', type: 'image/png', size: 4 })],
    }));
    expect(saveReport).toHaveBeenCalledWith(expect.objectContaining({
      clientSubmissionId: 'stable-submission-1',
      reportedLocation: 'Sector 4',
      evidenceSummary: sampleReport.evidenceSummary,
    }));
  });

  it('does not save a report if analysis fails, allowing a safe retry', async () => {
    const analyze = vi.fn().mockRejectedValue(new Error('Temporary network failure'));
    const saveReport = vi.fn();

    await expect(synchronizeOfflineDraft(makeDraft(), { analyze, saveReport })).rejects.toThrow(
      'Temporary network failure',
    );
    expect(saveReport).not.toHaveBeenCalled();
  });
});
