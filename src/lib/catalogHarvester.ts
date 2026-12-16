import { useSyncExternalStore } from 'react';
import { Track } from '../types/music';
import {
  CATALOG_TARGET_COUNT,
  CatalogLanguageCategory,
  CatalogStats,
  CatalogTrackInput,
  getCatalogMeta,
  getCatalogStats,
  HarvestCursorState,
  setCatalogMeta,
  subscribeCatalogStatsChange,
  upsertCatalogTracks,
} from './catalogIndexedDb';

export interface HarvestSeedQuery {
  query: string;
  category: CatalogLanguageCategory;
  eraOrMood: string;
}

export const CURATED_HARVEST_SEEDS: readonly HarvestSeedQuery[] = [
  // Punjabi Stars & Scene
  { query: 'Karan Aujla all songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'Cheema Y songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'Navaan Sandhu songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'Diljit Dosanjh hits', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Shubh Punjabi songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'AP Dhillon songs', category: 'Punjabi', eraOrMood: 'Punjabi Urban' },
  { query: 'Sidhu Moose Wala all songs', category: 'Punjabi', eraOrMood: 'Punjabi Legends' },
  { query: 'Amrinder Gill evergreen hits', category: 'Punjabi', eraOrMood: 'Punjabi Melodies' },
  { query: 'Jazzy B Punjabi bhangra hits', category: 'Punjabi', eraOrMood: 'Bhangra Classics' },
  { query: 'Arjan Dhillon all songs', category: 'Punjabi', eraOrMood: 'Punjabi Lyricist' },
  { query: 'Prem Dhillon songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'Jordan Sandhu songs', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Satbir Aujla songs', category: 'Punjabi', eraOrMood: 'Punjabi Folk' },
  { query: 'Babbu Maan classic hits', category: 'Punjabi', eraOrMood: 'Punjabi Legends' },
  { query: 'Satinder Sartaaj songs', category: 'Punjabi', eraOrMood: 'Sufi Punjabi' },
  { query: 'Talwiinder songs', category: 'Punjabi', eraOrMood: 'Punjabi Indie' },
  { query: 'Guru Randhawa hits', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Ammy Virk Punjabi songs', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Garry Sandhu hits', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Mankirt Aulakh songs', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Nimrat Khaira songs', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Parmish Verma songs', category: 'Punjabi', eraOrMood: 'Punjabi Pop' },
  { query: 'Gippy Grewal hits', category: 'Punjabi', eraOrMood: 'Bhangra' },
  { query: 'Sharry Mann hits', category: 'Punjabi', eraOrMood: 'Punjabi Melodies' },
  { query: 'Prabh Gill romantic Punjabi', category: 'Punjabi', eraOrMood: 'Punjabi Melodies' },
  { query: 'Hustinder Punjabi songs', category: 'Punjabi', eraOrMood: 'Punjabi Folk' },
  { query: 'Wazir Patar songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'Harkirat Sangha songs', category: 'Punjabi', eraOrMood: 'Punjabi Hip-Hop' },
  { query: 'Tegi Pannu songs', category: 'Punjabi', eraOrMood: 'Punjabi Urban' },
  { query: 'Sukha Punjabi songs', category: 'Punjabi', eraOrMood: 'Punjabi Urban' },
  { query: 'Raf Saperra Punjabi', category: 'Punjabi', eraOrMood: 'Punjabi Folk' },
  { query: 'Gurdas Maan evergreen Punjabi', category: 'Punjabi', eraOrMood: 'Punjabi Classics' },
  { query: 'Trending Punjabi songs 2025 2026', category: 'Punjabi', eraOrMood: 'Trending Punjabi' },

  // Old Hindi Melodies
  { query: 'Kishore Kumar evergreen hits', category: 'Old Hindi Melodies', eraOrMood: '70s/80s Classics' },
  { query: 'Lata Mangeshkar classic Hindi songs', category: 'Old Hindi Melodies', eraOrMood: 'Golden Era' },
  { query: 'Mohd Rafi golden melodies', category: 'Old Hindi Melodies', eraOrMood: '60s/70s Classics' },
  { query: 'Mukesh evergreen Hindi songs', category: 'Old Hindi Melodies', eraOrMood: 'Golden Era' },
  { query: 'Asha Bhosle retro Hindi hits', category: 'Old Hindi Melodies', eraOrMood: '70s/80s Classics' },
  { query: 'RD Burman evergreen classics', category: 'Old Hindi Melodies', eraOrMood: '70s/80s Classics' },
  { query: 'SD Burman classic Hindi melodies', category: 'Old Hindi Melodies', eraOrMood: '60s Classics' },
  { query: 'Hemant Kumar old Hindi songs', category: 'Old Hindi Melodies', eraOrMood: 'Golden Era' },
  { query: 'Manna Dey classic Hindi hits', category: 'Old Hindi Melodies', eraOrMood: 'Golden Era' },
  { query: 'Geeta Dutt classic songs', category: 'Old Hindi Melodies', eraOrMood: '50s/60s Classics' },
  { query: 'Jagjit Singh evergreen ghazals', category: 'Old Hindi Melodies', eraOrMood: 'Ghazals' },
  { query: 'Kumar Sanu 90s romantic Hindi hits', category: 'Old Hindi Melodies', eraOrMood: '90s Melodies' },
  { query: 'Udit Narayan 90s Bollywood hits', category: 'Old Hindi Melodies', eraOrMood: '90s Melodies' },
  { query: 'Alka Yagnik 90s Hindi melodies', category: 'Old Hindi Melodies', eraOrMood: '90s Melodies' },
  { query: 'Anuradha Paudwal 90s classics', category: 'Old Hindi Melodies', eraOrMood: '90s Melodies' },
  { query: 'Laxmikant Pyarelal evergreen hits', category: 'Old Hindi Melodies', eraOrMood: '70s/80s Classics' },
  { query: 'Kalyanji Anandji old Hindi hits', category: 'Old Hindi Melodies', eraOrMood: '70s Classics' },
  { query: 'Madan Mohan classic melodies', category: 'Old Hindi Melodies', eraOrMood: 'Golden Era' },
  { query: 'Talat Mahmood old Hindi classics', category: 'Old Hindi Melodies', eraOrMood: 'Golden Era' },
  { query: '70s 80s 90s Hindi evergreen melodies', category: 'Old Hindi Melodies', eraOrMood: 'Retro Melodies' },
  { query: 'Old Hindi romantic duets Lata Kishore Rafi', category: 'Old Hindi Melodies', eraOrMood: 'Retro Duets' },
  { query: 'Rajesh Khanna Kishore Kumar hits', category: 'Old Hindi Melodies', eraOrMood: '70s Classics' },

  // Trending Hindi
  { query: 'Arijit Singh all hits', category: 'Trending Hindi', eraOrMood: 'Trending Hindi' },
  { query: 'Pritam Bollywood hits', category: 'Trending Hindi', eraOrMood: 'Bollywood Hits' },
  { query: 'Sachin Jigar Hindi hits', category: 'Trending Hindi', eraOrMood: 'Trending Hindi' },
  { query: 'Vishal Mishra Hindi songs', category: 'Trending Hindi', eraOrMood: 'Trending Hindi' },
  { query: 'Shreya Ghoshal romantic hits', category: 'Trending Hindi', eraOrMood: 'Melodic Hindi' },
  { query: 'Latest Hindi songs 2025 2026', category: 'Trending Hindi', eraOrMood: 'Latest Releases' },
  { query: 'Atif Aslam Hindi hits', category: 'Trending Hindi', eraOrMood: 'Romantic Hindi' },
  { query: 'Jubin Nautiyal hits', category: 'Trending Hindi', eraOrMood: 'Trending Hindi' },
  { query: 'Darshan Raval Hindi songs', category: 'Trending Hindi', eraOrMood: 'Hindi Pop' },
  { query: 'Anuv Jain indie Hindi songs', category: 'Trending Hindi', eraOrMood: 'Hindi Indie' },
  { query: 'Mitraz Hindi songs', category: 'Trending Hindi', eraOrMood: 'Hindi Indie' },
  { query: 'B Praak Hindi songs', category: 'Trending Hindi', eraOrMood: 'Emotional Hindi' },
  { query: 'Sachet Parampara Hindi hits', category: 'Trending Hindi', eraOrMood: 'Trending Hindi' },
  { query: 'AR Rahman Hindi evergreen', category: 'Trending Hindi', eraOrMood: 'Masterpieces' },
  { query: 'Amit Trivedi Hindi songs', category: 'Trending Hindi', eraOrMood: 'Bollywood Indie' },
  { query: 'Sonu Nigam Bollywood hits', category: 'Trending Hindi', eraOrMood: 'Melodic Hindi' },
  { query: 'KK Bollywood evergreen hits', category: 'Trending Hindi', eraOrMood: '2000s/2010s Hindi' },
  { query: 'Mohit Chauhan Bollywood hits', category: 'Trending Hindi', eraOrMood: 'Acoustic Hindi' },
  { query: 'Sunidhi Chauhan Hindi hits', category: 'Trending Hindi', eraOrMood: 'Bollywood Dance' },
  { query: 'Armaan Malik Hindi hits', category: 'Trending Hindi', eraOrMood: 'Romantic Hindi' },
  { query: 'Vishal Shekhar Bollywood hits', category: 'Trending Hindi', eraOrMood: 'Party Hindi' },
  { query: 'Bollywood Top 100 Trending Hits', category: 'Trending Hindi', eraOrMood: 'Trending Hindi' },

  // English & Global
  { query: 'Global Top Pop Hits', category: 'English & Global', eraOrMood: 'Pop' },
  { query: 'Hip Hop Rap Top Hits', category: 'English & Global', eraOrMood: 'Hip-Hop' },
  { query: 'R&B Soul Essentials', category: 'English & Global', eraOrMood: 'R&B' },
  { query: 'Electronic House Dance Hits', category: 'English & Global', eraOrMood: 'Electronic' },
  { query: 'The Weeknd greatest hits', category: 'English & Global', eraOrMood: 'R&B / Pop' },
  { query: 'Drake top songs', category: 'English & Global', eraOrMood: 'Hip-Hop' },
  { query: 'Taylor Swift top songs', category: 'English & Global', eraOrMood: 'Pop' },
  { query: 'Dua Lipa hits', category: 'English & Global', eraOrMood: 'Dance Pop' },
  { query: 'Billie Eilish songs', category: 'English & Global', eraOrMood: 'Alternative Pop' },
  { query: 'Kendrick Lamar top tracks', category: 'English & Global', eraOrMood: 'Hip-Hop' },
  { query: 'Travis Scott songs', category: 'English & Global', eraOrMood: 'Trap / Hip-Hop' },
  { query: 'Coldplay greatest hits', category: 'English & Global', eraOrMood: 'Pop Rock' },
  { query: 'Bruno Mars hits', category: 'English & Global', eraOrMood: 'Pop / Funk' },
  { query: 'Sabrina Carpenter songs', category: 'English & Global', eraOrMood: 'Pop' },
  { query: 'SZA R&B hits', category: 'English & Global', eraOrMood: 'R&B' },
  { query: 'Fred again house music', category: 'English & Global', eraOrMood: 'Electronic' },
  { query: 'Calvin Harris dance hits', category: 'English & Global', eraOrMood: 'Electronic' },
  { query: 'Ed Sheeran hits', category: 'English & Global', eraOrMood: 'Acoustic Pop' },
  { query: 'Ariana Grande hits', category: 'English & Global', eraOrMood: 'Pop / R&B' },
  { query: 'Post Malone top hits', category: 'English & Global', eraOrMood: 'Hip-Hop / Pop' },
  { query: 'Afrobeats Global Top Hits', category: 'English & Global', eraOrMood: 'Global Hits' },
  { query: 'Latin Pop Global Hits', category: 'English & Global', eraOrMood: 'Global Hits' },
];

const ROUND_MODIFIERS = [
  '',
  'full audio',
  'top hits playlist',
  'best of jukebox',
  'collection',
  'evergreen hits',
  'unplugged',
  'live',
  'mixtape',
  'greatest hits',
];

export type HarvesterMode = 'idle' | 'batch' | 'autogrow';
export type HarvesterStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface HarvesterSnapshot {
  status: HarvesterStatus;
  mode: HarvesterMode;
  focusCategory: 'All' | CatalogLanguageCategory;
  batchTarget: number;
  addedThisSession: number;
  skippedThisSession: number;
  tracksPerMinute: number;
  currentQuery: string;
  queriesCompleted: number;
  errorsRecovered: number;
  stats: CatalogStats;
}

const INITIAL_STATS: CatalogStats = {
  total: 0,
  target: CATALOG_TARGET_COUNT,
  byLanguage: {
    Punjabi: 0,
    'Old Hindi Melodies': 0,
    'Trending Hindi': 0,
    'English & Global': 0,
  },
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

class CatalogHarvesterController {
  private snapshot: HarvesterSnapshot = {
    status: 'idle',
    mode: 'idle',
    focusCategory: 'All',
    batchTarget: 1000,
    addedThisSession: 0,
    skippedThisSession: 0,
    tracksPerMinute: 0,
    currentQuery: '',
    queriesCompleted: 0,
    errorsRecovered: 0,
    stats: INITIAL_STATS,
  };

  private listeners = new Set<() => void>();
  private runToken = 0;
  private abortController: AbortController | null = null;
  private addTimestamps: Array<{ ts: number; count: number }> = [];
  private cursor: HarvestCursorState = {
    round: 0,
    queryIndex: 0,
    page: 1,
    updatedAt: 0,
  };
  private initialized = false;

  constructor() {
    if (typeof window !== 'undefined') {
      subscribeCatalogStatsChange(() => {
        void this.refreshStats();
      });
    }
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    const [stats, savedCursor] = await Promise.all([
      getCatalogStats(),
      getCatalogMeta<HarvestCursorState>('harvest_cursor'),
    ]);
    if (savedCursor && typeof savedCursor.queryIndex === 'number') {
      this.cursor = savedCursor;
    }
    this.updateSnapshot({ stats });
  }

  public async refreshStats(): Promise<CatalogStats> {
    const stats = await getCatalogStats();
    this.updateSnapshot({ stats });
    return stats;
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (!this.initialized) {
      void this.init();
    }
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): HarvesterSnapshot => this.snapshot;

  private updateSnapshot(partial: Partial<HarvesterSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    for (const l of this.listeners) {
      try {
        l();
      } catch {
        // Ignore subscriber error
      }
    }
  }

  public setFocusCategory(category: 'All' | CatalogLanguageCategory): void {
    this.updateSnapshot({ focusCategory: category });
  }

  private recordAdditions(added: number): number {
    const now = Date.now();
    if (added > 0) {
      this.addTimestamps.push({ ts: now, count: added });
    }
    const cutoff = now - 60_000;
    this.addTimestamps = this.addTimestamps.filter((item) => item.ts >= cutoff);
    const recentTotal = this.addTimestamps.reduce((acc, item) => acc + item.count, 0);
    const earliest = this.addTimestamps[0]?.ts ?? now;
    const elapsedMin = Math.max(0.15, (now - earliest) / 60_000);
    return Math.round(recentTotal / elapsedMin);
  }

  private buildActiveSeedPool(focus: 'All' | CatalogLanguageCategory): HarvestSeedQuery[] {
    if (focus === 'All') {
      // Interleave categories so all 4 grow evenly on every batch
      const buckets: Record<CatalogLanguageCategory, HarvestSeedQuery[]> = {
        Punjabi: CURATED_HARVEST_SEEDS.filter((s) => s.category === 'Punjabi'),
        'Old Hindi Melodies': CURATED_HARVEST_SEEDS.filter((s) => s.category === 'Old Hindi Melodies'),
        'Trending Hindi': CURATED_HARVEST_SEEDS.filter((s) => s.category === 'Trending Hindi'),
        'English & Global': CURATED_HARVEST_SEEDS.filter((s) => s.category === 'English & Global'),
      };
      const interleaved: HarvestSeedQuery[] = [];
      const maxLen = Math.max(
        buckets.Punjabi.length,
        buckets['Old Hindi Melodies'].length,
        buckets['Trending Hindi'].length,
        buckets['English & Global'].length,
      );
      for (let i = 0; i < maxLen; i++) {
        for (const cat of ['Punjabi', 'Old Hindi Melodies', 'Trending Hindi', 'English & Global'] as const) {
          if (buckets[cat][i]) interleaved.push(buckets[cat][i]);
        }
      }
      return interleaved;
    }
    return CURATED_HARVEST_SEEDS.filter((s) => s.category === focus);
  }

  private async fetchHarvestBatchWithFallback(
    seed: HarvestSeedQuery,
    page: number,
    round: number,
    signal: AbortSignal,
  ): Promise<CatalogTrackInput[]> {
    const mod = ROUND_MODIFIERS[round % ROUND_MODIFIERS.length];
    const effectiveQuery = mod ? `${seed.query} ${mod}` : seed.query;
    const includePlaylists = page === 1 && round < 4 ? '1' : '0';

    const mapTracks = (tracks: Track[]): CatalogTrackInput[] =>
      tracks.map((t) => ({
        id: t.id,
        videoId: t.previewUrl?.startsWith('youtube://')
          ? t.previewUrl.slice('youtube://'.length)
          : t.id.startsWith('yt_')
            ? t.id.slice(3)
            : '',
        title: t.title,
        artist: t.artist,
        album: t.album,
        language: seed.category,
        eraOrMood: seed.eraOrMood,
        durationSec: t.durationMs > 0 ? Math.round(t.durationMs / 1000) : 0,
        thumbnail: t.artworkUrl,
        genre: t.genre,
        source: 'youtube',
        previewUrl: t.previewUrl,
        releaseYear: t.releaseYear,
      }));

    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal.aborted) return [];
      try {
        const res = await fetch(
          `/api/catalog/harvest?q=${encodeURIComponent(effectiveQuery)}&page=${page}&playlists=${includePlaylists}&limit=130`,
          { signal },
        );
        if (res.status === 429 || res.status >= 500) {
          this.updateSnapshot({ errorsRecovered: this.snapshot.errorsRecovered + 1 });
          await sleep(800 * (attempt + 1));
          continue;
        }
        if (res.ok) {
          const json = (await res.json()) as { tracks?: Track[] };
          if (json.tracks && json.tracks.length > 0) {
            return mapTracks(json.tracks);
          }
        }
      } catch {
        if (signal.aborted) return [];
        this.updateSnapshot({ errorsRecovered: this.snapshot.errorsRecovered + 1 });
        await sleep(500);
      }

      // Fallback to /api/music/search (Piped / Invidious multi-instance)
      try {
        const fallbackRes = await fetch(
          `/api/music/search?q=${encodeURIComponent(effectiveQuery)}&limit=30`,
          { signal },
        );
        if (fallbackRes.ok) {
          const fallbackJson = (await fallbackRes.json()) as { songs?: Track[] };
          if (fallbackJson.songs && fallbackJson.songs.length > 0) {
            return mapTracks(fallbackJson.songs);
          }
        }
      } catch {
        if (signal.aborted) return [];
      }
    }

    return [];
  }

  public async harvestCustomQuery(
    query: string,
    category: CatalogLanguageCategory = 'Punjabi',
  ): Promise<number> {
    const clean = query.trim();
    if (!clean) return 0;
    const controller = new AbortController();
    const seed: HarvestSeedQuery = {
      query: clean,
      category,
      eraOrMood: 'Custom Harvest',
    };
    const [p1, p2] = await Promise.all([
      this.fetchHarvestBatchWithFallback(seed, 1, 0, controller.signal),
      this.fetchHarvestBatchWithFallback(seed, 2, 0, controller.signal),
    ]);
    const { added } = await upsertCatalogTracks([...p1, ...p2]);
    await this.refreshStats();
    return added;
  }

  public async startBatchHarvest(
    batchTarget = 1000,
    focus: 'All' | CatalogLanguageCategory = this.snapshot.focusCategory,
  ): Promise<void> {
    await this.runHarvestLoop('batch', batchTarget, focus, false);
  }

  public async startAutoGrowTo100k(
    focus: 'All' | CatalogLanguageCategory = this.snapshot.focusCategory,
  ): Promise<void> {
    await this.runHarvestLoop('autogrow', CATALOG_TARGET_COUNT, focus, false);
  }

  public pause(): void {
    this.runToken++;
    this.abortController?.abort();
    this.abortController = null;
    if (this.snapshot.status === 'running') {
      this.updateSnapshot({ status: 'paused', tracksPerMinute: 0 });
    }
  }

  public async resume(): Promise<void> {
    if (this.snapshot.status !== 'paused') return;
    const { mode, batchTarget, focusCategory } = this.snapshot;
    if (mode === 'idle') return;
    await this.runHarvestLoop(mode, batchTarget, focusCategory, true);
  }

  public stop(): void {
    this.runToken++;
    this.abortController?.abort();
    this.abortController = null;
    this.updateSnapshot({
      status: 'idle',
      mode: 'idle',
      currentQuery: '',
      tracksPerMinute: 0,
    });
  }

  private async runHarvestLoop(
    mode: 'batch' | 'autogrow',
    targetAmount: number,
    focus: 'All' | CatalogLanguageCategory,
    isResume: boolean,
  ): Promise<void> {
    this.runToken++;
    const myToken = this.runToken;
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;

    await this.init();
    const initialStats = await this.refreshStats();

    if (!isResume) {
      this.addTimestamps = [];
    }

    this.updateSnapshot({
      status: 'running',
      mode,
      focusCategory: focus,
      batchTarget: targetAmount,
      addedThisSession: isResume ? this.snapshot.addedThisSession : 0,
      skippedThisSession: isResume ? this.snapshot.skippedThisSession : 0,
      errorsRecovered: isResume ? this.snapshot.errorsRecovered : 0,
      stats: initialStats,
    });

    const seedPool = this.buildActiveSeedPool(focus);
    const CONCURRENCY = 3;

    const nextSeedStep = (): { seed: HarvestSeedQuery; page: number; round: number } => {
      const idx = this.cursor.queryIndex % seedPool.length;
      const seed = seedPool[idx];
      const page = this.cursor.page;
      const round = this.cursor.round;

      this.cursor.queryIndex++;
      if (this.cursor.queryIndex >= seedPool.length) {
        this.cursor.queryIndex = 0;
        this.cursor.page++;
        if (this.cursor.page > 4) {
          this.cursor.page = 1;
          this.cursor.round++;
        }
      }
      this.cursor.updatedAt = Date.now();
      return { seed, page, round };
    };

    try {
      while (myToken === this.runToken && !controller.signal.aborted) {
        if (mode === 'batch' && this.snapshot.addedThisSession >= targetAmount) {
          this.updateSnapshot({ status: 'completed', currentQuery: '', tracksPerMinute: 0 });
          break;
        }
        if (mode === 'autogrow' && this.snapshot.stats.total >= CATALOG_TARGET_COUNT) {
          this.updateSnapshot({ status: 'completed', currentQuery: '', tracksPerMinute: 0 });
          break;
        }

        const jobs = Array.from({ length: CONCURRENCY }, () => nextSeedStep());
        this.updateSnapshot({
          currentQuery: `${jobs[0].seed.query} (${jobs[0].seed.category})`,
        });

        const batchResults = await Promise.all(
          jobs.map((job) =>
            this.fetchHarvestBatchWithFallback(job.seed, job.page, job.round, controller.signal),
          ),
        );

        if (myToken !== this.runToken || controller.signal.aborted) break;

        const combinedInputs = batchResults.flat();
        const { added, skipped } = await upsertCatalogTracks(combinedInputs);
        const latestStats = await getCatalogStats();
        const tpm = this.recordAdditions(added);

        await setCatalogMeta('harvest_cursor', this.cursor);

        this.updateSnapshot({
          addedThisSession: this.snapshot.addedThisSession + added,
          skippedThisSession: this.snapshot.skippedThisSession + skipped,
          queriesCompleted: this.snapshot.queriesCompleted + jobs.length,
          tracksPerMinute: tpm,
          stats: latestStats,
        });

        // Yield briefly to keep UI at 60 FPS & avoid hammering upstream public instances
        await sleep(220);
      }
    } finally {
      if (myToken === this.runToken && this.snapshot.status === 'running') {
        this.updateSnapshot({ status: 'idle', tracksPerMinute: 0, currentQuery: '' });
      }
    }
  }
}

export const catalogHarvester = new CatalogHarvesterController();

export function useCatalogHarvester(): HarvesterSnapshot {
  return useSyncExternalStore(catalogHarvester.subscribe, catalogHarvester.getSnapshot);
}
