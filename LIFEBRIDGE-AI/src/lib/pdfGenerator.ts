import { jsPDF } from 'jspdf';
import { SUPPORTED_LANGUAGES, type IncidentReport, type UrgencyLevel } from '../../shared/schemas';
import i18n from '../i18n';

export interface PdfLocalizationOptions {
  locale?: string;
  dir?: 'ltr' | 'rtl';
}

interface PdfTextBlock {
  text: string;
  kind: 'title' | 'meta' | 'notice' | 'heading' | 'subheading' | 'body' | 'bullet';
}

function buildPdfLabels(report: IncidentReport, options?: PdfLocalizationOptions) {
  const activeLang = options?.locale || i18n.language || 'en';
  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === activeLang);
  const dir: 'ltr' | 'rtl' = options?.dir || langMeta?.dir || 'ltr';
  const t = i18n.getFixedT(activeLang);

  const createdFormatted = new Intl.DateTimeFormat(activeLang, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(report.createdAt));

  const categoryDisplay = t(`common:categories.${report.category}`, {
    defaultValue: report.category,
  });

  const urgencyDisplay = t(`common:urgency.${report.analysis.urgency}.label`, {
    defaultValue: report.analysis.urgency,
  });

  const translatePriority = (priority: UrgencyLevel) =>
    t(`common:urgency.${priority}.label`, { defaultValue: priority });

  return {
    locale: activeLang,
    dir,
    title: t('reports:pdf.title'),
    metaLine: t('reports:pdf.metaLine', {
      id: report.id,
      created: createdFormatted,
      urgency: urgencyDisplay,
    }),
    preliminaryNotice: t('reports:detail.preliminaryNotice'),
    sectionOverview: t('reports:pdf.sectionOverview'),
    primaryProblem: t('reports:pdf.primaryProblem'),
    categoryLabel: t('reports:pdf.categoryLabel'),
    categoryDisplay,
    detectedLanguage: t('reports:pdf.detectedLanguage'),
    reportedLocation: t('reports:pdf.reportedLocation'),
    notEstablished: t('reports:pdf.notEstablished'),
    preliminaryUrgency: t('reports:pdf.preliminaryUrgency'),
    urgencyDisplay,
    confidenceScore: t('reports:pdf.confidenceScore'),
    preliminaryIndicator: t('reports:pdf.preliminaryIndicator'),
    sectionEvidence: t('reports:pdf.sectionEvidence'),
    factsLabel: t('reports:pdf.factsLabel'),
    observationsLabel: t('reports:pdf.observationsLabel'),
    interpretationsLabel: t('reports:pdf.interpretationsLabel'),
    unknownsLabel: t('reports:pdf.unknownsLabel'),
    noneRecorded: t('reports:pdf.noneRecorded'),
    sectionRisks: t('reports:pdf.sectionRisks'),
    potentialRisksLabel: t('reports:pdf.potentialRisksLabel'),
    safetyWarningsLabel: t('reports:pdf.safetyWarningsLabel'),
    sectionActions: t('reports:pdf.sectionActions'),
    stageImmediate: t('reports:pdf.stageImmediate'),
    stageNext: t('reports:pdf.stageNext'),
    stageCoordination: t('reports:pdf.stageCoordination'),
    stageFollowUp: t('reports:pdf.stageFollowUp'),
    sectionResources: t('reports:pdf.sectionResources'),
    noResources: t('reports:pdf.noResources'),
    contactSeePortal: t('reports:pdf.contactSeePortal'),
    contactLabel: t('reports:pdf.contactLabel'),
    sourceLabel: t('reports:pdf.sourceLabel'),
    translatePriority,
    translateVerification: (status: 'VERIFIED_OFFICIAL' | 'UNVERIFIED') =>
      t(`reports:detail.verificationStatus.${status}`, { defaultValue: status }),
  };
}

function buildPdfBlocks(
  report: IncidentReport,
  labels: ReturnType<typeof buildPdfLabels>,
): PdfTextBlock[] {
  const blocks: PdfTextBlock[] = [];
  const bulletPrefix = labels.dir === 'rtl' ? '• ' : '- ';

  blocks.push({ kind: 'title', text: labels.title });
  blocks.push({ kind: 'meta', text: labels.metaLine });
  blocks.push({ kind: 'notice', text: labels.preliminaryNotice });

  blocks.push({ kind: 'heading', text: labels.sectionOverview });
  blocks.push({
    kind: 'subheading',
    text: `${labels.primaryProblem}: ${report.analysis.mainProblem}`,
  });
  blocks.push({
    kind: 'body',
    text: `${labels.categoryLabel}: ${labels.categoryDisplay}  |  ${labels.detectedLanguage}: ${report.detectedLanguage}`,
  });
  blocks.push({
    kind: 'body',
    text: `${labels.reportedLocation}: ${
      report.reportedLocation || report.analysis.location?.text || labels.notEstablished
    }`,
  });
  blocks.push({
    kind: 'body',
    text: `${labels.preliminaryUrgency}: ${labels.urgencyDisplay} (${report.analysis.urgencyRationale})`,
  });
  blocks.push({
    kind: 'body',
    text: `${labels.confidenceScore}: ${Math.round(report.analysis.confidence)}/100 (${labels.preliminaryIndicator})`,
  });
  blocks.push({ kind: 'body', text: report.summary });

  const addBulletList = (items: string[]) => {
    if (items.length === 0) {
      blocks.push({ kind: 'bullet', text: `${bulletPrefix}${labels.noneRecorded}` });
      return;
    }
    for (const item of items) {
      blocks.push({ kind: 'bullet', text: `${bulletPrefix}${item}` });
    }
  };

  blocks.push({ kind: 'heading', text: labels.sectionEvidence });
  blocks.push({ kind: 'subheading', text: `${labels.factsLabel}:` });
  addBulletList(report.analysis.confirmedFacts);
  blocks.push({ kind: 'subheading', text: `${labels.observationsLabel}:` });
  addBulletList(report.analysis.observations);
  blocks.push({ kind: 'subheading', text: `${labels.interpretationsLabel}:` });
  addBulletList(report.analysis.aiInterpretations);
  blocks.push({ kind: 'subheading', text: `${labels.unknownsLabel}:` });
  addBulletList(report.analysis.unknownInformation);

  blocks.push({ kind: 'heading', text: labels.sectionRisks });
  blocks.push({ kind: 'subheading', text: `${labels.potentialRisksLabel}:` });
  addBulletList(report.analysis.potentialRisks);
  blocks.push({ kind: 'subheading', text: `${labels.safetyWarningsLabel}:` });
  addBulletList(report.analysis.safetyWarnings);

  blocks.push({ kind: 'heading', text: labels.sectionActions });
  const allActions = [
    ...report.analysis.immediateActions.map(
      (a) => `[${labels.stageImmediate} / ${labels.translatePriority(a.priority)}] ${a.title}: ${a.explanation}`,
    ),
    ...report.analysis.nextSteps.map(
      (a) => `[${labels.stageNext} / ${labels.translatePriority(a.priority)}] ${a.title}: ${a.explanation}`,
    ),
    ...report.analysis.coordinationRequirements.map(
      (a) => `[${labels.stageCoordination} / ${labels.translatePriority(a.priority)}] ${a.title}: ${a.explanation}`,
    ),
    ...report.analysis.followUpActions.map(
      (a) => `[${labels.stageFollowUp} / ${labels.translatePriority(a.priority)}] ${a.title}: ${a.explanation}`,
    ),
  ];
  addBulletList(allActions);

  blocks.push({ kind: 'heading', text: labels.sectionResources });
  if (report.recommendedResources.length === 0) {
    blocks.push({ kind: 'body', text: labels.noResources });
  } else {
    for (const r of report.recommendedResources) {
      const contact = r.contactInfo?.emergencyNumber || r.contactInfo?.phone || labels.contactSeePortal;
      blocks.push({
        kind: 'bullet',
        text: `${bulletPrefix}${r.organizationName} [${labels.translateVerification(r.verificationStatus)}] — ${r.location} | ${labels.contactLabel}: ${contact} | ${labels.sourceLabel}: ${r.sourceName}`,
      });
    }
  }

  return blocks;
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Fallback character wrap for long unbroken CJK strings or URLs
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [''];
}

function renderUnicodeCanvasPdf(
  doc: jsPDF,
  blocks: PdfTextBlock[],
  dir: 'ltr' | 'rtl',
): boolean {
  if (typeof document === 'undefined') return false;
  const testCanvas = document.createElement('canvas');
  const testCtx = testCanvas.getContext?.('2d');
  if (!testCtx) return false;

  const pageWidthPt = doc.internal.pageSize.getWidth();
  const pageHeightPt = doc.internal.pageSize.getHeight();
  const scale = 2;
  const canvasW = Math.round(pageWidthPt * scale);
  const canvasH = Math.round(pageHeightPt * scale);
  const margin = 44 * scale;
  const contentW = canvasW - margin * 2;
  const textX = dir === 'rtl' ? canvasW - margin : margin;

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FAF6F0';
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.direction = dir;
    ctx.textAlign = dir === 'rtl' ? 'right' : 'left';
    ctx.textBaseline = 'top';
    return { canvas, ctx };
  };

  const pages: HTMLCanvasElement[] = [];
  let current = createPageCanvas();
  pages.push(current.canvas);
  let y = 48 * scale;

  const ensureSpace = (neededPx: number) => {
    if (y + neededPx > canvasH - 48 * scale) {
      const currentFont = current.ctx.font;
      current = createPageCanvas();
      current.ctx.font = currentFont;
      pages.push(current.canvas);
      y = 48 * scale;
    }
  };

  const fontStack = '"Plus Jakarta Sans", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", "Noto Sans Arabic", "Noto Sans SC", "Noto Sans JP", sans-serif';

  for (const block of blocks) {
    const ctx = current.ctx;
    if (block.kind === 'title') {
      ctx.font = `700 ${16 * scale}px ${fontStack}`;
      const lines = wrapCanvasText(ctx, block.text, contentW);
      ensureSpace(lines.length * 22 * scale + 10 * scale);
      current.ctx.fillStyle = '#4F3D35';
      for (const line of lines) {
        current.ctx.fillText(line, textX, y);
        y += 22 * scale;
      }
      y += 4 * scale;
    } else if (block.kind === 'meta') {
      ctx.font = `400 ${9.5 * scale}px ${fontStack}`;
      const lines = wrapCanvasText(ctx, block.text, contentW);
      ensureSpace(lines.length * 14 * scale + 12 * scale);
      current.ctx.fillStyle = '#4F3D35';
      for (const line of lines) {
        current.ctx.fillText(line, textX, y);
        y += 14 * scale;
      }
      y += 12 * scale;
    } else if (block.kind === 'notice') {
      ctx.font = `700 ${9.5 * scale}px ${fontStack}`;
      const lines = wrapCanvasText(ctx, block.text, contentW - 18 * scale);
      const boxH = lines.length * 14 * scale + 16 * scale;
      ensureSpace(boxH + 14 * scale);
      current.ctx.fillStyle = '#F6D579';
      current.ctx.fillRect(margin, y, contentW, boxH);
      current.ctx.strokeStyle = '#9D8108';
      current.ctx.lineWidth = scale;
      current.ctx.strokeRect(margin, y, contentW, boxH);
      current.ctx.fillStyle = '#241B17';
      const innerX = dir === 'rtl' ? canvasW - margin - 9 * scale : margin + 9 * scale;
      let ny = y + 8 * scale;
      for (const line of lines) {
        current.ctx.fillText(line, innerX, ny);
        ny += 14 * scale;
      }
      y += boxH + 16 * scale;
    } else if (block.kind === 'heading') {
      ctx.font = `700 ${11.5 * scale}px ${fontStack}`;
      const lines = wrapCanvasText(ctx, block.text, contentW);
      ensureSpace(lines.length * 17 * scale + 18 * scale);
      y += 6 * scale;
      current.ctx.fillStyle = '#4F3D35';
      for (const line of lines) {
        current.ctx.fillText(line, textX, y);
        y += 16 * scale;
      }
      y += 2 * scale;
      current.ctx.strokeStyle = '#CBB8A0';
      current.ctx.lineWidth = scale;
      current.ctx.beginPath();
      current.ctx.moveTo(margin, y);
      current.ctx.lineTo(canvasW - margin, y);
      current.ctx.stroke();
      y += 10 * scale;
    } else {
      const isBold = block.kind === 'subheading';
      ctx.font = `${isBold ? 700 : 400} ${10 * scale}px ${fontStack}`;
      const lines = wrapCanvasText(ctx, block.text, contentW);
      const lineHeight = 14.5 * scale;
      ensureSpace(Math.min(lines.length, 2) * lineHeight + 6 * scale);
      current.ctx.fillStyle = '#241B17';
      for (const line of lines) {
        ensureSpace(lineHeight);
        current.ctx.fillText(line, textX, y);
        y += lineHeight;
      }
      y += 4 * scale;
    }
  }

  pages.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage();
    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, pageWidthPt, pageHeightPt);
  });

  return true;
}

export function downloadReportAsPdf(
  report: IncidentReport,
  options?: PdfLocalizationOptions,
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const labels = buildPdfLabels(report, options);
  const blocks = buildPdfBlocks(report, labels);
  const combinedText = blocks.map((b) => b.text).join('');
  const needsUnicodeCanvas = /[^\u0000-\u024F]/.test(combinedText) || labels.dir === 'rtl';

  if (needsUnicodeCanvas && renderUnicodeCanvasPdf(doc, blocks, labels.dir)) {
    doc.save(`${report.id}.pdf`);
    return;
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxLineWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(79, 61, 53);
    doc.text(text.toUpperCase(), margin, y);
    y += 6;
    doc.setDrawColor(203, 184, 160);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const writeParagraph = (text: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    doc.setTextColor(36, 27, 23);
    const lines = doc.splitTextToSize(text, maxLineWidth) as string[];
    for (const line of lines) {
      ensureSpace(15);
      doc.text(line, margin, y);
      y += 14;
    }
    y += 4;
  };

  for (const block of blocks) {
    if (block.kind === 'title') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(79, 61, 53);
      doc.text(block.text, margin, y);
      y += 20;
    } else if (block.kind === 'meta') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(79, 61, 53);
      doc.text(block.text, margin, y);
      y += 18;
    } else if (block.kind === 'notice') {
      doc.setFillColor(246, 213, 121);
      const noticeLines = doc.splitTextToSize(block.text, maxLineWidth - 16) as string[];
      const boxHeight = noticeLines.length * 13 + 16;
      doc.rect(margin, y, maxLineWidth, boxHeight, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(36, 27, 23);
      let ny = y + 14;
      for (const line of noticeLines) {
        doc.text(line, margin + 8, ny);
        ny += 13;
      }
      y += boxHeight + 18;
    } else if (block.kind === 'heading') {
      writeHeading(block.text);
    } else if (block.kind === 'subheading') {
      writeParagraph(block.text, true);
    } else {
      writeParagraph(block.text, false);
    }
  }

  doc.save(`${report.id}.pdf`);
}
