// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncidentReport } from '../shared/schemas';
import { useAttachmentStaging } from '../src/hooks/useAttachmentStaging';
import { useAudioRecorder } from '../src/hooks/useAudioRecorder';
import {
  formatBytes,
  getExtensionForAudioMime,
  isSupportedFile,
  MAX_ATTACHMENTS,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_DOC_BYTES,
} from '../src/lib/mediaUtils';
import { downloadReportAsPdf } from '../src/lib/pdfGenerator';
import { isSafeExternalUrl } from '../src/lib/urlSafety';

const { saveMock, addPageMock, addImageMock, textMock } = vi.hoisted(() => ({
  saveMock: vi.fn(),
  addPageMock: vi.fn(),
  addImageMock: vi.fn(),
  textMock: vi.fn(),
}));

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
    addPage = addPageMock;
    splitTextToSize = (txt: string) => [txt];
    save = saveMock;
  },
}));

describe('urlSafety, mediaUtils, hooks, and PDF edge cases', () => {
  beforeEach(() => {
    saveMock.mockClear();
    addPageMock.mockClear();
    addImageMock.mockClear();
    textMock.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('validates safe external URLs and blocks dangerous schemes', () => {
    expect(isSafeExternalUrl('https://112.gov.in')).toBe(true);
    expect(isSafeExternalUrl(' http://example.org/path ')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeExternalUrl('not-a-url')).toBe(false);
    expect(isSafeExternalUrl(null)).toBe(false);
    expect(isSafeExternalUrl(undefined)).toBe(false);
  });

  it('validates supported files, size limits, byte formatting, and audio extensions', () => {
    expect(isSupportedFile(new File(['abc'], 'photo.jpg', { type: 'image/jpeg' }))).toEqual({
      valid: true,
    });
    expect(isSupportedFile(new File(['abc'], 'script.exe', { type: 'application/octet-stream' }))).toEqual({
      valid: false,
      reason: 'type',
    });
    expect(isSupportedFile(new File([], 'empty.txt', { type: 'text/plain' }))).toEqual({
      valid: false,
      reason: 'size',
    });

    const oversizedImage = new File(['x'], 'huge.png', { type: 'image/png' });
    Object.defineProperty(oversizedImage, 'size', { value: MAX_IMAGE_DOC_BYTES + 1 });
    expect(isSupportedFile(oversizedImage)).toEqual({ valid: false, reason: 'size' });

    const validAudio = new File(['x'], 'note.wav', { type: 'audio/wav' });
    Object.defineProperty(validAudio, 'size', { value: MAX_IMAGE_DOC_BYTES + 100 });
    expect(isSupportedFile(validAudio)).toEqual({ valid: true });

    const oversizedAudio = new File(['x'], 'long.wav', { type: 'audio/wav' });
    Object.defineProperty(oversizedAudio, 'size', { value: MAX_AUDIO_BYTES + 1 });
    expect(isSupportedFile(oversizedAudio)).toEqual({ valid: false, reason: 'size' });

    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');

    expect(getExtensionForAudioMime('audio/wav')).toBe('.wav');
    expect(getExtensionForAudioMime('audio/ogg')).toBe('.ogg');
    expect(getExtensionForAudioMime('audio/mp4')).toBe('.m4a');
    expect(getExtensionForAudioMime('audio/mpeg')).toBe('.mp3');
    expect(getExtensionForAudioMime('audio/webm')).toBe('.webm');
  });

  it('stages, replaces, removes, and cleans up attachments in useAttachmentStaging', async () => {
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:preview-1');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const onError = vi.fn();

    const { result, unmount } = renderHook(() => useAttachmentStaging(onError));

    const validDoc = new File(['report notes'], 'notes.txt', { type: 'text/plain' });
    const validImg = new File(['img'], 'scene.png', { type: 'image/png' });
    const invalidExe = new File(['mz'], 'bad.exe', { type: 'application/octet-stream' });

    await act(async () => {
      await result.current.addFiles([validDoc, validImg, invalidExe]);
    });

    expect(onError).toHaveBeenCalledWith('workspace.errors.invalidType');
    expect(result.current.attachments).toHaveLength(2);
    expect(createUrlSpy).toHaveBeenCalledTimes(1);

    const imgId = result.current.attachments[1].id;
    act(() => {
      result.current.removeAttachment(imgId);
    });
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:preview-1');
    expect(result.current.attachments).toHaveLength(1);

    const tooMany = Array.from({ length: MAX_ATTACHMENTS }, (_, i) =>
      new File(['x'], `doc-${i}.txt`, { type: 'text/plain' }),
    );
    await act(async () => {
      await result.current.addFiles(tooMany);
    });
    expect(onError).toHaveBeenLastCalledWith('workspace.errors.tooManyFiles');

    const replacement = new File(['audio'], 'clip.wav', { type: 'audio/wav' });
    act(() => {
      result.current.replaceAttachments(replacement, 'audio');
    });
    expect(result.current.attachments).toHaveLength(1);
    expect(result.current.attachments[0].kind).toBe('audio');

    act(() => {
      result.current.clearAttachments();
    });
    expect(result.current.attachments).toHaveLength(0);

    unmount();
  });

  it('surfaces attachment processing failures and revokes partial preview URLs', async () => {
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValueOnce('blob:partial-preview')
      .mockImplementationOnce(() => {
        throw new Error('Preview URL creation failed');
      });
    const onError = vi.fn();
    const { result } = renderHook(() => useAttachmentStaging(onError));

    await act(async () => {
      await result.current.addFiles([
        new File(['image'], 'first.png', { type: 'image/png' }),
        new File(['image'], 'second.png', { type: 'image/png' }),
      ]);
    });

    expect(onError).toHaveBeenCalledWith('workspace.errors.generic');
    expect(result.current.attachments).toHaveLength(0);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:partial-preview');
    expect(createUrlSpy).toHaveBeenCalledTimes(2);
  });

  it('handles unsupported MediaRecorder, mic denial, and successful recording in useAudioRecorder', async () => {
    const onRecorded = vi.fn();
    const onError = vi.fn();

    // Case 1: MediaRecorder unavailable
    vi.stubGlobal('MediaRecorder', undefined);
    const { result: unsupportedResult } = renderHook(() => useAudioRecorder(onRecorded, onError));
    await act(async () => {
      await unsupportedResult.current.startAudioRecording();
    });
    expect(onError).toHaveBeenCalledWith('workspace.microphoneError');

    // Case 2: Permission denied
    const getUserMediaMock = vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaMock },
    });
    class StubRecorder {
      static isTypeSupported = () => true;
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      stream: MediaStream;
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      constructor(stream: MediaStream) {
        this.stream = stream;
      }
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['audio-bytes'], { type: 'audio/webm' }) });
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', StubRecorder);

    const { result: deniedResult } = renderHook(() => useAudioRecorder(onRecorded, onError));
    await act(async () => {
      await deniedResult.current.startAudioRecording();
    });
    expect(onError).toHaveBeenLastCalledWith('workspace.microphoneError');

    // Case 3: Successful start + stop recording
    const stopTrack = vi.fn();
    getUserMediaMock.mockResolvedValue({
      getTracks: () => [{ stop: stopTrack }],
    });

    const { result: okResult } = renderHook(() => useAudioRecorder(onRecorded, onError));
    await act(async () => {
      await okResult.current.startAudioRecording();
    });
    expect(okResult.current.isRecording).toBe(true);

    act(() => {
      okResult.current.stopAudioRecording();
    });
    expect(okResult.current.isRecording).toBe(false);
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(onRecorded).toHaveBeenCalledTimes(1);
    expect(onRecorded.mock.calls[0][0].name).toMatch(/^voice-note-\d+\.webm$/);
  });

  it('exports localized PDFs with null location and non-Latin canvas fallback', () => {
    const canvasContexts: Array<{
      font: string;
      fillText: ReturnType<typeof vi.fn>;
    }> = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      const context = {
        font: '',
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        textBaseline: '',
        textAlign: 'left',
        direction: 'ltr',
        measureText: (txt: string) => ({ width: txt.length * 6 }),
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        fillText: vi.fn(),
      };
      canvasContexts.push(context);
      return context as unknown as CanvasRenderingContext2D;
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');

    const report: IncidentReport = {
      id: 'SAH-20261213-NL99',
      createdAt: '2026-12-13T10:00:00.000Z',
      outputLanguage: 'hi',
      detectedLanguage: 'Hindi',
      category: 'medical_emergency',
      summary: 'चिकित्सा सहायता की आवश्यकता है।',
      reportedLocation: null,
      evidenceSummary: [],
      analysis: {
        detectedLanguage: 'Hindi',
        outputLanguage: 'hi',
        mainProblem: 'सड़क दुर्घटना',
        category: 'road_accident',
        summary: 'चिकित्सा सहायता की आवश्यकता है।',
        urgency: 'CRITICAL',
        urgencyRationale: 'तत्काल एम्बुलेंस आवश्यक।',
        confidence: 88,
        confirmedFacts: Array.from(
          { length: 25 },
          (_, index) => `${index}: ${'लंबी जानकारी '.repeat(45)}`,
        ),
        observations: [],
        aiInterpretations: [],
        potentialRisks: ['यातायात अवरुद्ध'],
        unknownInformation: ['घायलों की संख्या'],
        affectedPeople: [],
        location: null,
        immediateActions: [],
        nextSteps: [],
        coordinationRequirements: [],
        followUpActions: [],
        requiredResources: [],
        safetyWarnings: ['सुरक्षित दूरी बनाए रखें'],
        requiresHumanVerification: true,
      },
      recommendedResources: [],
      verificationSources: [],
      redactedForPublicShare: true,
      preliminaryNotice: 'Preliminary notice',
    };

    downloadReportAsPdf(report, { locale: 'hi', dir: 'ltr' });
    expect(addImageMock).toHaveBeenCalled();
    expect(saveMock).toHaveBeenCalledWith('SAH-20261213-NL99.pdf');
    const textContexts = canvasContexts.filter((context) => context.fillText.mock.calls.length > 0);
    expect(textContexts.length).toBeGreaterThan(1);
    expect(textContexts.every((context) => context.font.includes('Plus Jakarta Sans'))).toBe(true);
  });
});
