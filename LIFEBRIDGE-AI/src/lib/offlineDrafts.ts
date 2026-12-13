import type { LanguageCode } from '../../shared/schemas';

export interface DraftAttachment {
  name: string;
  type: string;
  size: number;
  blob: Blob;
}

export interface OfflineDraft {
  id: string;
  submissionId: string;
  description: string;
  reportedLocation: string;
  outputLanguage?: LanguageCode;
  attachments: DraftAttachment[];
  createdAt: string;
  updatedAt: string;
}

const DATABASE_NAME = 'lifebridge-offline-drafts';
const STORE_NAME = 'drafts';

function openDraftDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('This browser does not support local offline draft storage.'));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Unable to open local draft storage.'));
    request.onblocked = () => reject(new Error('Local draft storage is blocked by another browser tab.'));
  });
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDraftDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, mode);
        const request = operation(transaction.objectStore(STORE_NAME));
        let result: T;
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () =>
          reject(request.error || new Error('Unable to access locally saved drafts.'));
        transaction.oncomplete = () => {
          database.close();
          resolve(result);
        };
        transaction.onerror = () => {
          database.close();
          reject(transaction.error || new Error('Local draft storage transaction failed.'));
        };
        transaction.onabort = () => {
          database.close();
          reject(transaction.error || new Error('Local draft storage transaction was cancelled.'));
        };
      }),
    (error: unknown) => Promise.reject(error),
  );
}

export async function listOfflineDrafts(): Promise<OfflineDraft[]> {
  const drafts = await runTransaction('readonly', (store) => store.getAll());
  return drafts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveOfflineDraft(draft: OfflineDraft): Promise<IDBValidKey> {
  return runTransaction('readwrite', (store) => store.put(draft));
}

export function deleteOfflineDraft(id: string): Promise<undefined> {
  return runTransaction('readwrite', (store) => store.delete(id));
}

export function createDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
