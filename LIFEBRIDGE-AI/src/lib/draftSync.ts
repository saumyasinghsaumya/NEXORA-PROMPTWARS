import type { IncidentReport, LanguageCode } from '../../shared/schemas';
import { analyzeIncidentWithProgress, createIncidentReport, type AnalyzeResponse } from './api';
import type { OfflineDraft } from './offlineDrafts';

export interface DraftSyncDependencies {
  analyze: typeof analyzeIncidentWithProgress;
  saveReport: typeof createIncidentReport;
}

const defaultDependencies: DraftSyncDependencies = {
  analyze: (input) => analyzeIncidentWithProgress(input),
  saveReport: (input) => createIncidentReport(input),
};

/** Submits one persisted draft using its stable submission ID for safe retries. */
export async function synchronizeOfflineDraft(
  draft: OfflineDraft,
  dependencies: DraftSyncDependencies = defaultDependencies,
): Promise<IncidentReport> {
  const files = draft.attachments.map(
    (attachment) => new File([attachment.blob], attachment.name, { type: attachment.type }),
  );
  const outputLanguage = draft.outputLanguage || 'en';
  const analysis: AnalyzeResponse = await dependencies.analyze({
    description: draft.description,
    reportedLocation: draft.reportedLocation,
    outputLanguage: outputLanguage as LanguageCode,
    outputLocale: outputLanguage,
    files,
  });

  return dependencies.saveReport({
    analysis: analysis.analysis,
    reportedLocation: draft.reportedLocation || analysis.analysis.location?.text || null,
    evidenceSummary: analysis.evidenceSummary,
    recommendedResources: [
      ...analysis.resourceDiscovery.verifiedResources,
      ...analysis.resourceDiscovery.unverifiedDirectoryResources,
    ].slice(0, 25),
    clientSubmissionId: draft.submissionId,
  });
}
