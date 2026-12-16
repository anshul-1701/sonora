import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'catalog-db.json');

export interface IngestedTrack {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  genre: string;
  moods: string[];
  artworkUrl: string;
  previewUrl: string;
  durationMs: number;
  releaseDate: string;
  releaseYear: number;
  releaseEra: string;
  ingestedAt: string;
  isNewRelease: boolean;
  source: 'audius-trending' | 'audius-search' | 'youtube';
  country?: string;
  language?: 'Punjabi' | 'Hindi' | 'English' | 'Global';
  isTrending?: boolean;
}

export interface IngestionRunLog {
  runId: string;
  startedAt: string;
  completedAt: string;
  status: 'completed' | 'partial' | 'failed';
  sourcesQueried: string[];
  tracksFetched: number;
  newTracksAdded: number;
  tracksUpdated: number;
  durationMs: number;
}

interface CatalogDatabase {
  version: number;
  lastDailyRunDate: string | null;
  nextScheduledRunAt: string;
  tracks: Record<string, IngestedTrack>;
  runs: IngestionRunLog[];
}

interface AudiusTrackRaw {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  mood?: string | null;
  tags?: string | null;
  release_date?: string | null;
  created_at?: string | null;
  artwork?: {
    '150x150'?: string;
    '480x480'?: string;
    '1000x1000'?: string;
  } | null;
  user?: {
    id?: string;
    name?: string;
    handle?: string;
  } | null;
}

const CANONICAL_GENRES: Array<{ match: RegExp; genre: string }> = [
  { match: /hip[- ]?hop|rap|trap/i, genre: 'Hip-Hop' },
  { match: /r&b|soul|neo[- ]?soul|funk/i, genre: 'R&B' },
  {
    match: /electronic|dance|house|techno|edm|trance|dubstep|drum|ambient|synth|bass/i,
    genre: 'Electronic',
  },
  { match: /indie|alternative|shoegaze|folk|lo[- ]?fi/i, genre: 'Indie' },
  { match: /rock|metal|punk|grunge/i, genre: 'Rock' },
  { match: /jazz|bebop|swing|blues/i, genre: 'Jazz' },
  { match: /classical|orchestral|symphony|piano|soundtrack/i, genre: 'Classical' },
  { match: /acoustic|singer[- ]?songwriter|country/i, genre: 'Acoustic' },
  { match: /pop|k-pop|latin|afrobeats|world|punjabi|hindi|bollywood|desi/i, genre: 'Pop' },
];

const PUNJABI_SIGNAL_RE =
  /\b(punjabi|bhangra|jatt|karan aujla|sidhu moose|moosewala|diljit dosanjh|diljeet dosanjh|ap dhillon|shubh|babbu maan|gurdas maan|garry sandhu|guru randhawa|gippy grewal|parmish verma|hardy sandhu|jordan sandhu|nimrat khaira|ammy virk|sharry mann|mankirt aulakh|satinder sartaaj|satinder sartaj|prabh gill|jass manak|arjan dhillon|prem dhillon|talwiinder|talwinder|amrinder gill|ranjit bawa|tarsem jassar|kulbir jhinjer|sunanda sharma|jasmine sandlas|bohemia|kulwinder billa|sajjan adeeb|hustinder|cheema y|navaan sandhu|navan sandhu|harkirat sangha|wazir patar|raf[- ]?saperra|tegi pannu|chani nattan|inderpal moga|sukha|shinda kahlon|gurinder gill|bhalwaan|jassa dhillon|nirvair pannu|dhanda nyoliwala|nseeb|khan bhaini|gulab sidhu|amrit maan|sippy gill|roshan prince|ikky|mxrci|prodgk|imran khan|sukh-e|bilal saeed|prophec|gurnam bhullar|deep jandu|byg byrd|korala maan|varinder brar|singga|kambi|jass bajwa|sikander kahlon|prabh deep|sunny malton|gur sidhu|desi crew|dr zeus|panjabi mc|malkit singh|sukshinder shinda|hans raj hans|sardool sikander|kuldeep manak|chamkila|surjit bindrakhia|kanwar grewal|wadali|r nait|gurlez akhtar|kaur b|miss pooja|afsana khan|baani sandhu|nooran sisters|maninder buttar|jassie gill|babal rai|akhil|ninja|patiala|chandigarh|pind|gabru|sohn[ae]|dil da|yaar|kudi|mutiyar|jatti|sardara|billo|thek[ae]|gaddi)\b/i;

const HINDI_SIGNAL_RE =
  /\b(hindi|bollywood|arijit singh|pritam|shreya ghoshal|atif aslam|a\.?r\.?\s*rahman|sonu nigam|sunidhi chauhan|jubin nautiyal|vishal[- ]shekhar|amit trivedi|darshan raval|armaan malik|mohit chauhan|rahat fateh|nusrat fateh|kishore kumar|lata mangeshkar|mohammed rafi|mohd rafi|mukesh|asha bhosle|hemant kumar|manna dey|talat mahmood|geeta dutt|r\.?d\.?\s*burman|s\.?d\.?\s*burman|laxmikant|jagjit singh|pankaj udhas|ghulam ali|mehdi hassan|kumar sanu|udit narayan|alka yagnik|anuradha paudwal|kavita krishnamurthy|abhijeet|sadhana sargam|hariharan|shaan|kk|roop kumar rathod|sukhwinder singh|vishal mishra|sachet tandon|mithoon|b praak|anuv jain|prateek kuhad|ritviz|aditya rikhari|mitraz|papon|shilpa rao|asees kaur|tulsi kumar|monali thakur|neeti mohan|shankar mahadevan|kailash kher|lucky ali|neha kakkar|badshah|raftaar|divine|krsna|emiway|seedhe maut|hanumankind|himesh reshammiya|sachin[- ]jigar|tanishk bagchi|stebin ben|ishq|pyar|pyaar|mohabbat|dilbar|sanam|zindagi|tera|mera|tum|sajna|saathiya|khuda|ashiqui|aashiqui|ghazal|qawwali|mehfil|desh|dhun|pal pal|tum hi ho|kesariya|channa)\b/i;

export function inferLanguageCategory(
  title: string,
  artist: string,
  album: string,
  tags = '',
  hint?: 'Punjabi' | 'Hindi' | 'English' | 'Global',
): 'Punjabi' | 'Hindi' | 'English' | 'Global' {
  if (hint && hint !== 'Global') return hint;
  const hay = `${title} ${artist} ${album} ${tags}`;
  if (PUNJABI_SIGNAL_RE.test(hay)) return 'Punjabi';
  if (HINDI_SIGNAL_RE.test(hay)) return 'Hindi';
  if (hint) return hint;
  // Default English/Western tracks if ASCII dominant without non-English world tags
  if (!/k[- ]?pop|latin|reggaeton|afrobeat|arabic|turkish|spanish|french|tamil|telugu/i.test(hay)) {
    return 'English';
  }
  return 'Global';
}

export function normalizeGenre(rawGenre?: string): string {
  const clean = (rawGenre || '').trim();
  for (const rule of CANONICAL_GENRES) {
    if (rule.match.test(clean)) return rule.genre;
  }
  return clean ? clean.slice(0, 40) : 'Electronic';
}

export function inferReleaseEra(releaseYear: number): string {
  if (releaseYear >= 2026) return '2026';
  if (releaseYear === 2025) return '2025';
  if (releaseYear >= 2020) return '2020s';
  if (releaseYear >= 2010) return '2010s';
  if (releaseYear >= 2000) return '2000s';
  return 'Classics';
}

export function inferMoodTags(
  title: string,
  tags: string,
  genre: string,
  rawMood?: string | null,
): string[] {
  const combined = `${title} ${tags} ${genre} ${rawMood || ''}`.toLowerCase();
  const moods = new Set<string>();

  if (
    /night|midnight|moon|dark|after|shadow|neon|velvet|dream|slow|brooding|yearning|melancholy/.test(
      combined,
    ) ||
    genre === 'R&B'
  ) {
    moods.add('Late Night');
  }
  if (
    /acoustic|unplugged|piano|strings|dawn|morning|folk|tender|sentimental/.test(combined) ||
    genre === 'Acoustic' ||
    genre === 'Classical'
  ) {
    moods.add('Acoustic');
    moods.add('Focus');
  }
  if (
    /ambient|instrumental|study|calm|rain|sleep|lofi|lo-fi|jazz|peaceful|easygoing/.test(combined) ||
    genre === 'Jazz'
  ) {
    moods.add('Focus');
    moods.add('Chill');
  }
  if (
    /dance|club|party|fast|fire|fiery|run|energy|energetic|remix|beat|power|electric|excited|upbeat/.test(
      combined,
    ) ||
    genre === 'Electronic' ||
    genre === 'Hip-Hop'
  ) {
    moods.add('Energetic');
    moods.add('Workout');
  }
  if (/chill|easy|breeze|sun|summer|lounge|ocean|cool/.test(combined) || genre === 'Indie') {
    moods.add('Chill');
  }
  if (moods.size === 0) {
    if (genre === 'Pop') moods.add('Energetic');
    else if (genre === 'Rock') moods.add('Workout');
    else moods.add('Chill');
  }

  return Array.from(moods).slice(0, 3);
}

function getNextUtcMidnightIso(): string {
  const now = new Date();
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 5, 0, 0),
  );
  return next.toISOString();
}

const CURRENT_DB_VERSION = 2;

export class CatalogIngestionPipeline {
  private db: CatalogDatabase = {
    version: CURRENT_DB_VERSION,
    lastDailyRunDate: null,
    nextScheduledRunAt: getNextUtcMidnightIso(),
    tracks: {},
    runs: [],
  };
  private isRunning = false;
  private timer: NodeJS.Timeout | null = null;
  private allTracksCache: IngestedTrack[] | null = null;
  private statusCache: {
    totalTracks: number;
    lastDailyRunDate: string | null;
    nextScheduledRunAt: string;
    isRunning: boolean;
    genreCounts: Record<string, number>;
    moodCounts: Record<string, number>;
    languageCounts: Record<string, number>;
    recentRuns: IngestionRunLog[];
  } | null = null;
  private loadedMtimeMs = 0;

  constructor() {
    this.loadFromDisk();
  }

  private invalidateCache(): void {
    this.allTracksCache = null;
    this.statusCache = null;
  }

  private ensureDataDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private loadFromDisk(): void {
    try {
      this.ensureDataDir();
      if (fs.existsSync(DB_FILE)) {
        const stat = fs.statSync(DB_FILE);
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CatalogDatabase>;
        if (parsed && parsed.version === CURRENT_DB_VERSION && parsed.tracks) {
          this.db = {
            version: CURRENT_DB_VERSION,
            lastDailyRunDate: parsed.lastDailyRunDate || null,
            nextScheduledRunAt: parsed.nextScheduledRunAt || getNextUtcMidnightIso(),
            tracks: parsed.tracks,
            runs: Array.isArray(parsed.runs) ? parsed.runs.slice(0, 20) : [],
          };
          for (const key of Object.keys(this.db.tracks)) {
            const t = this.db.tracks[key];
            if (t && !t.language) {
              t.language = inferLanguageCategory(t.title, t.artist, t.album);
            }
          }
          this.loadedMtimeMs = stat.mtimeMs;
          this.invalidateCache();
        }
      }
    } catch (err) {
      console.warn('Could not read catalog DB from disk, starting fresh:', err);
    }
  }

  public saveToDisk(): void {
    try {
      this.ensureDataDir();
      if (fs.existsSync(DB_FILE)) {
        const diskStat = fs.statSync(DB_FILE);
        if (diskStat.mtimeMs > this.loadedMtimeMs + 50) {
          const rawDisk = fs.readFileSync(DB_FILE, 'utf-8');
          const parsedDisk = JSON.parse(rawDisk) as Partial<CatalogDatabase>;
          if (parsedDisk && parsedDisk.version === CURRENT_DB_VERSION && parsedDisk.tracks) {
            this.db.tracks = { ...parsedDisk.tracks, ...this.db.tracks };
            this.invalidateCache();
          }
        }
      }
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(this.db), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
      this.loadedMtimeMs = fs.statSync(DB_FILE).mtimeMs;
    } catch (err) {
      console.error('Failed to persist catalog DB:', err);
    }
  }

  public startScheduler(): void {
    const today = new Date().toISOString().slice(0, 10);
    const trackCount = Object.keys(this.db.tracks).length;

    if (trackCount < 10000 || this.db.lastDailyRunDate !== today) {
      void this.runDailyIngestion('startup-auto');
    }

    const scheduleNext = () => {
      const nextIso = getNextUtcMidnightIso();
      this.db.nextScheduledRunAt = nextIso;
      const delayMs = Math.max(60_000, new Date(nextIso).getTime() - Date.now());
      this.timer = setTimeout(async () => {
        await this.runDailyIngestion('scheduled-daily');
        scheduleNext();
      }, delayMs);
      this.timer.unref?.();
    };

    scheduleNext();
  }

  private mapAudiusItem(
    item: AudiusTrackRaw,
    source: 'audius-trending' | 'audius-search',
    nowIso: string,
    hintLanguage?: 'Punjabi' | 'Hindi' | 'English' | 'Global',
    isTrending = false,
  ): IngestedTrack | null {
    if (!item.id || !item.title || !item.user?.name || !item.duration) {
      return null;
    }
    // Enforce full-length songs (>= 50 seconds, <= 18 minutes so mixes/podcasts don't clutter single tracks)
    if (item.duration < 50 || item.duration > 1080) {
      return null;
    }

    const rawDate = item.release_date || item.created_at || nowIso;
    const releaseDate = rawDate.slice(0, 10);
    const releaseYear = Number.parseInt(releaseDate.slice(0, 4), 10) || 2025;
    const artworkUrl =
      item.artwork?.['480x480'] ||
      item.artwork?.['1000x1000'] ||
      item.artwork?.['150x150'] ||
      '';
    const genre = normalizeGenre(item.genre);
    const title = item.title.trim().slice(0, 180);
    const artist = item.user.name.trim().slice(0, 180);
    const album = item.genre ? `${item.genre} Edition` : 'Single';
    const cleanId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '');
    if (!cleanId) return null;

    const language = inferLanguageCategory(title, artist, album, item.tags || '', hintLanguage);

    return {
      id: `aud_${cleanId}`,
      title,
      artist,
      artistId: item.user.id,
      album,
      genre,
      moods: inferMoodTags(title, item.tags || '', genre, item.mood),
      artworkUrl,
      previewUrl: `/api/stream/audius/${cleanId}`,
      durationMs: Math.round(item.duration * 1000),
      releaseDate,
      releaseYear,
      releaseEra: inferReleaseEra(releaseYear),
      ingestedAt: nowIso,
      isNewRelease: releaseYear >= 2025,
      source,
      country: language === 'Punjabi' || language === 'Hindi' ? 'IN' : 'GLOBAL',
      language,
      isTrending: isTrending || source === 'audius-trending',
    };
  }

  public async fetchAudiusTrending(
    genre?: string,
    limitCount = 50,
    time?: 'week' | 'month' | 'year' | 'allTime',
    offset = 0,
  ): Promise<IngestedTrack[]> {
    const url = new URL('https://api.audius.co/v1/tracks/trending');
    url.searchParams.set('limit', String(limitCount));
    if (offset > 0) url.searchParams.set('offset', String(offset));
    if (genre) url.searchParams.set('genre', genre);
    if (time) url.searchParams.set('time', time);

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'SonoraIngestionPipeline/2.0' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusTrackRaw[] };
    const nowIso = new Date().toISOString();
    const out: IngestedTrack[] = [];
    for (const item of json.data || []) {
      const mapped = this.mapAudiusItem(item, 'audius-trending', nowIso, undefined, true);
      if (mapped) out.push(mapped);
    }
    return out;
  }

  public async fetchAudiusUnderground(limitCount = 80): Promise<IngestedTrack[]> {
    const url = new URL('https://api.audius.co/v1/tracks/trending/underground');
    url.searchParams.set('limit', String(limitCount));
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'SonoraIngestionPipeline/2.0' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusTrackRaw[] };
    const nowIso = new Date().toISOString();
    const out: IngestedTrack[] = [];
    for (const item of json.data || []) {
      const mapped = this.mapAudiusItem(item, 'audius-trending', nowIso);
      if (mapped) out.push(mapped);
    }
    return out;
  }

  public async fetchAudiusSearch(
    queryStr: string,
    limitCount = 30,
    offset = 0,
    hintLanguage?: 'Punjabi' | 'Hindi' | 'English' | 'Global',
    isTrending = false,
  ): Promise<IngestedTrack[]> {
    const url = new URL('https://api.audius.co/v1/tracks/search');
    url.searchParams.set('query', queryStr);
    url.searchParams.set('limit', String(limitCount));
    if (offset > 0) url.searchParams.set('offset', String(offset));

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'SonoraIngestionPipeline/2.0' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusTrackRaw[] };
    const nowIso = new Date().toISOString();
    const out: IngestedTrack[] = [];
    for (const item of json.data || []) {
      const mapped = this.mapAudiusItem(item, 'audius-search', nowIso, hintLanguage, isTrending);
      if (mapped) out.push(mapped);
    }
    return out;
  }

  public upsertTracks(tracks: IngestedTrack[], persistNow = true): { added: number; updated: number } {
    let added = 0;
    let updated = 0;
    for (const track of tracks) {
      const existing = this.db.tracks[track.id];
      if (!existing) {
        this.db.tracks[track.id] = track;
        added++;
      } else {
        this.db.tracks[track.id] = {
          ...existing,
          previewUrl: track.previewUrl || existing.previewUrl,
          artworkUrl: track.artworkUrl || existing.artworkUrl,
          moods: track.moods.length > 0 ? track.moods : existing.moods,
          genre: track.genre || existing.genre,
          durationMs: track.durationMs || existing.durationMs,
          language: track.language || existing.language,
          isTrending: track.isTrending ?? existing.isTrending,
        };
        updated++;
      }
    }
    if (added > 0 || updated > 0) {
      this.invalidateCache();
      if (persistNow) {
        this.saveToDisk();
      }
    }
    return { added, updated };
  }

  public recordIngestionRun(runLog: IngestionRunLog, persistNow = true): void {
    this.db.lastDailyRunDate = new Date().toISOString().slice(0, 10);
    this.db.nextScheduledRunAt = getNextUtcMidnightIso();
    this.db.runs = [runLog, ...this.db.runs].slice(0, 20);
    this.statusCache = null;
    if (persistNow) {
      this.saveToDisk();
    }
  }

  public async runDailyIngestion(trigger = 'manual'): Promise<IngestionRunLog> {
    if (this.isRunning && this.db.runs.length > 0) {
      return this.db.runs[0];
    }

    this.isRunning = true;
    const startMs = Date.now();
    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);
    const sourcesQueried: string[] = [];
    const fetchedTracks: IngestedTrack[] = [];

    try {
      const trendingGenres = [
        'Electronic',
        'Hip-Hop/Rap',
        'Pop',
        'R&B/Soul',
        'Alternative',
        'Rock',
        'Jazz',
        'Classical',
        'Acoustic',
        'Ambient',
        'Reggae',
        'Latin',
        'Country',
        'Metal',
        'Folk',
        'Lo-Fi',
      ];
      const timeWindows: Array<'week' | 'month' | 'year' | 'allTime'> = [
        'week',
        'month',
        'year',
        'allTime',
      ];
      const searchSeeds: Array<{ q: string; lang?: 'Punjabi' | 'Hindi' | 'English' }> = [
        { q: 'punjabi', lang: 'Punjabi' },
        { q: 'bhangra', lang: 'Punjabi' },
        { q: 'hindi', lang: 'Hindi' },
        { q: 'bollywood', lang: 'Hindi' },
        { q: 'acoustic guitar', lang: 'English' },
        { q: 'jazz piano', lang: 'English' },
        { q: 'indie chill', lang: 'English' },
        { q: 'soul vocals', lang: 'English' },
        { q: 'synthwave', lang: 'English' },
        { q: 'lofi chillhop', lang: 'English' },
        { q: 'melodic house', lang: 'English' },
        { q: '2026' },
        { q: '2025' },
      ];

      const tasks: Array<Promise<IngestedTrack[]>> = [
        this.fetchAudiusUnderground(80),
        ...timeWindows.map((t) => this.fetchAudiusTrending(undefined, 100, t)),
        ...trendingGenres.map((g) => this.fetchAudiusTrending(g, 60)),
        ...searchSeeds.map((s) => this.fetchAudiusSearch(s.q, 50, 0, s.lang)),
      ];

      for (let i = 0; i < tasks.length; i += 10) {
        const chunk = tasks.slice(i, i + 10);
        const results = await Promise.allSettled(chunk);
        for (const r of results) {
          if (r.status === 'fulfilled') {
            fetchedTracks.push(...r.value);
          }
        }
      }

      if (fetchedTracks.length > 0) {
        sourcesQueried.push(
          'Audius Trending Charts (All Eras & 16 Genres)',
          'Audius Underground Charts',
          'Audius Full-Track Catalog Search (Punjabi, Hindi, English, Trending)',
        );
      }

      const { added, updated } = this.upsertTracks(fetchedTracks, false);

      const runLog: IngestionRunLog = {
        runId: `run_${trigger}_${Date.now()}`,
        startedAt: nowIso,
        completedAt: new Date().toISOString(),
        status: fetchedTracks.length > 0 ? 'completed' : 'partial',
        sourcesQueried,
        tracksFetched: fetchedTracks.length,
        newTracksAdded: added,
        tracksUpdated: updated,
        durationMs: Date.now() - startMs,
      };

      this.db.lastDailyRunDate = todayDate;
      this.db.nextScheduledRunAt = getNextUtcMidnightIso();
      this.db.runs = [runLog, ...this.db.runs].slice(0, 20);
      this.saveToDisk();
      return runLog;
    } catch (err) {
      console.error('Ingestion pipeline failed:', err);
      const failLog: IngestionRunLog = {
        runId: `run_${trigger}_${Date.now()}`,
        startedAt: nowIso,
        completedAt: new Date().toISOString(),
        status: 'failed',
        sourcesQueried,
        tracksFetched: fetchedTracks.length,
        newTracksAdded: 0,
        tracksUpdated: 0,
        durationMs: Date.now() - startMs,
      };
      this.db.runs = [failLog, ...this.db.runs].slice(0, 20);
      this.saveToDisk();
      return failLog;
    } finally {
      this.isRunning = false;
    }
  }

  public getAllTracks(): IngestedTrack[] {
    if (!this.allTracksCache) {
      this.allTracksCache = Object.values(this.db.tracks).sort((a, b) =>
        b.releaseDate > a.releaseDate ? 1 : b.releaseDate < a.releaseDate ? -1 : 0,
      );
    }
    return this.allTracksCache;
  }

  public getLatestReleases(limitCount = 50, offset = 0): { tracks: IngestedTrack[]; total: number } {
    const all = this.getAllTracks();
    return {
      tracks: all.slice(offset, offset + limitCount),
      total: all.length,
    };
  }

  private normalizeSearchText(text: string): string {
    return text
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
      .trim();
  }

  public queryCatalog(filters: {
    q?: string;
    genre?: string;
    mood?: string;
    era?: string;
    language?: string;
  }): IngestedTrack[] {
    const qLower = this.normalizeSearchText(filters.q || '');
    const genreLower = (filters.genre || '').toLowerCase().trim();
    const moodLower = (filters.mood || '').toLowerCase().trim();
    const era = (filters.era || '').trim();
    const langLower = (filters.language || '').toLowerCase().trim();

    const filtered = this.getAllTracks().filter((t) => {
      if (qLower) {
        const hay = this.normalizeSearchText(`${t.title} ${t.artist} ${t.album} ${t.genre} ${t.language || ''}`);
        if (!hay.includes(qLower)) return false;
      }
      if (langLower) {
        if (langLower === 'trending') {
          if (!t.isTrending && t.source !== 'audius-trending') {
            return false;
          }
        } else {
          const trackLang = (t.language || inferLanguageCategory(t.title, t.artist, t.album)).toLowerCase();
          if (trackLang !== langLower) return false;
        }
      }
      if (genreLower && t.genre.toLowerCase() !== genreLower) {
        return false;
      }
      if (moodLower && !t.moods.some((m) => m.toLowerCase() === moodLower)) {
        return false;
      }
      if (era && t.releaseEra !== era) {
        return false;
      }
      return true;
    });

    // Rank official/trending songs and exact artist matches above generic uploads
    const scoreTrack = (t: IngestedTrack): number => {
      let s = 0;
      if (t.isTrending) s += 3;
      if (t.source === 'youtube') s += 2;
      if (t.source === 'audius-trending') s += 2;
      if (qLower) {
        const artistNorm = this.normalizeSearchText(t.artist);
        const titleNorm = this.normalizeSearchText(t.title);
        if (artistNorm === qLower) s += 8;
        else if (artistNorm.includes(qLower)) s += 5;
        if (titleNorm.includes(qLower)) s += 3;
      }
      const tl = `${t.title} ${t.artist}`.toLowerCase();
      if (/type beat|free beat|instrumental beat|voicemail/i.test(tl)) s -= 6;
      return s;
    };
    filtered.sort((a, b) => {
      const diff = scoreTrack(b) - scoreTrack(a);
      if (diff !== 0) return diff;
      return b.releaseDate > a.releaseDate ? 1 : b.releaseDate < a.releaseDate ? -1 : 0;
    });

    return filtered;
  }

  public getPipelineStatus() {
    if (this.statusCache && this.statusCache.isRunning === this.isRunning) {
      return this.statusCache;
    }
    const all = this.getAllTracks();
    const genreCounts: Record<string, number> = {};
    const moodCounts: Record<string, number> = {};
    const languageCounts: Record<string, number> = {};
    for (const t of all) {
      genreCounts[t.genre] = (genreCounts[t.genre] || 0) + 1;
      const lang = t.language || 'English';
      languageCounts[lang] = (languageCounts[lang] || 0) + 1;
      for (const m of t.moods) {
        moodCounts[m] = (moodCounts[m] || 0) + 1;
      }
    }
    this.statusCache = {
      totalTracks: all.length,
      lastDailyRunDate: this.db.lastDailyRunDate,
      nextScheduledRunAt: this.db.nextScheduledRunAt,
      isRunning: this.isRunning,
      genreCounts,
      moodCounts,
      languageCounts,
      recentRuns: this.db.runs.slice(0, 6),
    };
    return this.statusCache;
  }
}

export const ingestionPipeline = new CatalogIngestionPipeline();

