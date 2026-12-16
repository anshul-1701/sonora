import { LyricsData, OfflineTrackRecord, Track } from '../types/music';

const DB_NAME = 'sonora_offline_vault';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveTrackOffline(track: Track, lyrics: LyricsData | null = null): Promise<OfflineTrackRecord> {
  const fetchUrl = track.previewUrl.startsWith('/api/')
    ? track.previewUrl
    : `/api/audio-proxy?url=${encodeURIComponent(track.previewUrl)}`;
  const response = await fetch(fetchUrl);
  if (!response.ok) {
    throw new Error('Failed to download audio stream for offline listening.');
  }
  const audioBlob = await response.blob();
  const record: OfflineTrackRecord = {
    id: track.id,
    track,
    audioBlob,
    lyrics,
    savedAt: Date.now(),
    sizeBytes: audioBlob.size,
  };

  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return record;
}

export async function removeOfflineTrack(trackId: string): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getOfflineTrack(trackId: string): Promise<OfflineTrackRecord | null> {
  const db = await openVaultDb();
  const record = await new Promise<OfflineTrackRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(trackId);
    req.onsuccess = () => resolve((req.result as OfflineTrackRecord | undefined) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return record;
}

export async function listOfflineTracks(): Promise<OfflineTrackRecord[]> {
  const db = await openVaultDb();
  const records = await new Promise<OfflineTrackRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as OfflineTrackRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return records.sort((a, b) => b.savedAt - a.savedAt);
}
