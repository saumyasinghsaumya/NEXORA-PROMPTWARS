import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  CreateReportRequestSchema,
  type IncidentReport,
  IncidentReportSchema,
} from '../../shared/schemas.ts';

export function redactPII(text: string): string {
  if (!text) return text;
  // Redact email addresses
  let sanitized = text.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    '[REDACTED_EMAIL]',
  );
  // Redact long phone-like sequences (>= 7 digits) while keeping 3-4 digit statutory emergency codes (e.g. 112, 911, 108)
  sanitized = sanitized.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?){2,}\d{3,4}/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      return digits.length >= 7 ? '[REDACTED_PHONE]' : match;
    },
  );
  return sanitized;
}

function generateReportId(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LB-${datePart}-${randomPart}`;
}

export class ReportService {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();
  private storeInitialization: Promise<void> | null = null;

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
  }

  private async ensureStore(): Promise<IncidentReport[]> {
    if (!this.storeInitialization) {
      this.storeInitialization = (async () => {
        try {
          await fs.access(this.filePath);
        } catch (err: unknown) {
          if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
            await fs.mkdir(path.dirname(this.filePath), { recursive: true });
            await fs.writeFile(this.filePath, '[]', 'utf8');
            return;
          }
          throw err;
        }
      })().catch((error: unknown) => {
        this.storeInitialization = null;
        throw error;
      });
    }
    await this.storeInitialization;

    let raw: string;
    try {
      raw = await fs.readFile(this.filePath, 'utf8');
    } catch (err: unknown) {
      if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
        this.storeInitialization = null;
        return this.ensureStore();
      }
      throw err;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error('The report store contains invalid JSON.', { cause: err });
    }

    const validated = IncidentReportSchema.array().safeParse(parsed);
    if (!validated.success) {
      throw new Error('The report store contains invalid report data.', { cause: validated.error });
    }
    return validated.data;
  }

  private async writeStore(reports: IncidentReport[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(reports, null, 2), 'utf8');
    await fs.rename(tmpPath, this.filePath);
  }

  async createReport(rawPayload: unknown): Promise<IncidentReport> {
    const parsedInput = CreateReportRequestSchema.parse(rawPayload);
    const {
      analysis,
      evidenceSummary,
      recommendedResources,
      redactSensitiveInfo,
      clientSubmissionId,
    } = parsedInput;

    const sanitizeText = (value: string) => (redactSensitiveInfo ? redactPII(value) : value);
    const sanitizeNestedStrings = <T>(value: T): T => {
      if (typeof value === 'string') {
        return sanitizeText(value) as T;
      }
      if (Array.isArray(value)) {
        return value.map((item) => sanitizeNestedStrings(item)) as T;
      }
      if (value && typeof value === 'object') {
        return Object.fromEntries(
          Object.entries(value).map(([key, nested]) => [
            key,
            sanitizeNestedStrings(nested),
          ]),
        ) as T;
      }
      return value;
    };

    const sanitizedAnalysis = sanitizeNestedStrings(analysis);

    const verificationSources = recommendedResources.map((r) => ({
      name: r.sourceName,
      url: r.officialWebsite,
      status: r.verificationStatus,
      checkedAt: r.lastCheckedAt,
    }));

    const report: IncidentReport = IncidentReportSchema.parse({
      id: generateReportId(),
      ...(clientSubmissionId ? { clientSubmissionId } : {}),
      createdAt: new Date().toISOString(),
      outputLanguage: analysis.outputLanguage,
      detectedLanguage: analysis.detectedLanguage,
      category: analysis.category,
      summary: sanitizedAnalysis.summary,
      reportedLocation: parsedInput.reportedLocation
        ? sanitizeText(parsedInput.reportedLocation)
        : analysis.location?.text
          ? sanitizeText(analysis.location.text)
          : null,
      evidenceSummary: evidenceSummary.map((item) => ({
        ...item,
        label: sanitizeText(item.label),
      })),
      analysis: sanitizedAnalysis,
      recommendedResources,
      verificationSources,
      redactedForPublicShare: redactSensitiveInfo,
      preliminaryNotice:
        'PRELIMINARY AI-ASSISTED INTELLIGENCE REPORT: Urgency estimates, classifications, and recommendations require verification by qualified human responders and official emergency authorities before operational dispatch.',
    });

    let resultReport = report;
    const writeOperation = this.writeQueue.catch(() => undefined).then(async () => {
      const existing = await this.ensureStore();
      if (clientSubmissionId) {
        const alreadyCreated = existing.find(
          (saved) => saved.clientSubmissionId === clientSubmissionId,
        );
        if (alreadyCreated) {
          resultReport = alreadyCreated;
          return;
        }
      }
      existing.unshift(report);
      // Retain most recent 500 reports
      const bounded = existing.slice(0, 500);
      await this.writeStore(bounded);
    });

    this.writeQueue = writeOperation;
    await writeOperation;
    return resultReport;
  }

  async listReports(page = 1, limit = 10): Promise<{
    items: IncidentReport[];
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }> {
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
    const all = await this.ensureStore();
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const offset = (safePage - 1) * safeLimit;
    const items = all.slice(offset, offset + safeLimit);

    return {
      items,
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    };
  }

  async getReportById(id: string): Promise<IncidentReport | null> {
    if (!id || id.length > 64 || !/^[A-Z0-9-]+$/i.test(id)) {
      return null;
    }
    const all = await this.ensureStore();
    return all.find((r) => r.id === id) || null;
  }
}
