// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import type { IncidentReport } from '../shared/schemas';
import { AppRoutes } from '../src/App';
import { ActionPlanView } from '../src/components/ActionPlanView';
import i18n from '../src/i18n';
import { downloadReportAsPdf } from '../src/lib/pdfGenerator';

const saveMock = vi.fn();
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
    text = vi.fn();
    addImage = vi.fn();
    addPage = vi.fn();
    splitTextToSize = (txt: string) => [txt];
    save = saveMock;
  },
}));

describe('LIFEBRIDGE AI Frontend, Multilingual, Accessibility & PDF Tests', () => {
  beforeEach(async () => {
    saveMock.mockClear();
    await i18n.changeLanguage('en');
  });

  it('renders HomePage with accessible navigation, headline, and Start Analysis CTA', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /Structured clarity when critical information arrives fragmented/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Start Analysis/i }).length).toBeGreaterThan(0);
  });

  it('has no automatically detectable WCAG A/AA accessibility violations on the home page', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const results = await axe.run(container, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
      },
    });

    expect(results.violations).toEqual([]);
  });

  it('switches language via top bar selector and sets RTL layout for Arabic', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const langSelect = screen.getByLabelText(/Interface language/i);
    await user.selectOptions(langSelect, 'ar');

    await waitFor(() => {
      expect(document.documentElement.dir).toBe('rtl');
      expect(document.documentElement.lang).toBe('ar');
    });

    await user.selectOptions(langSelect, 'hi');
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('ltr');
      expect(document.documentElement.lang).toBe('hi');
    });
  });

  it('loads AnalyzePage, supports keyboard interaction, and blocks empty submission with accessible error', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/analyze']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const submitBtn = await screen.findByRole('button', { name: /Analyze Situation/i });
    await user.click(submitBtn);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Enter a description or attach at least one valid/i);
  });

  it('stages and removes a supported document attachment', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/analyze']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const fileInput = await screen.findByLabelText(/Choose Files/i);
    await user.upload(fileInput, new File(['incident details'], 'incident.txt', { type: 'text/plain' }));

    expect(await screen.findByText('incident.txt')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Remove attachment: incident\.txt/i }));
    await waitFor(() => {
      expect(screen.queryByText('incident.txt')).not.toBeInTheDocument();
    });
  });

  it('generates and downloads a structured PDF report via jsPDF', () => {
    const sampleReport: IncidentReport = {
      id: 'LB-20261212-TEST01',
      createdAt: '2026-12-12T10:00:00.000Z',
      outputLanguage: 'en',
      detectedLanguage: 'English',
      category: 'flood_natural_disaster',
      summary: 'Flooding outside school.',
      reportedLocation: 'India',
      evidenceSummary: [{ kind: 'text', label: 'Description' }],
      analysis: {
        detectedLanguage: 'English',
        outputLanguage: 'en',
        mainProblem: 'Flooded school street',
        category: 'flood_natural_disaster',
        summary: 'Flooding outside school.',
        urgency: 'CRITICAL',
        urgencyRationale: 'Children near rising floodwater.',
        confidence: 85,
        confirmedFacts: ['Children are stuck near the school.'],
        observations: ['Standing water across road.'],
        aiInterpretations: ['Blocked road delays vehicles.'],
        potentialRisks: ['Rising water levels'],
        unknownInformation: ['Exact headcount'],
        affectedPeople: ['School children'],
        location: { text: 'India', source: 'USER_SUPPLIED' },
        immediateActions: [
          {
            title: 'Call 112',
            explanation: 'Contact emergency services immediately.',
            priority: 'CRITICAL',
            responsibleParty: 'Caller',
            requiredResources: ['Phone'],
            safetyPrecautions: ['Stay out of floodwater.'],
            reason: 'Urgent extraction needed.',
          },
        ],
        nextSteps: [],
        coordinationRequirements: [],
        followUpActions: [],
        requiredResources: ['Rescue boat'],
        safetyWarnings: ['Avoid floodwater'],
        requiresHumanVerification: true,
      },
      recommendedResources: [],
      verificationSources: [],
      redactedForPublicShare: true,
      preliminaryNotice: 'Preliminary notice.',
    };

    downloadReportAsPdf(sampleReport);
    expect(saveMock).toHaveBeenCalledWith('LB-20261212-TEST01.pdf');
  });

  it('supports mobile menu toggle with accessible aria-expanded attribute', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const toggle = screen.getByRole('button', { name: /Toggle navigation menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('supports keyboard ArrowRight navigation and ARIA linkage on ActionPlanView tabs', async () => {
    const user = userEvent.setup();
    render(
      <ActionPlanView
        analysis={{
          detectedLanguage: 'English',
          outputLanguage: 'en',
          mainProblem: 'Flooding',
          category: 'flood_natural_disaster',
          summary: 'Summary',
          urgency: 'HIGH',
          urgencyRationale: 'Rising water',
          confidence: 80,
          confirmedFacts: [],
          observations: [],
          aiInterpretations: [],
          potentialRisks: [],
          unknownInformation: [],
          affectedPeople: [],
          location: null,
          immediateActions: [
            {
              title: 'Evacuate ground floor',
              explanation: 'Move to higher ground.',
              priority: 'HIGH',
              responsibleParty: 'Staff',
              requiredResources: ['Flashlight'],
              safetyPrecautions: ['Avoid submerged outlets'],
              reason: 'Water rising',
            },
          ],
          nextSteps: [
            {
              title: 'Check headcount',
              explanation: 'Verify everyone is present.',
              priority: 'MODERATE',
              responsibleParty: 'Lead teacher',
              requiredResources: ['Roster'],
              safetyPrecautions: ['Stay together'],
              reason: 'Accountability',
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

    const immediateTab = screen.getByRole('tab', { name: /1\. Immediate Priorities/i });
    const nextTab = screen.getByRole('tab', { name: /2\. Next Steps/i });

    expect(immediateTab).toHaveAttribute('aria-selected', 'true');
    immediateTab.focus();
    await user.keyboard('{ArrowRight}');

    expect(nextTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', nextTab.id);
    expect(screen.getByText(/Check headcount/i)).toBeInTheDocument();
  });
});
