import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { ingestionPipeline, type IngestedTrack } from './server/ingestionPipeline.ts';
import { generateDailyRecommendations, type HistorySignal } from './server/recommendationEngine.ts';
import {
  extractYouTubeVideoId,
  fetchArtistProfile,
  fetchGlobalPlaylistTracks,
  fetchRadioRecommendations,
  fetchYouTubeVideoTrack,
  harvestYouTubeCatalogBatch,
  searchGlobalMusic,
  searchYouTubeTracks,
} from './server/youtubeService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

interface SyncedLyricLine {
  timeSec: number;
  text: string;
}

interface LyricsPayload {
  synced: SyncedLyricLine[];
  plain: string[];
  source: 'lrclib' | 'unavailable';
  instrumental: boolean;
  matchedTitle?: string;
  matchedArtist?: string;
}

const lyricsCache = new Map<string, CacheEntry<LyricsPayload>>();

function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached<T>(cache: Map<string, CacheEntry<T>>, key: string, data: T, ttlMs: number): void {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

const MOOD_QUERY_MAP: Record<string, string[]> = {
  Focus: ['ambient instrumental', 'piano focus', 'study beats'],
  'Late Night': ['late night vibes', 'midnight r&b', 'dark synth'],
  Energetic: ['dance pop', 'electronic house', 'upbeat remix'],
  Chill: ['chill indie', 'lofi chillhop', 'dream pop'],
  Workout: ['workout hip hop', 'high energy edm', 'trap workout'],
  Acoustic: ['acoustic guitar', 'indie folk', 'unplugged'],
};

const GENRE_TRENDING_MAP: Record<string, string> = {
  Pop: 'Pop',
  'Hip-Hop': 'Hip-Hop/Rap',
  Electronic: 'Electronic',
  'R&B': 'R&B/Soul',
  Indie: 'Alternative',
  Rock: 'Rock',
  Jazz: 'Jazz',
  Classical: 'Classical',
  Acoustic: 'Acoustic',
};

const GENRE_SEARCH_MAP: Record<string, string[]> = {
  Pop: ['pop vocals', 'synth pop', 'indie pop'],
  'Hip-Hop': ['hip hop rap', 'melodic rap', 'boom bap'],
  Electronic: ['melodic house', 'electronic dance', 'future bass'],
  'R&B': ['r&b soul', 'neo soul', 'contemporary r&b'],
  Indie: ['indie rock', 'alternative indie', 'dream pop'],
  Rock: ['alternative rock', 'indie rock', 'modern rock'],
  Jazz: ['jazz piano', 'nu jazz', 'smooth jazz'],
  Classical: ['classical piano', 'orchestral strings', 'cello solo'],
  Acoustic: ['acoustic guitar', 'singer songwriter', 'acoustic folk'],
};

function parseLrc(lrcText: string): SyncedLyricLine[] {
  const lines = lrcText.split(/\r?\n/);
  const parsed: SyncedLyricLine[] = [];
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const line of lines) {
    const matches = [...line.matchAll(timeTagRegex)];
    if (matches.length === 0) continue;
    const text = line.replace(timeTagRegex, '').trim();
    if (!text) continue;
    for (const match of matches) {
      const minutes = Number.parseInt(match[1], 10);
      const seconds = Number.parseInt(match[2], 10);
      const fracStr = match[3] || '0';
      const frac = Number.parseInt(fracStr.padEnd(3, '0').slice(0, 3), 10) / 1000;
      const timeSec = minutes * 60 + seconds + frac;
      parsed.push({ timeSec, text });
    }
  }
  parsed.sort((a, b) => a.timeSec - b.timeSec);
  return parsed;
}

function isAllowedAudioHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.endsWith('.mzstatic.com') ||
    host === 'mzstatic.com' ||
    host.endsWith('.apple.com') ||
    host.endsWith('.itunes.apple.com') ||
    host.endsWith('.dzcdn.net')
  );
}

async function createServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // 1. Latest Releases served from persistent ingested catalog DB (paginated)
  app.get('/api/catalog/latest', async (req, res) => {
    try {
      const limitCount = Math.min(100, Math.max(10, Number.parseInt(String(req.query.limit || '50'), 10) || 50));
      const offset = Math.max(0, Number.parseInt(String(req.query.offset || '0'), 10) || 0);

      let page = ingestionPipeline.getLatestReleases(limitCount, offset);
      if (page.total === 0) {
        await ingestionPipeline.runDailyIngestion('on-demand-init');
        page = ingestionPipeline.getLatestReleases(limitCount, offset);
      }
      const status = ingestionPipeline.getPipelineStatus();
      res.json({
        updatedAt: status.lastDailyRunDate || new Date().toISOString().slice(0, 10),
        nextScheduledRunAt: status.nextScheduledRunAt,
        totalCatalogCount: status.totalTracks,
        total: page.total,
        tracks: page.tracks,
      });
    } catch (err) {
      console.error('Error fetching latest catalog:', err);
      res.status(500).json({ error: 'Failed to load latest music catalog.' });
    }
  });

  // 2. Search & Browse by Singer, Category/Language, Genre, Mood, or Release Era
  app.get('/api/catalog/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
      const mood = typeof req.query.mood === 'string' ? req.query.mood.trim() : '';
      const era = typeof req.query.era === 'string' ? req.query.era.trim() : '';
      const language = typeof req.query.language === 'string' ? req.query.language.trim() : '';

      let localMatches = ingestionPipeline.queryCatalog({ q, genre, mood, era, language });

      // Enrich persistent DB dynamically with full-length tracks only when local matches are sparse
      if (localMatches.length < 12) {
        const fetches: Array<Promise<IngestedTrack[]>> = [];
        if (q) {
          fetches.push(ingestionPipeline.fetchAudiusSearch(q, 24));
        } else if (language) {
          const langHint =
            language === 'Punjabi' || language === 'Hindi' || language === 'English'
              ? language
              : undefined;
          const langQueries: Record<string, string[]> = {
            Punjabi: ['punjabi', 'karan aujla', 'cheema y', 'diljit dosanjh', 'ap dhillon', 'navaan sandhu'],
            Hindi: ['hindi', 'bollywood', 'arijit singh', 'kishore kumar', 'lata mangeshkar', 'old hindi melodies'],
            English: ['pop', 'indie', 'electronic'],
            Trending: ['2026', 'trending', 'remix'],
          };
          for (const term of langQueries[language] || [language]) {
            fetches.push(ingestionPipeline.fetchAudiusSearch(term, 20, 0, langHint, language === 'Trending'));
          }
        } else if (mood && MOOD_QUERY_MAP[mood]) {
          for (const term of MOOD_QUERY_MAP[mood]) {
            fetches.push(ingestionPipeline.fetchAudiusSearch(term, 10));
          }
        } else if (genre) {
          const trendingGenre = GENRE_TRENDING_MAP[genre];
          if (trendingGenre) {
            fetches.push(ingestionPipeline.fetchAudiusTrending(trendingGenre, 18));
          }
          for (const term of GENRE_SEARCH_MAP[genre] || [genre]) {
            fetches.push(ingestionPipeline.fetchAudiusSearch(term, 8));
          }
        } else if (era) {
          const eraTerms: Record<string, string[]> = {
            '2026': ['2026', 'new release'],
            '2025': ['2025', 'remix'],
            '2020s': ['electronic', 'indie', 'pop'],
            '2010s': ['classic house', '2016', '2018'],
            '2000s': ['2000s', 'retro'],
            Classics: ['classical', 'jazz standard', 'vintage soul'],
          };
          for (const term of eraTerms[era] || [era]) {
            fetches.push(ingestionPipeline.fetchAudiusSearch(term, 12));
          }
        }

        if (fetches.length > 0) {
          const batches = await Promise.allSettled(fetches);
          const fresh: IngestedTrack[] = [];
          for (const b of batches) {
            if (b.status === 'fulfilled') {
              for (const t of b.value) {
                if (mood && !t.moods.includes(mood)) {
                  t.moods = [mood, ...t.moods].slice(0, 3);
                }
                fresh.push(t);
              }
            }
          }
          if (fresh.length > 0) {
            ingestionPipeline.upsertTracks(fresh);
            localMatches = ingestionPipeline.queryCatalog({ q, genre, mood, era, language });
            if (localMatches.length === 0 && q) {
              localMatches = fresh;
            }
          }
        }
      }

      const limitCount = Math.min(100, Math.max(10, Number.parseInt(String(req.query.limit || '50'), 10) || 50));
      const offset = Math.max(0, Number.parseInt(String(req.query.offset || '0'), 10) || 0);
      res.json({
        total: localMatches.length,
        tracks: localMatches.slice(offset, offset + limitCount),
      });
    } catch (err) {
      console.error('Error searching catalog:', err);
      res.status(500).json({ error: 'Search failed.' });
    }
  });

  // 3. Daily Personalized Recommendations based on Listening History, Genres & Moods
  app.get('/api/catalog/recommendations', async (req, res) => {
    try {
      const genresRaw = typeof req.query.genres === 'string' ? req.query.genres : '';
      const moodsRaw = typeof req.query.moods === 'string' ? req.query.moods : '';
      const artistsRaw = typeof req.query.artists === 'string' ? req.query.artists : '';

      const bundle = await generateDailyRecommendations({
        history: [],
        favoriteGenres: genresRaw.split(',').map((s) => s.trim()).filter(Boolean),
        favoriteMoods: moodsRaw.split(',').map((s) => s.trim()).filter(Boolean),
        favoriteArtists: artistsRaw.split(',').map((s) => s.trim()).filter(Boolean),
      });
      res.json(bundle);
    } catch (err) {
      console.error('Error building daily recommendations:', err);
      res.status(500).json({ error: 'Failed to generate daily recommendations.' });
    }
  });

  app.post('/api/catalog/recommendations', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        history?: HistorySignal[];
        favoriteGenres?: string[];
        favoriteMoods?: string[];
        favoriteArtists?: string[];
      };
      const bundle = await generateDailyRecommendations({
        history: Array.isArray(body.history) ? body.history.slice(0, 60) : [],
        favoriteGenres: Array.isArray(body.favoriteGenres) ? body.favoriteGenres.slice(0, 10) : [],
        favoriteMoods: Array.isArray(body.favoriteMoods) ? body.favoriteMoods.slice(0, 10) : [],
        favoriteArtists: Array.isArray(body.favoriteArtists) ? body.favoriteArtists.slice(0, 10) : [],
      });
      res.json(bundle);
    } catch (err) {
      console.error('Error building personalized daily recommendations:', err);
      res.status(500).json({ error: 'Failed to generate daily recommendations.' });
    }
  });

  // 4. Automated Ingestion Pipeline Status & On-Demand Sync
  app.get('/api/catalog/pipeline', (_req, res) => {
    res.json(ingestionPipeline.getPipelineStatus());
  });

  app.post('/api/catalog/pipeline/sync', async (_req, res) => {
    try {
      const run = await ingestionPipeline.runDailyIngestion('manual-sync');
      const status = ingestionPipeline.getPipelineStatus();
      const page = ingestionPipeline.getLatestReleases(50, 0);
      res.json({ run, status, tracks: page.tracks, total: page.total });
    } catch (err) {
      console.error('Manual pipeline sync failed:', err);
      res.status(500).json({ error: 'Pipeline sync failed.' });
    }
  });

  // 4b. Seed export for fast client IndexedDB hydration + Batch Harvester endpoint
  app.get('/api/catalog/seed-export', (req, res) => {
    try {
      const limitCount = Math.min(3000, Math.max(50, Number.parseInt(String(req.query.limit || '2000'), 10) || 2000));
      const offset = Math.max(0, Number.parseInt(String(req.query.offset || '0'), 10) || 0);
      const page = ingestionPipeline.getLatestReleases(limitCount, offset);
      res.json({
        total: page.total,
        offset,
        tracks: page.tracks,
      });
    } catch (err) {
      console.error('Seed export failed:', err);
      res.status(500).json({ error: 'Failed to export seed catalog.' });
    }
  });

  app.get('/api/catalog/harvest', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q) {
        res.status(400).json({ error: 'Missing harvest query.' });
        return;
      }
      const page = Math.max(1, Math.min(10, Number.parseInt(String(req.query.page || '1'), 10) || 1));
      const includePlaylists = req.query.playlists !== '0';
      const limit = Math.min(180, Math.max(20, Number.parseInt(String(req.query.limit || '120'), 10) || 120));
      const result = await harvestYouTubeCatalogBatch(q, { page, includePlaylists, limit });
      res.json({
        query: q,
        page,
        instanceUsed: result.instanceUsed,
        count: result.tracks.length,
        tracks: result.tracks,
      });
    } catch (err) {
      console.error('Catalog harvest error:', err);
      res.status(500).json({ error: 'Catalog harvest request failed.' });
    }
  });

  // 5. Real-Time Synced Lyrics & Search via LRCLIB
  app.get('/api/lyrics', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const rawArtist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
      const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim() : '';
      const album = typeof req.query.album === 'string' ? req.query.album.trim() : '';

      if (!q && !rawTitle) {
        res.status(400).json({ error: 'Missing search query or track title.' });
        return;
      }

      const cleanTitleText = (input: string) =>
        input
          .replace(/\s*\([^)]*\)\s*/g, ' ')
          .replace(/\s*\[[^\]]*\]\s*/g, ' ')
          .replace(/\b(official\s*(video|audio|lyric\s*video|music\s*video)|lyrics?|hd|4k|remastered)\b/gi, '')
          .replace(/\s+(feat\.|ft\.)\s+.+$/i, '')
          .replace(/\s{2,}/g, ' ')
          .trim();

      let cleanTitle = cleanTitleText(rawTitle || q);
      let cleanArtist = rawArtist;

      // Handle "Artist - Song Title" formatting common in YouTube/local filenames
      if ((!cleanArtist || /^(local artist|youtube|youtube music|unknown)$/i.test(cleanArtist)) && cleanTitle.includes(' - ')) {
        const parts = cleanTitle.split(' - ');
        if (parts.length >= 2) {
          cleanArtist = parts[0].trim();
          cleanTitle = parts.slice(1).join(' - ').trim();
        }
      }
      if (/^(local artist|youtube|youtube music|unknown|various artists)$/i.test(cleanArtist)) {
        cleanArtist = '';
      }

      const cacheKey = q
        ? `lyrics:q:${q.toLowerCase()}`
        : `lyrics:${cleanArtist.toLowerCase()}:${cleanTitle.toLowerCase()}`;
      const cached = getCached(lyricsCache, cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      type LrcLibItem = {
        trackName?: string;
        artistName?: string;
        syncedLyrics?: string;
        plainLyrics?: string;
        instrumental?: boolean;
      };

      const queryLrclib = async (params: Record<string, string>): Promise<LrcLibItem[]> => {
        const searchUrl = new URL('https://lrclib.net/api/search');
        for (const [k, v] of Object.entries(params)) {
          if (v) searchUrl.searchParams.set(k, v);
        }
        const r = await fetch(searchUrl.toString(), {
          headers: { 'User-Agent': 'SonoraMusicApp/1.0' },
        });
        if (!r.ok) return [];
        const data = (await r.json()) as unknown;
        return Array.isArray(data) ? (data as LrcLibItem[]) : [];
      };

      let items: LrcLibItem[] = [];
      if (q) {
        items = await queryLrclib({ q });
      } else {
        if (cleanArtist && cleanTitle) {
          items = await queryLrclib({
            track_name: cleanTitle,
            artist_name: cleanArtist,
            album_name: album,
          });
        }
        if (items.length === 0 && cleanTitle) {
          items = await queryLrclib({ q: cleanArtist ? `${cleanTitle} ${cleanArtist}` : cleanTitle });
        }
        if (items.length === 0 && cleanTitle) {
          items = await queryLrclib({ track_name: cleanTitle });
        }
      }

      let payload: LyricsPayload = {
        synced: [],
        plain: [],
        source: 'unavailable',
        instrumental: false,
      };

      if (items.length > 0) {
        const best =
          items.find((i) => i.syncedLyrics) ||
          items.find((i) => i.plainLyrics) ||
          items[0];
        if (best.instrumental) {
          payload = {
            synced: [],
            plain: [],
            source: 'lrclib',
            instrumental: true,
            matchedTitle: best.trackName,
            matchedArtist: best.artistName,
          };
        } else {
          const synced = best.syncedLyrics ? parseLrc(best.syncedLyrics) : [];
          const plain = best.plainLyrics
            ? best.plainLyrics
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean)
            : synced.map((s) => s.text);
          if (synced.length > 0 || plain.length > 0) {
            payload = {
              synced,
              plain,
              source: 'lrclib',
              instrumental: false,
              matchedTitle: best.trackName,
              matchedArtist: best.artistName,
            };
          }
        }
      }

      setCached(lyricsCache, cacheKey, payload, 60 * 60 * 1000);
      res.json(payload);
    } catch (err) {
      console.error('Lyrics fetch error:', err);
      res.json({ synced: [], plain: [], source: 'unavailable', instrumental: false });
    }
  });

  // 6. Full-Length Audius Audio Stream with LRU Byte-Range Seeking & CORS
  const streamCache = new Map<string, { buf: Buffer; contentType: string; touchedAt: number }>();
  const MAX_STREAM_CACHE = 10;

  app.get('/api/stream/audius/:trackId', async (req, res) => {
    try {
      const trackId = req.params.trackId || '';
      if (!/^[a-zA-Z0-9_\-]+$/.test(trackId) || trackId.length > 64) {
        res.status(400).send('Invalid track id');
        return;
      }

      const cached = streamCache.get(trackId);
      if (cached) {
        cached.touchedAt = Date.now();
        const total = cached.buf.length;
        const rangeHeader = req.headers.range;
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Type', cached.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');

        if (rangeHeader) {
          const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
          if (match) {
            const start = Number.parseInt(match[1], 10);
            const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
            if (start >= 0 && start < total && end >= start) {
              const slice = cached.buf.subarray(start, end + 1);
              res.status(206);
              res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
              res.setHeader('Content-Length', String(slice.length));
              res.send(slice);
              return;
            }
          }
        }

        res.status(200);
        res.setHeader('Content-Length', String(total));
        res.send(cached.buf);
        return;
      }

      const upstream = await fetch(`https://api.audius.co/v1/tracks/${encodeURIComponent(trackId)}/stream`, {
        redirect: 'follow',
        headers: { 'User-Agent': 'SonoraMusicApp/2.0' },
      });

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).send('Unable to load audio stream');
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      const contentLength = upstream.headers.get('content-length');
      res.status(200);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      const MAX_CACHE_BYTES = 25 * 1024 * 1024;
      const reader = upstream.body.getReader();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          const buf = Buffer.from(value);
          res.write(buf);
          if (totalBytes + buf.length <= MAX_CACHE_BYTES) {
            chunks.push(buf);
            totalBytes += buf.length;
          }
        }
      }
      res.end();

      if (chunks.length > 0 && totalBytes <= MAX_CACHE_BYTES) {
        if (streamCache.size >= MAX_STREAM_CACHE) {
          let oldestKey: string | null = null;
          let oldestTime = Infinity;
          for (const [k, v] of streamCache.entries()) {
            if (v.touchedAt < oldestTime) {
              oldestTime = v.touchedAt;
              oldestKey = k;
            }
          }
          if (oldestKey) streamCache.delete(oldestKey);
        }
        streamCache.set(trackId, {
          buf: Buffer.concat(chunks),
          contentType,
          touchedAt: Date.now(),
        });
      }
    } catch (err) {
      console.error('Audius stream error:', err);
      if (!res.headersSent) {
        res.status(500).send('Stream failed');
      } else {
        res.end();
      }
    }
  });

  // 7. CORS-Safe Audio Stream Proxy (Enables Web Audio EQ + Offline Download for external URLs)
  app.get('/api/audio-proxy', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
      if (!rawUrl) {
        res.status(400).send('Missing url');
        return;
      }
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).send('Invalid url');
        return;
      }
      if (parsed.protocol !== 'https:' || !isAllowedAudioHost(parsed.hostname)) {
        res.status(403).send('Disallowed audio host');
        return;
      }

      const headers: Record<string, string> = {
        'User-Agent': 'SonoraMusicApp/2.0',
      };
      if (typeof req.headers.range === 'string') {
        headers.Range = req.headers.range;
      }

      const upstream = await fetch(parsed.toString(), { headers });
      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).send('Upstream audio error');
        return;
      }

      res.status(upstream.status);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const ct = upstream.headers.get('content-type') || 'audio/mp4';
      res.setHeader('Content-Type', ct);
      const cl = upstream.headers.get('content-length');
      if (cl) res.setHeader('Content-Length', cl);
      const cr = upstream.headers.get('content-range');
      if (cr) res.setHeader('Content-Range', cr);
      const ar = upstream.headers.get('accept-ranges');
      if (ar) res.setHeader('Accept-Ranges', ar);

      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      console.error('Audio proxy error:', err);
      res.status(500).send('Audio proxy failed');
    }
  });

  // 8. YouTube URL Info & Search (streams audio in hidden client IFrame Player)
  app.get('/api/youtube/info', async (req, res) => {
    try {
      const rawInput =
        typeof req.query.url === 'string'
          ? req.query.url
          : typeof req.query.videoId === 'string'
            ? req.query.videoId
            : '';

      const videoId = extractYouTubeVideoId(rawInput);
      if (!videoId) {
        res.status(400).json({ error: 'Please paste a valid YouTube video or YouTube Music URL.' });
        return;
      }

      const track = await fetchYouTubeVideoTrack(videoId);
      res.json({ track, videoId });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load YouTube track.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/youtube/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q) {
        res.status(400).json({ error: 'Missing search query.' });
        return;
      }
      const limit = Math.min(25, Math.max(5, Number.parseInt(String(req.query.limit || '18'), 10) || 18));
      const tracks = await searchYouTubeTracks(q, limit);
      res.json({ tracks, total: tracks.length });
    } catch (err) {
      console.error('YouTube search error:', err);
      res.status(500).json({ error: 'Failed to search YouTube.' });
    }
  });

  // 9. Global Music Search (Piped + Invidious multi-instance fallback + YouTube fallback)
  app.get('/api/music/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!q) {
        res.status(400).json({ error: 'Missing search query.' });
        return;
      }
      const limit = Math.min(30, Math.max(6, Number.parseInt(String(req.query.limit || '24'), 10) || 24));
      const result = await searchGlobalMusic(q, limit);
      res.json(result);
    } catch (err) {
      console.error('Global music search error:', err);
      res.status(500).json({ error: 'Unable to search global music right now.' });
    }
  });

  // 10. Artist Profile (Top Tracks + Playlists/Albums)
  app.get('/api/music/artist', async (req, res) => {
    try {
      const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Missing artist name.' });
        return;
      }
      const profile = await fetchArtistProfile(name);
      res.json(profile);
    } catch (err) {
      console.error('Artist profile error:', err);
      res.status(500).json({ error: 'Failed to load artist profile.' });
    }
  });

  // 11. Global Playlist / Album Tracklist Expansion
  app.get('/api/music/playlist', async (req, res) => {
    try {
      const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
      const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
      if (!id) {
        res.status(400).json({ error: 'Missing playlist ID.' });
        return;
      }
      const tracks = await fetchGlobalPlaylistTracks(id, title);
      res.json({ tracks });
    } catch (err) {
      console.error('Playlist tracks error:', err);
      res.status(500).json({ error: 'Failed to load album or playlist tracks.' });
    }
  });

  // 12. Endless Autoplay Radio Recommendations
  app.get('/api/music/radio', async (req, res) => {
    try {
      const videoId = typeof req.query.videoId === 'string' ? req.query.videoId.trim() : '';
      const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
      const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
      const excludeRaw = typeof req.query.exclude === 'string' ? req.query.exclude : '';
      const excludeIds = excludeRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 60);

      if (!videoId && !title && !artist) {
        res.status(400).json({ error: 'Missing radio seed track information.' });
        return;
      }

      const tracks = await fetchRadioRecommendations(videoId, title, artist, excludeIds);
      res.json({ tracks });
    } catch (err) {
      console.error('Autoplay radio error:', err);
      res.status(500).json({ error: 'Failed to load radio tracks.' });
    }
  });

  const isProduction =
    process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sonora server listening on http://0.0.0.0:${port}`);
    // Start automated daily catalog ingestion scheduler after binding port
    ingestionPipeline.startScheduler();
  });
}

createServer().catch((err) => {
  console.error('Failed to start Sonora server:', err);
  process.exit(1);
});
