import type { QueueItem } from './types';

const DB_NAME = 'meme-machine';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const STATE_KEY = 'playlist';

interface PersistedQueueItem extends Omit<QueueItem, 'objectUrl' | 'file'> {
  sourceType: 'remote' | 'local';
  blob?: Blob;
}

interface PersistedState {
  queue: PersistedQueueItem[];
  currentIndex: number;
  autonext: boolean;
  savedAt: number;
}

export interface RestoredState {
  queue: QueueItem[];
  currentIndex: number;
  autonext: boolean;
}

export async function savePlaylistState(state: {
  queue: QueueItem[];
  currentIndex: number;
  autonext: boolean;
}): Promise<void> {
  const db = await openDatabase();
  const persisted: PersistedState = {
    queue: state.queue.map(toPersistedItem),
    currentIndex: state.currentIndex,
    autonext: state.autonext,
    savedAt: Date.now()
  };

  await writeStore(db, persisted);
  db.close();
}

export async function loadPlaylistState(): Promise<RestoredState | undefined> {
  const db = await openDatabase();
  const persisted = await readStore(db);
  db.close();

  if (!persisted) return undefined;

  return {
    queue: persisted.queue.map(fromPersistedItem),
    currentIndex: persisted.currentIndex,
    autonext: persisted.autonext
  };
}

export async function clearPlaylistState(): Promise<void> {
  const db = await openDatabase();
  await deleteStore(db);
  db.close();
}

function toPersistedItem(item: QueueItem): PersistedQueueItem {
  const { objectUrl, file, ...rest } = item;
  const sourceType = file || objectUrl ? 'local' : 'remote';

  return {
    ...rest,
    url: sourceType === 'local' ? item.fileName ?? item.title ?? 'local media' : item.url,
    mediaUrl: sourceType === 'local' ? undefined : item.mediaUrl,
    sourceType,
    blob: sourceType === 'local' ? file : undefined
  };
}

function fromPersistedItem(item: PersistedQueueItem): QueueItem {
  const { sourceType, blob, ...rest } = item;

  if (sourceType === 'local' && blob) {
    const file =
      blob instanceof File
        ? blob
        : new File([blob], item.fileName ?? item.title ?? 'local-media', {
            type: item.mimeType || blob.type
          });
    const objectUrl = URL.createObjectURL(file);

    return {
      ...rest,
      url: objectUrl,
      mediaUrl: objectUrl,
      objectUrl,
      file,
      mimeType: item.mimeType || file.type,
      fileName: item.fileName ?? file.name
    };
  }

  return {
    ...rest,
    mediaUrl: item.mediaUrl
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB.'));
  });
}

function writeStore(db: IDBDatabase, state: PersistedState): Promise<void> {
  return transactionPromise(db, 'readwrite', (store) => {
    store.put(state, STATE_KEY);
  });
}

function readStore(db: IDBDatabase): Promise<PersistedState | undefined> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(STATE_KEY);

    request.onsuccess = () => resolve(request.result as PersistedState | undefined);
    request.onerror = () => reject(request.error ?? new Error('Could not read saved playlist.'));
  });
}

function deleteStore(db: IDBDatabase): Promise<void> {
  return transactionPromise(db, 'readwrite', (store) => {
    store.delete(STATE_KEY);
  });
}

function transactionPromise(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);

    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));

    action(transaction.objectStore(STORE_NAME));
  });
}
