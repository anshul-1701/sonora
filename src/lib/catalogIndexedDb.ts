import { Track } from '../types/music';

export type CatalogLanguageCategory =
  | 'Punjabi'
  | 'Old Hindi Melodies'
  | 'Trending Hindi'
  | 'English & Global';

export const CATALOG_CATEGORIES: readonly CatalogLanguageCategory[] = [
  'Punjabi',
  'Old Hindi Melodies',
  'Trending Hindi',
  'English & Global',
] as const;

export const CATALOG_TARGET_COUNT = 100_000;

export interface CatalogTrackRecord {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  album: string;
  language: CatalogLanguageCategory;
  eraOrMood: string;
  durationSec: number;
  thumbnail: string;
  addedAt: number;
  genre?: string;
  source?: string;
  previewUrl?: string;
  releaseYear?: number;
  artistLower: string;
  tokens: string[];
}

export interface CatalogTrackInput {
  id?: string;
  videoId?: string;
  title: string;
  artist: string;
  album?: string;
  language?: CatalogLanguageCategory;
  eraOrMood?: string;
  durationSec?: number;
  thumbnail?: string;
  addedAt?: number;
  genre?: string;
  source?: string;
  previewUrl?: string;
  releaseYear?: number;
}

export interface CatalogStats {
  total: number;
  target: number;
  byLanguage: Record<CatalogLanguageCategory, number>;
}

export interface CatalogQueryOptions {
  query?: string;
  category?: 'All' | CatalogLanguageCategory;
  eraOrMood?: string;
  offset?: number;
  limit?: number;
}

export interface CatalogQueryResult {
  tracks: Track[];
  total: number;
  hasMore: boolean;
  elapsedMs: number;
}

export interface HarvestCursorState {
  round: number;
  queryIndex: number;
  page: number;
  updatedAt: number;
}

const DB_NAME = 'sonora_catalog_db';
const DB_VERSION = 1;
const TRACKS_STORE = 'tracks';
const META_STORE = 'meta';

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

const PUNJABI_CLASSIFY_RE =
  /\b(punjabi|bhangra|jatt|karan aujla|cheema y|navaan sandhu|navan sandhu|diljit dosanjh|diljeet dosanjh|shubh|ap dhillon|sidhu moose|moosewala|amrinder gill|jazzy b|arjan dhillon|prem dhillon|jordan sandhu|satbir aujla|babbu maan|gurdas maan|garry sandhu|guru randhawa|gippy grewal|parmish verma|hardy sandhu|nimrat khaira|ammy virk|sharry mann|mankirt aulakh|satinder sartaaj|satinder sartaj|prabh gill|jass manak|talwiinder|talwinder|ranjit bawa|tarsem jassar|kulbir jhinjer|sunanda sharma|jasmine sandlas|bohemia|kulwinder billa|sajjan adeeb|hustinder|harkirat sangha|wazir patar|raf[- ]?saperra|tegi pannu|chani nattan|inderpal moga|sukha|shinda kahlon|gurinder gill|bhalwaan|jassa dhillon|nirvair pannu|dhanda nyoliwala|nseeb|khan bhaini|gulab sidhu|amrit maan|sippy gill|roshan prince|ikky|mxrci|imran khan|sukh-e|bilal saeed|prophec|gurnam bhullar|deep jandu|byg byrd|korala maan|varinder brar|singga|kambi|jass bajwa|sikander kahlon|sunny malton|gur sidhu|desi crew|dr zeus|panjabi mc|malkit singh|sukshinder shinda|hans raj hans|sardool sikander|kuldeep manak|chamkila|surjit bindrakhia|kanwar grewal|wadali|r nait|gurlez akhtar|kaur b|miss pooja|afsana khan|baani sandhu|nooran sisters|maninder buttar|jassie gill|babal rai|akhil|ninja|patiala|chandigarh|pind|gabru|sohn[ae]|dil da|yaar|kudi|mutiyar|jatti|sardara|billo)\b/i;

const OLD_HINDI_CLASSIFY_RE =
  /\b(kishore kumar|lata mangeshkar|mohd\.?\s*rafi|mohammed rafi|mohammad rafi|mukesh|asha bhosle|r\.?d\.?\s*burman|rd burman|s\.?d\.?\s*burman|sd burman|hemant kumar|manna dey|geeta dutt|talat mahmood|jagjit singh|pankaj udhas|ghulam ali|mehdi hassan|kumar sanu|udit narayan|alka yagnik|anuradha paudwal|kavita krishnamurthy|abhijeet|sadhana sargam|laxmikant|pyarelal|kalyanji|anandji|madan mohan|naushad|op nayyar|o\.?p\.?\s*nayyar|shailendra|sahirludhianvi|gulzar|rajesh khanna|dev anand|raj kapoor|amitabh bachchan classics|old hindi|retro hindi|70s hindi|80s hindi|90s hindi|60s hindi|evergreen hindi|evergreen bollywood|golden era|classic bollywood|old melodies|old is gold|sadabahar|purane gane|chitrahaar)\b/i;

const TRENDING_HINDI_CLASSIFY_RE =
  /\b(hindi|bollywood|arijit singh|pritam|sachin[- ]?jigar|vishal mishra|shreya ghoshal|atif aslam|a\.?r\.?\s*rahman|ar rahman|sonu nigam|sunidhi chauhan|jubin nautiyal|vishal[- ]?shekhar|amit trivedi|darshan raval|armaan malik|mohit chauhan|rahat fateh|nusrat fateh|hariharan|shaan|kk|roop kumar rathod|sukhwinder singh|sachet|parampara|mithoon|b praak|anuv jain|prateek kuhad|ritviz|aditya rikhari|mitraz|papon|shilpa rao|asees kaur|tulsi kumar|monali thakur|neeti mohan|shankar mahadevan|kailash kher|lucky ali|neha kakkar|badshah|raftaar|divine|krsna|emiway|seedhe maut|hanumankind|himesh reshammiya|tanishk bagchi|stebin ben|ishq|pyar|pyaar|mohabbat|dilbar|sanam|zindagi|tera|mera|tum hi ho|kesariya|channa|aashiqui)\b/i;

let dbInstancePromise: Promise<IDBDatabase> | null = null;
const statsListeners = new Set<() => void>();

export function subscribeCatalogStatsChange(listener: () => void): () => void {
  statsListeners.add(listener);
  return () => {
    statsListeners.delete(listener);
  };
}

function notifyStatsChanged(): void {
  for (const listener of statsListeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber error
    }
  }
}

function openCatalogDb(): Promise<IDBDatabase> {
  if (dbInstancePromise) return dbInstancePromise;

  dbInstancePromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      let store: IDBObjectStore;
      if (!db.objectStoreNames.contains(TRACKS_STORE)) {
        store = db.createObjectStore(TRACKS_STORE, { keyPath: 'id' });
      } else {
        store = request.transaction!.objectStore(TRACKS_STORE);
      }

      if (!store.indexNames.contains('by_videoId')) {
        store.createIndex('by_videoId', 'videoId', { unique: false });
      }
      if (!store.indexNames.contains('by_language')) {
        store.createIndex('by_language', 'language', { unique: false });
      }
      if (!store.indexNames.contains('by_eraOrMood')) {
        store.createIndex('by_eraOrMood', 'eraOrMood', { unique: false });
      }
      if (!store.indexNames.contains('by_addedAt')) {
        store.createIndex('by_addedAt', 'addedAt', { unique: false });
      }
      if (!store.indexNames.contains('by_artistLower')) {
        store.createIndex('by_artistLower', 'artistLower', { unique: false });
      }
      if (!store.indexNames.contains('by_tokens')) {
        store.createIndex('by_tokens', 'tokens', { unique: false, multiEntry: true });
      }

      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbInstancePromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbInstancePromise = null;
      reject(request.error || new Error('Failed to open sonora_catalog_db'));
    };
  });

  return dbInstancePromise;
}

export function normalizeCatalogText(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/\bdiljeet\b/g, 'diljit')
    .replace(/\bnavan\b/g, 'navaan')
    .replace(/\bmoosewala\b/g, 'moose wala')
    .replace(/\bsartaj\b/g, 'sartaaj')
    .replace(/\btalwinder\b/g, 'talwiinder')
    .replace(/\bgurdas man\b/g, 'gurdas maan')
    .replace(/\bbabbu man\b/g, 'babbu maan')
    .replace(/\bmohd\.?\s*rafi\b/g, 'mohammed rafi')
    .replace(/\bmohammad rafi\b/g, 'mohammed rafi')
    .replace(/\bkishor\b/g, 'kishore')
    .replace(/\barijeet\b/g, 'arijit')
    .replace(/\ba\.?r\.?\s*rahman\b/g, 'ar rahman')
    .replace(/\br\.?d\.?\s*burman\b/g, 'rd burman')
    .replace(/\bs\.?d\.?\s*burman\b/g, 'sd burman')
    .replace(/\bmelodys\b/g, 'melody')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSearchTokens(fields: {
  title: string;
  artist: string;
  album: string;
  language: string;
  eraOrMood: string;
}): string[] {
  const combined = `${fields.title} ${fields.artist} ${fields.album} ${fields.language} ${fields.eraOrMood}`;
  const rawLower = combined.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const normalized = normalizeCatalogText(combined);

  const tokenSet = new Set<string>();
  const addWords = (text: string) => {
    const parts = text.split(' ');
    for (const part of parts) {
      if (part.length >= 2) {
        tokenSet.add(part);
      }
    }
  };

  addWords(normalized);
  addWords(rawLower);

  return Array.from(tokenSet).slice(0, 32);
}

export function classifyCatalogCategory(input: {
  title: string;
  artist: string;
  album?: string;
  languageHint?: string;
  eraOrMood?: string;
  releaseYear?: number;
}): CatalogLanguageCategory {
  const hint = input.languageHint;
  if (
    hint === 'Punjabi' ||
    hint === 'Old Hindi Melodies' ||
    hint === 'Trending Hindi' ||
    hint === 'English & Global'
  ) {
    return hint;
  }

  const hay = `${input.title} ${input.artist} ${input.album || ''} ${input.eraOrMood || ''}`;

  if (PUNJABI_CLASSIFY_RE.test(hay)) {
    return 'Punjabi';
  }
  if (OLD_HINDI_CLASSIFY_RE.test(hay)) {
    return 'Old Hindi Melodies';
  }
  if (TRENDING_HINDI_CLASSIFY_RE.test(hay)) {
    if (input.releaseYear && input.releaseYear > 0 && input.releaseYear < 2005) {
      return 'Old Hindi Melodies';
    }
    return 'Trending Hindi';
  }
  if (hint === 'Hindi') {
    if (input.releaseYear && input.releaseYear > 0 && input.releaseYear < 2005) {
      return 'Old Hindi Melodies';
    }
    return 'Trending Hindi';
  }
  return 'English & Global';
}

export function extractVideoId(track: {
  id?: string;
  videoId?: string;
  previewUrl?: string;
}): string {
  if (track.videoId && YOUTUBE_VIDEO_ID_RE.test(track.videoId)) {
    return track.videoId;
  }
  if (track.previewUrl?.startsWith('youtube://')) {
    const cand = track.previewUrl.slice('youtube://'.length).trim();
    if (YOUTUBE_VIDEO_ID_RE.test(cand)) return cand;
  }
  if (track.id?.startsWith('yt_')) {
    const cand = track.id.slice(3).trim();
    if (YOUTUBE_VIDEO_ID_RE.test(cand)) return cand;
  }
  return '';
}

export function normalizeToCatalogRecord(input: CatalogTrackInput): CatalogTrackRecord | null {
  const title = (input.title || '').trim().slice(0, 200);
  const artist = (input.artist || 'Unknown Artist').trim().slice(0, 160);
  if (!title) return null;

  const videoId = extractVideoId(input);
  const id = (input.id || (videoId ? `yt_${videoId}` : '')).trim();
  if (!id) return null;

  const durationSec = Math.max(0, Math.round(input.durationSec || 0));
  // Filter obvious YouTube Shorts / tiny clips (< 45s) when duration is known
  if (durationSec > 0 && durationSec < 45) return null;
  if (/#shorts\b|\byoutube shorts\b/i.test(title)) return null;

  const album = (input.album || 'Single').trim().slice(0, 160);
  const eraOrMood = (input.eraOrMood || input.genre || 'Music').trim().slice(0, 80);
  const language = classifyCatalogCategory({
    title,
    artist,
    album,
    languageHint: input.language,
    eraOrMood,
    releaseYear: input.releaseYear,
  });

  const thumbnail =
    (input.thumbnail || '').trim() ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '');

  const addedAt = typeof input.addedAt === 'number' && input.addedAt > 0 ? input.addedAt : Date.now();
  const tokens = buildSearchTokens({ title, artist, album, language, eraOrMood });

  return {
    id,
    videoId,
    title,
    artist,
    album,
    language,
    eraOrMood,
    durationSec,
    thumbnail,
    addedAt,
    genre: input.genre || (language === 'Punjabi' || language === 'Trending Hindi' ? 'Pop' : 'Music'),
    source: input.source || (videoId ? 'youtube' : 'audius-search'),
    previewUrl: input.previewUrl || (videoId ? `youtube://${videoId}` : ''),
    releaseYear: input.releaseYear,
    artistLower: normalizeCatalogText(artist),
    tokens,
  };
}

export function toCatalogTrackRecord(
  track: Track,
  categoryHint?: CatalogLanguageCategory,
): CatalogTrackRecord | null {
  const durationSec = track.durationMs > 0 ? Math.round(track.durationMs / 1000) : 0;
  return normalizeToCatalogRecord({
    id: track.id,
    videoId: extractVideoId(track),
    title: track.title,
    artist: track.artist,
    album: track.album,
    language: categoryHint || (track.language as CatalogLanguageCategory | undefined),
    eraOrMood: track.releaseEra || track.moods?.[0] || track.genre,
    durationSec,
    thumbnail: track.artworkUrl,
    addedAt: track.ingestedAt ? Date.parse(track.ingestedAt) || Date.now() : Date.now(),
    genre: track.genre,
    source: track.source,
    previewUrl: track.previewUrl,
    releaseYear: track.releaseYear,
  });
}

export function catalogRecordToTrack(rec: CatalogTrackRecord): Track {
  const year =
    rec.releaseYear ||
    (rec.language === 'Old Hindi Melodies' ? 1985 : new Date(rec.addedAt || Date.now()).getFullYear());
  const previewUrl =
    rec.previewUrl || (rec.videoId ? `youtube://${rec.videoId}` : '');
  const artworkUrl =
    rec.thumbnail ||
    (rec.videoId ? `https://i.ytimg.com/vi/${rec.videoId}/hqdefault.jpg` : '');

  return {
    id: rec.id,
    title: rec.title,
    artist: rec.artist,
    album: rec.album || 'Single',
    genre: rec.genre || 'Music',
    moods: rec.eraOrMood ? [rec.eraOrMood] : ['Streaming'],
    artworkUrl,
    previewUrl,
    durationMs: rec.durationSec > 0 ? rec.durationSec * 1000 : 0,
    releaseDate: `${year}-01-01`,
    releaseYear: year,
    releaseEra: rec.eraOrMood || String(year),
    ingestedAt: new Date(rec.addedAt || Date.now()).toISOString(),
    isNewRelease: year >= 2025,
    source: rec.videoId ? 'youtube' : rec.source || 'audius-search',
    country: rec.language === 'English & Global' ? 'GLOBAL' : 'IN',
    language: rec.language,
    isTrending: rec.language === 'Trending Hindi' || rec.language === 'Punjabi',
  };
}

export async function upsertCatalogTracks(
  inputs: CatalogTrackInput[],
): Promise<{ added: number; skipped: number }> {
  if (inputs.length === 0) return { added: 0, skipped: 0 };

  const prepared: CatalogTrackRecord[] = [];
  const batchSeenIds = new Set<string>();
  const batchSeenVids = new Set<string>();

  for (const item of inputs) {
    const rec = normalizeToCatalogRecord(item);
    if (!rec) continue;
    if (batchSeenIds.has(rec.id)) continue;
    if (rec.videoId && batchSeenVids.has(rec.videoId)) continue;
    batchSeenIds.add(rec.id);
    if (rec.videoId) batchSeenVids.add(rec.videoId);
    prepared.push(rec);
  }

  if (prepared.length === 0) {
    return { added: 0, skipped: inputs.length };
  }

  const db = await openCatalogDb();
  let added = 0;
  let skipped = inputs.length - prepared.length;

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TRACKS_STORE, 'readwrite');
    const store = tx.objectStore(TRACKS_STORE);
    const vidIndex = store.index('by_videoId');

    for (const rec of prepared) {
      const idReq = store.getKey(rec.id);
      idReq.onsuccess = () => {
        if (idReq.result !== undefined) {
          skipped++;
          return;
        }
        if (rec.videoId) {
          const vidReq = vidIndex.getKey(rec.videoId);
          vidReq.onsuccess = () => {
            if (vidReq.result !== undefined) {
              skipped++;
              return;
            }
            added++;
            store.put(rec);
          };
          vidReq.onerror = () => {
            added++;
            store.put(rec);
          };
        } else {
          added++;
          store.put(rec);
        }
      };
      idReq.onerror = () => {
        skipped++;
      };
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Batch write failed'));
  });

  if (added > 0) {
    notifyStatsChanged();
  }

  return { added, skipped };
}

export async function upsertTracksToIndexedDb(
  tracks: Track[],
  categoryHint?: CatalogLanguageCategory,
): Promise<{ added: number; skipped: number }> {
  const inputs: CatalogTrackInput[] = [];
  for (const t of tracks) {
    const rec = toCatalogTrackRecord(t, categoryHint);
    if (rec) inputs.push(rec);
  }
  return upsertCatalogTracks(inputs);
}

export async function getCatalogStats(): Promise<CatalogStats> {
  const empty: CatalogStats = {
    total: 0,
    target: CATALOG_TARGET_COUNT,
    byLanguage: {
      Punjabi: 0,
      'Old Hindi Melodies': 0,
      'Trending Hindi': 0,
      'English & Global': 0,
    },
  };

  try {
    const db = await openCatalogDb();
    return await new Promise<CatalogStats>((resolve) => {
      const tx = db.transaction(TRACKS_STORE, 'readonly');
      const store = tx.objectStore(TRACKS_STORE);
      const langIdx = store.index('by_language');

      const totalReq = store.count();
      const punjabiReq = langIdx.count(IDBKeyRange.only('Punjabi'));
      const oldHindiReq = langIdx.count(IDBKeyRange.only('Old Hindi Melodies'));
      const trendHindiReq = langIdx.count(IDBKeyRange.only('Trending Hindi'));
      const englishReq = langIdx.count(IDBKeyRange.only('English & Global'));

      tx.oncomplete = () => {
        resolve({
          total: totalReq.result || 0,
          target: CATALOG_TARGET_COUNT,
          byLanguage: {
            Punjabi: punjabiReq.result || 0,
            'Old Hindi Melodies': oldHindiReq.result || 0,
            'Trending Hindi': trendHindiReq.result || 0,
            'English & Global': englishReq.result || 0,
          },
        });
      };
      tx.onerror = () => resolve(empty);
    });
  } catch {
    return empty;
  }
}

export async function queryCatalogIndexedDb(
  opts: CatalogQueryOptions,
): Promise<CatalogQueryResult> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const limit = Math.min(100, Math.max(10, opts.limit ?? 50));
  const offset = Math.max(0, opts.offset ?? 0);
  const category = opts.category ?? 'All';
  const eraFilter = (opts.eraOrMood || '').trim().toLowerCase();
  const normalizedQuery = normalizeCatalogText(opts.query || '');
  const queryTokens = normalizedQuery
    .split(' ')
    .filter((tok) => tok.length >= 2);

  const db = await openCatalogDb();

  // Fast Path 1: No text query -> direct reverse-chronological / language cursor with immediate early stop
  if (queryTokens.length === 0 && !eraFilter) {
    return await new Promise<CatalogQueryResult>((resolve, reject) => {
      const tx = db.transaction(TRACKS_STORE, 'readonly');
      const store = tx.objectStore(TRACKS_STORE);
      const langIdx = store.index('by_language');
      const addedIdx = store.index('by_addedAt');

      const countReq =
        category === 'All'
          ? store.count()
          : langIdx.count(IDBKeyRange.only(category));

      const sourceCursorReq =
        category === 'All'
          ? addedIdx.openCursor(null, 'prev')
          : langIdx.openCursor(IDBKeyRange.only(category), 'prev');

      const tracks: Track[] = [];
      let skipped = 0;

      sourceCursorReq.onsuccess = () => {
        const cursor = sourceCursorReq.result;
        if (!cursor) {
          const total = countReq.result || tracks.length + offset;
          resolve({
            tracks,
            total,
            hasMore: offset + tracks.length < total,
            elapsedMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0,
          });
          return;
        }

        if (skipped < offset) {
          skipped++;
          cursor.continue();
          return;
        }

        if (tracks.length < limit) {
          tracks.push(catalogRecordToTrack(cursor.value as CatalogTrackRecord));
          if (tracks.length < limit) {
            cursor.continue();
            return;
          }
        }

        // Wait briefly for countReq if still pending, or resolve on tx.oncomplete
      };

      tx.oncomplete = () => {
        const total = countReq.result || tracks.length + offset;
        resolve({
          tracks,
          total,
          hasMore: offset + tracks.length < total,
          elapsedMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0,
        });
      };

      tx.onerror = () => reject(tx.error || new Error('IndexedDB query failed'));
    });
  }

  // Fast Path 2: Token-indexed prefix search via multiEntry index `by_tokens`
  const anchorToken =
    queryTokens.length > 0
      ? [...queryTokens].sort((a, b) => b.length - a.length)[0]
      : '';

  return await new Promise<CatalogQueryResult>((resolve, reject) => {
    const tx = db.transaction(TRACKS_STORE, 'readonly');
    const store = tx.objectStore(TRACKS_STORE);

    const cursorReq = anchorToken
      ? store
          .index('by_tokens')
          .openCursor(IDBKeyRange.bound(anchorToken, `${anchorToken}\uffff`))
      : category !== 'All'
        ? store.index('by_language').openCursor(IDBKeyRange.only(category), 'prev')
        : store.index('by_addedAt').openCursor(null, 'prev');

    const seenIds = new Set<string>();
    const matches: CatalogTrackRecord[] = [];
    let steps = 0;
    const MAX_CURSOR_STEPS = 4500;
    const COLLECT_CAP = Math.max(offset + limit + 120, 350);
    let truncatedByCap = false;

    const recordMatches = (rec: CatalogTrackRecord): boolean => {
      if (category !== 'All' && rec.language !== category) {
        return false;
      }
      if (eraFilter && !`${rec.eraOrMood} ${rec.genre || ''}`.toLowerCase().includes(eraFilter)) {
        return false;
      }
      if (queryTokens.length > 0) {
        for (const qTok of queryTokens) {
          const hit =
            rec.tokens.some((t) => t.startsWith(qTok)) ||
            rec.artistLower.includes(qTok) ||
            normalizeCatalogText(rec.title).includes(qTok);
          if (!hit) return false;
        }
      }
      return true;
    };

    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor) {
        return;
      }
      steps++;
      const rec = cursor.value as CatalogTrackRecord;
      if (!seenIds.has(rec.id)) {
        seenIds.add(rec.id);
        if (recordMatches(rec)) {
          matches.push(rec);
        }
      }

      if (steps >= MAX_CURSOR_STEPS || matches.length >= COLLECT_CAP) {
        truncatedByCap = true;
        return;
      }
      cursor.continue();
    };

    tx.oncomplete = () => {
      if (normalizedQuery) {
        matches.sort((a, b) => {
          const aExactArtist = a.artistLower === normalizedQuery ? 3 : a.artistLower.includes(normalizedQuery) ? 2 : 0;
          const bExactArtist = b.artistLower === normalizedQuery ? 3 : b.artistLower.includes(normalizedQuery) ? 2 : 0;
          if (aExactArtist !== bExactArtist) return bExactArtist - aExactArtist;
          const aTitleMatch = normalizeCatalogText(a.title).includes(normalizedQuery) ? 1 : 0;
          const bTitleMatch = normalizeCatalogText(b.title).includes(normalizedQuery) ? 1 : 0;
          if (aTitleMatch !== bTitleMatch) return bTitleMatch - aTitleMatch;
          return (b.addedAt || 0) - (a.addedAt || 0);
        });
      }

      const pageSlice = matches.slice(offset, offset + limit).map(catalogRecordToTrack);
      const total = truncatedByCap ? Math.max(matches.length + 1, offset + pageSlice.length + 1) : matches.length;

      resolve({
        tracks: pageSlice,
        total,
        hasMore: offset + pageSlice.length < matches.length || truncatedByCap,
        elapsedMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0,
      });
    };

    tx.onerror = () => reject(tx.error || new Error('IndexedDB search failed'));
  });
}

export async function getCatalogMeta<T>(key: string): Promise<T | null> {
  try {
    const db = await openCatalogDb();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(key);
      req.onsuccess = () => {
        const res = req.result as { key: string; value: T } | undefined;
        resolve(res ? res.value : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCatalogMeta<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openCatalogDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore meta persistence error
  }
}

export async function clearCatalogIndexedDb(): Promise<void> {
  const db = await openCatalogDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([TRACKS_STORE, META_STORE], 'readwrite');
    tx.objectStore(TRACKS_STORE).clear();
    tx.objectStore(META_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Clear catalog failed'));
  });
  notifyStatsChanged();
}

export async function hydrateCatalogFromServerSeed(): Promise<number> {
  try {
    const stats = await getCatalogStats();
    const seedMarker = await getCatalogMeta<number>('server_seed_count');
    if (seedMarker && stats.total >= seedMarker && stats.total >= 500) {
      return 0;
    }

    const res = await fetch('/api/catalog/seed-export?limit=2500&offset=0');
    if (!res.ok) return 0;
    const json = (await res.json()) as { tracks?: Track[]; total?: number };
    const tracks = json.tracks || [];
    if (tracks.length === 0) return 0;

    let totalAdded = 0;
    for (let i = 0; i < tracks.length; i += 400) {
      const chunk = tracks.slice(i, i + 400);
      const { added } = await upsertTracksToIndexedDb(chunk);
      totalAdded += added;
    }
    await setCatalogMeta('server_seed_count', json.total || tracks.length);
    return totalAdded;
  } catch {
    return 0;
  }
}
