// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteOfflineDraft,
  listOfflineDrafts,
  saveOfflineDraft,
  type OfflineDraft,
} from '../src/lib/offlineDrafts';

const DATABASE_NAME = 'lifebridge-offline-drafts';
const browserBlob = globalThis.Blob;

function clearDraftDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DATABASE_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error || new Error('Unable to clear test drafts.'));
    request.onblocked = () => reject(new Error('Test draft database deletion was blocked.'));
  });
}

function makeDraft(id: string, updatedAt: string): OfflineDraft {
  return {
    id,
    submissionId: `submission-${id}`,
    description: `Description for ${id}`,
    reportedLocation: 'Sector 4',
    outputLanguage: 'en',
    attachments: [],
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt,
  };
}

describe('offline draft IndexedDB persistence', () => {
  beforeEach(async () => {
    Object.defineProperty(globalThis, 'Blob', { configurable: true, value: NodeBlob });
    await clearDraftDatabase();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(globalThis, 'Blob', { configurable: true, value: browserBlob });
  });

  it('saves and lists drafts newest-first with supported attachment blobs', async () => {
    const older = makeDraft('draft-old', '2026-01-01T11:00:00.000Z');
    const newer = {
      ...makeDraft('draft-new', '2026-01-01T12:00:00.000Z'),
      attachments: [
        {
          name: 'scene.png',
          type: 'image/png',
          size: 10,
          blob: new Blob(['image data'], { type: 'image/png' }),
        },
      ],
    };

    await saveOfflineDraft(older);
    await saveOfflineDraft(newer);

    const saved = await listOfflineDrafts();
    expect(saved.map((draft) => draft.id)).toEqual(['draft-new', 'draft-old']);
    expect(saved[0].attachments[0]).toMatchObject({
      name: 'scene.png',
      type: 'image/png',
      size: 10,
    });
    expect(saved[0].attachments[0].blob).toBeInstanceOf(NodeBlob);
    expect(saved[0].attachments[0].blob.size).toBe(10);
  });

  it('updates an existing draft by ID and deletes it without affecting other drafts', async () => {
    await saveOfflineDraft(makeDraft('draft-1', '2026-01-01T11:00:00.000Z'));
    await saveOfflineDraft(makeDraft('draft-2', '2026-01-01T12:00:00.000Z'));
    await saveOfflineDraft({
      ...makeDraft('draft-1', '2026-01-01T13:00:00.000Z'),
      description: 'Updated description',
    });

    expect(await listOfflineDrafts()).toHaveLength(2);
    const saved = await listOfflineDrafts();
    expect(saved.find((draft) => draft.id === 'draft-1')?.description).toBe('Updated description');

    await deleteOfflineDraft('draft-1');
    expect((await listOfflineDrafts()).map((draft) => draft.id)).toEqual(['draft-2']);
  });

  it('reports unsupported browser storage instead of silently losing drafts', async () => {
    vi.stubGlobal('indexedDB', undefined);

    await expect(listOfflineDrafts()).rejects.toThrow(
      'This browser does not support local offline draft storage.',
    );
  });
});
