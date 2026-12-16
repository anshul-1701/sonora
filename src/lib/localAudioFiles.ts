import { Track } from '../types/music';

const LOCAL_DB_NAME = 'sonora_local_audio_v1';
const LOCAL_DB_VERSION = 1;
const LOCAL_STORE = 'local_tracks';

export interface LocalAudioRecord {
  id: string;
  track: Track;
  fileBlob: Blob;
  fileName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  addedAt: number;
}

interface ParsedAudioTags {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  year?: number;
  artworkDataUrl?: string;
  durationSec?: number;
}

const SUPPORTED_EXT_RE = /\.(mp3|wav|m4a)$/i;

export function isSupportedLocalAudioFile(file: File): boolean {
  if (SUPPORTED_EXT_RE.test(file.name)) return true;
  const mime = (file.type || '').toLowerCase();
  return (
    mime === 'audio/mpeg' ||
    mime === 'audio/mp3' ||
    mime === 'audio/wav' ||
    mime === 'audio/x-wav' ||
    mime === 'audio/wave' ||
    mime === 'audio/mp4' ||
    mime === 'audio/x-m4a' ||
    mime === 'audio/m4a' ||
    mime === 'audio/aac'
  );
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LOCAL_STORE)) {
        db.createObjectStore(LOCAL_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listLocalAudioRecords(): Promise<LocalAudioRecord[]> {
  const db = await openLocalDb();
  const records = await new Promise<LocalAudioRecord[]>((resolve, reject) => {
    const tx = db.transaction(LOCAL_STORE, 'readonly');
    const req = tx.objectStore(LOCAL_STORE).getAll();
    req.onsuccess = () => resolve((req.result as LocalAudioRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return records.sort((a, b) => b.addedAt - a.addedAt);
}

export async function getLocalAudioRecord(id: string): Promise<LocalAudioRecord | null> {
  const db = await openLocalDb();
  const record = await new Promise<LocalAudioRecord | null>((resolve, reject) => {
    const tx = db.transaction(LOCAL_STORE, 'readonly');
    const req = tx.objectStore(LOCAL_STORE).get(id);
    req.onsuccess = () => resolve((req.result as LocalAudioRecord | undefined) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return record;
}

export async function putLocalAudioRecord(record: LocalAudioRecord): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LOCAL_STORE, 'readwrite');
    tx.objectStore(LOCAL_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteLocalAudioRecord(id: string): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LOCAL_STORE, 'readwrite');
    tx.objectStore(LOCAL_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearLocalAudioRecords(): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LOCAL_STORE, 'readwrite');
    tx.objectStore(LOCAL_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function decodeTextBytes(bytes: Uint8Array, encodingByte: number): string {
  try {
    if (encodingByte === 1 || encodingByte === 2) {
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2)).replace(/\0+$/, '').trim();
      }
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2)).replace(/\0+$/, '').trim();
      }
      return new TextDecoder(encodingByte === 2 ? 'utf-16be' : 'utf-16le')
        .decode(bytes)
        .replace(/\0+$/, '')
        .trim();
    }
    if (encodingByte === 3) {
      return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/, '').trim();
    }
    return new TextDecoder('latin1').decode(bytes).replace(/\0+$/, '').trim();
  } catch {
    return new TextDecoder().decode(bytes).replace(/\0+$/, '').trim();
  }
}

function readSynchsafeInt(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function uint8ToDataUrl(bytes: Uint8Array, mime: string): string | undefined {
  if (bytes.length < 16 || bytes.length > 3 * 1024 * 1024) return undefined;
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function parseId3v2FromBuffer(buffer: ArrayBuffer): ParsedAudioTags {
  const tags: ParsedAudioTags = {};
  if (buffer.byteLength < 10) return tags;
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Check "ID3" magic header
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return tags;

  const majorVersion = bytes[3];
  const flags = bytes[5];
  const tagSize = readSynchsafeInt(view, 6);
  const endOffset = Math.min(buffer.byteLength, 10 + tagSize);

  let pos = 10;
  // Skip extended header if present
  if (majorVersion >= 3 && (flags & 0x40) !== 0 && pos + 4 <= endOffset) {
    const extSize = majorVersion === 4 ? readSynchsafeInt(view, pos) : view.getUint32(pos, false);
    pos += extSize + (majorVersion === 3 ? 4 : 0);
  }

  while (pos < endOffset) {
    if (majorVersion === 2) {
      if (pos + 6 > endOffset) break;
      const frameId = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2]);
      if (frameId === '\0\0\0') break;
      const frameSize = (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
      pos += 6;
      if (frameSize <= 0 || pos + frameSize > endOffset) break;
      const frameData = bytes.subarray(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'TT2' && frameData.length > 1) {
        tags.title = decodeTextBytes(frameData.subarray(1), frameData[0]);
      } else if (frameId === 'TP1' && frameData.length > 1) {
        tags.artist = decodeTextBytes(frameData.subarray(1), frameData[0]);
      } else if (frameId === 'TAL' && frameData.length > 1) {
        tags.album = decodeTextBytes(frameData.subarray(1), frameData[0]);
      } else if (frameId === 'TCO' && frameData.length > 1) {
        tags.genre = decodeTextBytes(frameData.subarray(1), frameData[0]);
      } else if (frameId === 'TYE' && frameData.length > 1) {
        const y = Number.parseInt(decodeTextBytes(frameData.subarray(1), frameData[0]).slice(0, 4), 10);
        if (y >= 1900 && y <= 2100) tags.year = y;
      }
      continue;
    }

    if (pos + 10 > endOffset) break;
    const frameId = String.fromCharCode(bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]);
    if (frameId === '\0\0\0\0' || !/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      majorVersion === 4 ? readSynchsafeInt(view, pos + 4) : view.getUint32(pos + 4, false);
    pos += 10;
    if (frameSize <= 0 || pos + frameSize > endOffset) break;

    const frameData = bytes.subarray(pos, pos + frameSize);
    pos += frameSize;

    if (frameId === 'TIT2' && frameData.length > 1) {
      tags.title = decodeTextBytes(frameData.subarray(1), frameData[0]);
    } else if (frameId === 'TPE1' && frameData.length > 1) {
      tags.artist = decodeTextBytes(frameData.subarray(1), frameData[0]);
    } else if (frameId === 'TALB' && frameData.length > 1) {
      tags.album = decodeTextBytes(frameData.subarray(1), frameData[0]);
    } else if (frameId === 'TCON' && frameData.length > 1) {
      const rawGenre = decodeTextBytes(frameData.subarray(1), frameData[0]);
      tags.genre = rawGenre.replace(/^\(\d+\)/, '').trim() || rawGenre;
    } else if ((frameId === 'TYER' || frameId === 'TDRC') && frameData.length > 1) {
      const y = Number.parseInt(decodeTextBytes(frameData.subarray(1), frameData[0]).slice(0, 4), 10);
      if (y >= 1900 && y <= 2100) tags.year = y;
    } else if (frameId === 'APIC' && frameData.length > 8 && !tags.artworkDataUrl) {
      const enc = frameData[0];
      let i = 1;
      while (i < frameData.length && frameData[i] !== 0) i++;
      const mime = new TextDecoder('latin1').decode(frameData.subarray(1, i)) || 'image/jpeg';
      i += 2; // skip null + picture type byte
      if (enc === 1 || enc === 2) {
        while (i + 1 < frameData.length && !(frameData[i] === 0 && frameData[i + 1] === 0)) {
          i += 2;
        }
        i += 2;
      } else {
        while (i < frameData.length && frameData[i] !== 0) i++;
        i += 1;
      }
      if (i < frameData.length) {
        const imgMime = mime.startsWith('image/') ? mime : 'image/jpeg';
        tags.artworkDataUrl = uint8ToDataUrl(frameData.subarray(i), imgMime);
      }
    }
  }

  return tags;
}

function parseId3v1FromTail(buffer: ArrayBuffer): ParsedAudioTags {
  const tags: ParsedAudioTags = {};
  if (buffer.byteLength < 128) return tags;
  const bytes = new Uint8Array(buffer, buffer.byteLength - 128, 128);
  if (bytes[0] !== 0x54 || bytes[1] !== 0x41 || bytes[2] !== 0x47) return tags; // "TAG"

  const dec = (start: number, len: number) =>
    new TextDecoder('latin1').decode(bytes.subarray(start, start + len)).replace(/\0.*$/, '').trim();

  const title = dec(3, 30);
  const artist = dec(33, 30);
  const album = dec(63, 30);
  const yearStr = dec(93, 4);
  if (title) tags.title = title;
  if (artist) tags.artist = artist;
  if (album) tags.album = album;
  const y = Number.parseInt(yearStr, 10);
  if (y >= 1900 && y <= 2100) tags.year = y;
  return tags;
}

function readAscii(bytes: Uint8Array, offset: number, len: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + len));
}

function parseMp4Ilst(bytes: Uint8Array, view: DataView, start: number, end: number): ParsedAudioTags {
  const tags: ParsedAudioTags = {};
  let pos = start;
  while (pos + 8 <= end) {
    const size = view.getUint32(pos, false);
    if (size < 8 || pos + size > end) break;
    const atomType = readAscii(bytes, pos + 4, 4);

    // Search inside 'data' sub-atom
    let dataPos = pos + 8;
    while (dataPos + 8 <= pos + size) {
      const subSize = view.getUint32(dataPos, false);
      if (subSize < 8 || dataPos + subSize > pos + size) break;
      const subType = readAscii(bytes, dataPos + 4, 4);
      if (subType === 'data' && subSize > 16) {
        const typeFlag = view.getUint32(dataPos + 8, false) & 0xffffff;
        const payload = bytes.subarray(dataPos + 16, dataPos + subSize);
        if (atomType === '\xA9nam') {
          tags.title = new TextDecoder('utf-8').decode(payload).trim();
        } else if (atomType === '\xA9ART' || atomType === 'aART') {
          if (!tags.artist) tags.artist = new TextDecoder('utf-8').decode(payload).trim();
        } else if (atomType === '\xA9alb') {
          tags.album = new TextDecoder('utf-8').decode(payload).trim();
        } else if (atomType === '\xA9gen') {
          tags.genre = new TextDecoder('utf-8').decode(payload).trim();
        } else if (atomType === '\xA9day') {
          const y = Number.parseInt(new TextDecoder('utf-8').decode(payload).slice(0, 4), 10);
          if (y >= 1900 && y <= 2100) tags.year = y;
        } else if (atomType === 'covr' && !tags.artworkDataUrl) {
          const imgMime = typeFlag === 14 ? 'image/png' : 'image/jpeg';
          tags.artworkDataUrl = uint8ToDataUrl(payload, imgMime);
        }
      }
      dataPos += subSize;
    }

    pos += size;
  }
  return tags;
}

function findMp4Tags(buffer: ArrayBuffer): ParsedAudioTags {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  const walk = (start: number, end: number): ParsedAudioTags | null => {
    let pos = start;
    while (pos + 8 <= end) {
      const size = view.getUint32(pos, false);
      if (size < 8 || pos + size > end) break;
      const type = readAscii(bytes, pos + 4, 4);

      if (type === 'ilst') {
        return parseMp4Ilst(bytes, view, pos + 8, pos + size);
      }
      if (type === 'moov' || type === 'udta') {
        const found = walk(pos + 8, pos + size);
        if (found) return found;
      }
      if (type === 'meta' && pos + 12 <= pos + size) {
        // MP4 'meta' atom has a 4-byte version+flags header
        const found = walk(pos + 12, pos + size);
        if (found) return found;
      }
      pos += size;
    }
    return null;
  };

  return walk(0, buffer.byteLength) || {};
}

function parseWavTags(buffer: ArrayBuffer): ParsedAudioTags {
  const tags: ParsedAudioTags = {};
  if (buffer.byteLength < 12) return tags;
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'WAVE') return tags;

  let byteRate = 0;
  let dataSize = 0;
  let pos = 12;

  while (pos + 8 <= buffer.byteLength) {
    const chunkId = readAscii(bytes, pos, 4);
    const chunkSize = view.getUint32(pos + 4, true);
    const chunkStart = pos + 8;
    const chunkEnd = Math.min(buffer.byteLength, chunkStart + chunkSize);

    if (chunkId === 'fmt ' && chunkSize >= 16) {
      byteRate = view.getUint32(chunkStart + 8, true);
    } else if (chunkId === 'data') {
      dataSize = chunkSize;
    } else if ((chunkId === 'id3 ' || chunkId === 'ID3 ') && chunkEnd > chunkStart + 10) {
      Object.assign(tags, parseId3v2FromBuffer(buffer.slice(chunkStart, chunkEnd)));
    } else if (chunkId === 'LIST' && chunkSize >= 4 && readAscii(bytes, chunkStart, 4) === 'INFO') {
      let infoPos = chunkStart + 4;
      while (infoPos + 8 <= chunkEnd) {
        const subId = readAscii(bytes, infoPos, 4);
        const subSize = view.getUint32(infoPos + 4, true);
        const subStart = infoPos + 8;
        const subEnd = Math.min(chunkEnd, subStart + subSize);
        const val = new TextDecoder('utf-8').decode(bytes.subarray(subStart, subEnd)).replace(/\0+$/, '').trim();
        if (val) {
          if (subId === 'INAM') tags.title = tags.title || val;
          else if (subId === 'IART') tags.artist = tags.artist || val;
          else if (subId === 'IPRD') tags.album = tags.album || val;
          else if (subId === 'IGNR') tags.genre = tags.genre || val;
          else if (subId === 'ICRD') {
            const y = Number.parseInt(val.slice(0, 4), 10);
            if (y >= 1900 && y <= 2100) tags.year = tags.year || y;
          }
        }
        infoPos += 8 + subSize + (subSize % 2);
      }
    }

    pos += 8 + chunkSize + (chunkSize % 2);
  }

  if (byteRate > 0 && dataSize > 0) {
    tags.durationSec = dataSize / byteRate;
  }
  return tags;
}

async function probeAudioDurationSec(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';

    const cleanup = (sec: number) => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) && sec > 0 ? sec : 0);
    };

    const timer = window.setTimeout(() => cleanup(0), 4000);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      cleanup(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup(0);
    };
    audio.src = url;
  });
}

function parseFilenameFallback(fileName: string, relativePath: string): {
  title: string;
  artist: string;
  album: string;
} {
  const baseName = fileName.replace(SUPPORTED_EXT_RE, '').trim();
  const cleanBase = baseName.replace(/^\d{1,3}[\s._-]+/, '').trim() || baseName;

  let artist = 'Local Artist';
  let title = cleanBase;
  const dashIdx = cleanBase.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < cleanBase.length - 3) {
    artist = cleanBase.slice(0, dashIdx).trim();
    title = cleanBase.slice(dashIdx + 3).trim();
  }

  const parts = relativePath.split('/').filter(Boolean);
  const album = parts.length >= 2 ? parts[parts.length - 2] : 'Local Device';

  return { title: title || fileName, artist, album };
}

async function extractFileMetadata(file: File, relativePath: string): Promise<ParsedAudioTags> {
  const lowerName = file.name.toLowerCase();
  const headSlice = await file.slice(0, Math.min(file.size, 2 * 1024 * 1024)).arrayBuffer();
  let parsed: ParsedAudioTags = {};

  if (lowerName.endsWith('.mp3') || file.type === 'audio/mpeg') {
    parsed = parseId3v2FromBuffer(headSlice);
    if (!parsed.title || !parsed.artist) {
      const tailSlice = await file.slice(Math.max(0, file.size - 128), file.size).arrayBuffer();
      const v1 = parseId3v1FromTail(tailSlice);
      parsed = { ...v1, ...parsed };
    }
  } else if (lowerName.endsWith('.m4a') || file.type.includes('mp4') || file.type.includes('m4a')) {
    parsed = findMp4Tags(headSlice);
    // Some m4a encoders place 'moov' atom at the end of the file
    if (!parsed.title && file.size > 2 * 1024 * 1024) {
      const tailSlice = await file.slice(Math.max(0, file.size - 2 * 1024 * 1024), file.size).arrayBuffer();
      parsed = findMp4Tags(tailSlice);
    }
  } else if (lowerName.endsWith('.wav') || file.type.includes('wav')) {
    parsed = parseWavTags(headSlice);
  }

  if (!parsed.durationSec || parsed.durationSec <= 0) {
    parsed.durationSec = await probeAudioDurationSec(file);
  }

  // Also ensure fallback metadata defaults from filename/folder
  const fallback = parseFilenameFallback(file.name, relativePath);
  return {
    title: parsed.title || fallback.title,
    artist: parsed.artist || fallback.artist,
    album: parsed.album || fallback.album,
    genre: parsed.genre || 'Local Audio',
    year: parsed.year || new Date(file.lastModified || Date.now()).getFullYear(),
    artworkDataUrl: parsed.artworkDataUrl,
    durationSec: parsed.durationSec || 0,
  };
}

export async function ingestLocalAudioFiles(
  files: File[],
  onProgress?: (completed: number, total: number) => void,
): Promise<{ added: LocalAudioRecord[]; skipped: number }> {
  const supported = files.filter(isSupportedLocalAudioFile);
  const skipped = files.length - supported.length;
  const added: LocalAudioRecord[] = [];

  for (let i = 0; i < supported.length; i++) {
    const file = supported[i];
    const relPath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const meta = await extractFileMetadata(file, relPath);

    const stableKey = `${relPath}__${file.size}__${file.lastModified}`
      .toLowerCase()
      .replace(/[^a-z0-9_.-]+/g, '_');
    const id = `local_${stableKey}`;

    const releaseYear = meta.year || new Date().getFullYear();
    const durationMs = Math.round((meta.durationSec || 0) * 1000);

    const track: Track = {
      id,
      title: meta.title || file.name,
      artist: meta.artist || 'Local Artist',
      album: meta.album || 'Local Device',
      genre: meta.genre || 'Local Audio',
      moods: ['Local'],
      artworkUrl: meta.artworkDataUrl || '',
      previewUrl: `local://${id}`,
      durationMs,
      releaseDate: `${releaseYear}-01-01`,
      releaseYear,
      releaseEra: String(releaseYear),
      source: 'local-file',
    };

    const record: LocalAudioRecord = {
      id,
      track,
      fileBlob: file,
      fileName: file.name,
      relativePath: relPath,
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      addedAt: Date.now() + i,
    };

    await putLocalAudioRecord(record);
    added.push(record);
    onProgress?.(i + 1, supported.length);
  }

  return { added, skipped };
}

async function readAllDirectoryEntries(
  reader: FileSystemDirectoryReader,
): Promise<FileSystemEntry[]> {
  const entries: FileSystemEntry[] = [];
  let batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
    reader.readEntries(resolve, reject),
  );
  while (batch.length > 0) {
    entries.push(...batch);
    batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    );
  }
  return entries;
}

async function traverseEntry(entry: FileSystemEntry, pathPrefix = ''): Promise<File[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    const file = await new Promise<File>((resolve, reject) => fileEntry.file(resolve, reject));
    const rel = pathPrefix ? `${pathPrefix}/${file.name}` : file.name;
    try {
      Object.defineProperty(file, 'webkitRelativePath', { value: rel });
    } catch {
      // Ignore if read-only in strict runtimes
    }
    return [file];
  }

  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const reader = dirEntry.createReader();
    const children = await readAllDirectoryEntries(reader);
    const nextPrefix = pathPrefix ? `${pathPrefix}/${entry.name}` : entry.name;
    const nested = await Promise.all(children.map((c) => traverseEntry(c, nextPrefix)));
    return nested.flat();
  }

  return [];
}

export async function extractFilesFromDataTransfer(dataTransfer: DataTransfer): Promise<File[]> {
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => Boolean(entry));

  if (entries.length > 0) {
    const nested = await Promise.all(entries.map((entry) => traverseEntry(entry)));
    return nested.flat();
  }

  return Array.from(dataTransfer.files || []);
}
