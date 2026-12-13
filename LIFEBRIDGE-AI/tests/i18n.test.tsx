// @vitest-environment jsdom
import fs from 'fs';
import path from 'path';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SUPPORTED_LANGUAGES, type IncidentReport, type LanguageCode } from '../shared/schemas';
import { AppRoutes } from '../src/App';
import { ActionPlanView } from '../src/components/ActionPlanView';
import i18n, { getSavedOrBrowserLanguage, I18N_NAMESPACES, resources } from '../src/i18n';
import { downloadReportAsPdf } from '../src/lib/pdfGenerator';

const saveMock = vi.fn();
const textMock = vi.fn();
const addImageMock = vi.fn();

vi.mock('jspdf', () => ({
  jsPDF: class MockJsPDF {
    internal = { pageSize: { getWidth: () => 595, getHeight: () => 842 } };
    setFont = vi.fn();
    setFontSize = vi.fn();
    setTextColor = vi.fn();
    setDrawColor = vi.fn();
    setFillColor = vi.fn();
    line = vi.fn();
    rect = vi.fn();
    text = textMock;
    addImage = addImageMock;
    addPage = vi.fn();
    splitTextToSize = (txt: string) => [txt];
    save = saveMock;
  },
}));

type JsonNode = string | number | boolean | null | JsonNode[] | { [key: string]: JsonNode };

function collectLeafStrings(node: JsonNode, prefix = ''): Array<{ path: string; value: string }> {
  if (typeof node === 'string') {
    return [{ path: prefix, value: node }];
  }
  if (Array.isArray(node)) {
    return node.flatMap((item, index) => collectLeafStrings(item, `${prefix}[${index}]`));
  }
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([k, v]) =>
      collectLeafStrings(v, prefix ? `${prefix}.${k}` : k),
    );
  }
  return [];
}

function collectShapeKeys(node: JsonNode, prefix = ''): string[] {
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean' || node === null) {
    return [prefix];
  }
  if (Array.isArray(node)) {
    return [
      `${prefix}#length=${node.length}`,
      ...node.flatMap((item, index) => collectShapeKeys(item, `${prefix}[${index}]`)),
    ];
  }
  return Object.keys(node)
    .sort()
    .flatMap((k) => collectShapeKeys(node[k], prefix ? `${prefix}.${k}` : k));
}

// Technical/acronym/cognate tokens intentionally shared across Latin or universal labels
const ALLOWED_SHARED_LEAF_KEYS = new Set([
  'common:brand.name',
  'home:workflowSection.steps[0].num',
  'home:workflowSection.steps[1].num',
  'home:workflowSection.steps[2].num',
  'home:workflowSection.steps[3].num',
  'analyze:workspace.demoLocation', // Country proper noun "India" in Spanish
  'analyze:workspace.documentLabel', // Valid French word "Document"
  'analyze:workspace.attachmentKind.image', // Valid French word "IMAGE"
  'analyze:workspace.attachmentKind.audio', // Valid es/fr/de cognate "AUDIO"
  'analyze:workspace.attachmentKind.document', // Valid French word "DOCUMENT"
  'analyze:analysis.tabs.coordination', // Valid French phrase "3. Coordination"
  'resources:fields.source', // Valid French word "Source"
  'resources:categories.police', // Valid French word "Police"
  'reports:detail.evidenceKind.text', // Valid German word "TEXT"
  'reports:detail.evidenceKind.image', // Valid French word "IMAGE"
  'reports:detail.evidenceKind.audio', // Valid es/fr/de cognate "AUDIO"
  'reports:detail.evidenceKind.document', // Valid French word "DOCUMENT"
  'reports:pdf.stageCoordination', // Valid French word "Coordination"
  'reports:pdf.contactLabel', // Valid French word "Contact"
  'reports:pdf.sourceLabel', // Valid French word "Source"
]);

describe('LIFEBRIDGE AI Centralized 10-Language i18n Audit & E2E Journey Tests', () => {
  beforeEach(async () => {
    saveMock.mockClear();
    textMock.mockClear();
    addImageMock.mockClear();
    window.localStorage.clear();
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces fallbackLng=false and has 100% key parity and non-empty values across all 10 languages and 5 namespaces', () => {
    expect(i18n.options.fallbackLng).toBe(false);
    expect(SUPPORTED_LANGUAGES).toHaveLength(10);

    const enBase = resources.en;
    for (const lang of SUPPORTED_LANGUAGES) {
      const langBundle = resources[lang.code];
      expect(langBundle, `Missing bundle for ${lang.code}`).toBeDefined();

      for (const ns of I18N_NAMESPACES) {
        const expectedShape = collectShapeKeys(enBase[ns] as unknown as JsonNode);
        const actualShape = collectShapeKeys(langBundle[ns] as unknown as JsonNode);
        expect(actualShape, `Key mismatch in ${lang.code}/${ns}.json`).toEqual(expectedShape);

        const leaves = collectLeafStrings(langBundle[ns] as unknown as JsonNode);
        for (const leaf of leaves) {
          expect(leaf.value.trim().length, `Empty string in ${lang.code}/${ns}:${leaf.path}`).toBeGreaterThan(0);
        }

        if (lang.code !== 'en') {
          const enLeaves = collectLeafStrings(enBase[ns] as unknown as JsonNode);
          const enMap = new Map(enLeaves.map((l) => [l.path, l.value]));

          for (const leaf of leaves) {
            const fullKey = `${ns}:${leaf.path}`;
            if (ALLOWED_SHARED_LEAF_KEYS.has(fullKey)) continue;
            const enValue = enMap.get(leaf.path);
            expect(
              leaf.value,
              `Untranslated English string leaked in ${lang.code}/${fullKey}`,
            ).not.toBe(enValue);
          }
        }
      }
    }
  });

  it('contains zero hardcoded English UI strings or raw attribute literals in React components and pages', () => {
    const projectRoot = path.resolve(import.meta.dirname, '..');
    const dirs = [
      path.join(projectRoot, 'src', 'components'),
      path.join(projectRoot, 'src', 'pages'),
    ];
    const files: string[] = [path.join(projectRoot, 'src', 'App.tsx')];

    for (const dir of dirs) {
      for (const entry of fs.readdirSync(dir)) {
        if (entry.endsWith('.tsx') && entry !== 'BrandLogo.tsx') {
          files.push(path.join(dir, entry));
        }
      }
    }

    const rawAttrPattern = /\b(?:aria-label|placeholder|alt|title)="([^"{]*[A-Za-z]{3,}[^"{]*)"/g;
    // Matches literal multi-word English sentences inside JSX tags like >Submit Incident<
    const rawJsxSentencePattern = />\s*([A-Z][a-z]{2,}\s+[a-zA-Z]{2,}[^<{}]*)</g;

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');
      const attrMatches = [...content.matchAll(rawAttrPattern)];
      expect(
        attrMatches.map((m) => m[0]),
        `Hardcoded attribute string found in ${path.basename(filePath)}`,
      ).toEqual([]);

      const jsxMatches = [...content.matchAll(rawJsxSentencePattern)].filter(
        (m) => !m[1].includes('=>') && !m[1].includes('return'),
      );
      expect(
        jsxMatches.map((m) => m[1]),
        `Hardcoded JSX text node found in ${path.basename(filePath)}`,
      ).toEqual([]);
    }
  });

  it('switches immediately across all 10 languages, updates html lang/dir, persists localStorage, and leaves zero English UI copy', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const langSelect = screen.getByLabelText(/Interface language/i);

    for (const lang of SUPPORTED_LANGUAGES) {
      await user.selectOptions(langSelect, lang.code);
      const bundle = resources[lang.code];

      await waitFor(() => {
        expect(document.documentElement.lang).toBe(lang.code);
        expect(document.documentElement.dir).toBe(lang.dir);
        expect(window.localStorage.getItem('lifebridge_lang')).toBe(lang.code);
      });

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(bundle.home.headline);
      expect(screen.getAllByRole('link', { name: bundle.common.nav.analyze }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole('link', { name: bundle.common.nav.resources }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole('link', { name: bundle.common.nav.reports }).length).toBeGreaterThan(0);
      expect(screen.getByText(bundle.common.footer.notice)).toBeInTheDocument();
    }

    expect(getSavedOrBrowserLanguage()).toBe('ja');
  });

  it('preserves AnalyzePage form state across language switches, translates errors, forwards outputLocale, and generates localized PDFs', async () => {
    const user = userEvent.setup();

    class MockXHR {
      upload: { onprogress?: (ev: unknown) => void; onload?: () => void } = {};
      onload?: () => void;
      onerror?: () => void;
      ontimeout?: () => void;
      status = 200;
      responseText = '';
      timeout = 0;
      static lastFormData: FormData | null = null;

      open() {}
      send(body: FormData) {
        MockXHR.lastFormData = body;
        this.upload.onprogress?.({ lengthComputable: true, loaded: 10, total: 10 });
        this.upload.onload?.();

        const langCode = (body.get('outputLanguage') as LanguageCode) || 'fr';
        this.responseText = JSON.stringify({
          analysis: {
            detectedLanguage: 'French',
            outputLanguage: langCode,
            mainProblem: 'Inondation près de l’école',
            category: 'flood_natural_disaster',
            summary: 'Montée des eaux signalée près de l’école.',
            urgency: 'CRITICAL',
            urgencyRationale: 'Enfants exposés à la montée des eaux.',
            confidence: 88,
            confirmedFacts: ['Route bloquée'],
            observations: ['Aucune'],
            aiInterpretations: ['Risque d’isolement'],
            potentialRisks: ['Noyade'],
            unknownInformation: ['Nombre exact'],
            affectedPeople: ['Élèves'],
            location: { text: 'Lyon', source: 'USER_SUPPLIED' },
            immediateActions: [
              {
                title: 'Appeler le 112',
                explanation: 'Contacter immédiatement les secours.',
                priority: 'CRITICAL',
                responsibleParty: 'Témoin',
                requiredResources: ['Téléphone'],
                safetyPrecautions: ['Rester sur terrain élevé'],
                reason: 'Urgence vitale.',
              },
            ],
            nextSteps: [],
            coordinationRequirements: [],
            followUpActions: [],
            requiredResources: ['Équipe nautique'],
            safetyWarnings: ['Éviter le courant'],
            requiresHumanVerification: true,
          },
          evidenceSummary: [{ kind: 'text', label: 'Written incident description (20 chars)' }],
          resourceDiscovery: {
            queryLocation: 'Lyon',
            queryCategory: 'all',
            verifiedResources: [],
            unverifiedDirectoryResources: [],
            noVerifiedLocalResults: true,
            notice: '',
          },
        });
        this.onload?.();
      }
    }

    vi.stubGlobal('XMLHttpRequest', MockXHR);

    const savedReport: IncidentReport = {
      id: 'LB-20261212-I18N01',
      createdAt: '2026-12-12T10:00:00.000Z',
      outputLanguage: 'fr',
      detectedLanguage: 'French',
      category: 'flood_natural_disaster',
      summary: 'Montée des eaux signalée près de l’école.',
      reportedLocation: 'Lyon',
      evidenceSummary: [{ kind: 'text', label: 'Written incident description (20 chars)' }],
      analysis: {
        detectedLanguage: 'French',
        outputLanguage: 'fr',
        mainProblem: 'Inondation près de l’école',
        category: 'flood_natural_disaster',
        summary: 'Montée des eaux signalée près de l’école.',
        urgency: 'CRITICAL',
        urgencyRationale: 'Enfants exposés à la montée des eaux.',
        confidence: 88,
        confirmedFacts: ['Route bloquée'],
        observations: [],
        aiInterpretations: [],
        potentialRisks: ['Noyade'],
        unknownInformation: [],
        affectedPeople: ['Élèves'],
        location: { text: 'Lyon', source: 'USER_SUPPLIED' },
        immediateActions: [],
        nextSteps: [],
        coordinationRequirements: [],
        followUpActions: [],
        requiredResources: [],
        safetyWarnings: [],
        requiresHumanVerification: true,
      },
      recommendedResources: [],
      verificationSources: [],
      redactedForPublicShare: true,
      preliminaryNotice: 'Preliminary notice.',
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ report: savedReport }),
      }),
    );

    render(
      <MemoryRouter initialEntries={['/analyze']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const descInput = await screen.findByLabelText(resources.en.analyze.workspace.descriptionLabel);
    const locInput = screen.getByLabelText(resources.en.analyze.workspace.locationLabel);

    await user.type(descInput, 'Flooding near school gate');
    await user.type(locInput, 'Lyon');

    // Switch immediately to French without losing form state
    const langSelect = screen.getByLabelText(resources.en.common.nav.languageLabel);
    await user.selectOptions(langSelect, 'fr');

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        resources.fr.analyze.workspace.title,
      );
    });
    expect(screen.getByLabelText(resources.fr.analyze.workspace.descriptionLabel)).toHaveValue(
      'Flooding near school gate',
    );
    expect(screen.getByLabelText(resources.fr.analyze.workspace.locationLabel)).toHaveValue('Lyon');

    // Submit localized analysis
    await user.click(screen.getByRole('button', { name: resources.fr.analyze.workspace.submitBtn }));

    await waitFor(() => {
      expect(screen.getByText('Inondation près de l’école')).toBeInTheDocument();
    });

    expect(MockXHR.lastFormData?.get('outputLanguage')).toBe('fr');
    expect(MockXHR.lastFormData?.get('outputLocale')).toBe('fr');
    expect(screen.getByText(resources.fr.analyze.analysis.preliminaryBanner)).toBeInTheDocument();

    // Generate localized French PDF
    downloadReportAsPdf(savedReport, { locale: 'fr', dir: 'ltr' });
    expect(saveMock).toHaveBeenCalledWith('LB-20261212-I18N01.pdf');
    expect(textMock.mock.calls.some((call) => String(call[0]).includes(resources.fr.reports.pdf.title))).toBe(true);

    // Also test non-Latin/RTL PDF generation path (Japanese & Arabic fallback cleanly if canvas absent or draws via canvas)
    await act(async () => {
      await i18n.changeLanguage('ar');
    });
    downloadReportAsPdf(savedReport, { locale: 'ar', dir: 'rtl' });
    expect(saveMock).toHaveBeenCalledTimes(2);
    expect(
      textMock.mock.calls.some((call) => String(call[0]).includes(resources.ar.reports.pdf.title)) ||
        addImageMock.mock.calls.length > 0,
    ).toBe(true);
  });

  it('handles RTL ArrowLeft/ArrowRight tab switching on ActionPlanView in Arabic', async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage('ar');

    render(
      <ActionPlanView
        analysis={{
          detectedLanguage: 'Arabic',
          outputLanguage: 'ar',
          mainProblem: 'فيضان',
          category: 'flood_natural_disaster',
          summary: 'ملخص',
          urgency: 'HIGH',
          urgencyRationale: 'ارتفاع المياه',
          confidence: 80,
          confirmedFacts: [],
          observations: [],
          aiInterpretations: [],
          potentialRisks: [],
          unknownInformation: [],
          affectedPeople: [],
          location: null,
          immediateActions: [],
          nextSteps: [
            {
              title: 'التحقق من العدد',
              explanation: 'تأكيد سلامة الجميع.',
              priority: 'MODERATE',
              responsibleParty: 'المشرف',
              requiredResources: [],
              safetyPrecautions: [],
              reason: 'السلامة',
            },
          ],
          coordinationRequirements: [],
          followUpActions: [],
          requiredResources: [],
          safetyWarnings: [],
          requiresHumanVerification: true,
        }}
      />,
    );

    const tab1 = screen.getByRole('tab', { name: new RegExp(resources.ar.analyze.analysis.tabs.immediate) });
    const tab2 = screen.getByRole('tab', { name: new RegExp(resources.ar.analyze.analysis.tabs.next) });
    tab1.focus();
    await user.keyboard('{ArrowLeft}');

    expect(tab2).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 4, name: /التحقق من العدد/ })).toBeInTheDocument();
  });
});
