import type { IngestedTrack } from './ingestionPipeline.ts';

export interface YouTubeTrack extends Omit<IngestedTrack, 'source'> {
  source: 'youtube';
}

export interface GlobalPlaylistItem {
  id: string;
  title: string;
  artist: string;
  artworkUrl: string;
  trackCount: number;
  source: 'piped' | 'invidious' | 'youtube';
}

export interface GlobalSearchTopResult {
  kind: 'song' | 'artist' | 'playlist';
  track?: YouTubeTrack;
  artistName?: string;
  artworkUrl?: string;
  playlist?: GlobalPlaylistItem;
}

export interface GlobalSearchResult {
  query: string;
  instanceUsed: string;
  topResult: GlobalSearchTopResult | null;
  songs: YouTubeTrack[];
  playlists: GlobalPlaylistItem[];
}

export interface ArtistProfilePayload {
  name: string;
  artworkUrl: string;
  instanceUsed: string;
  topTracks: YouTubeTrack[];
  playlists: GlobalPlaylistItem[];
}

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

// Curated SSRF-safe allowlist of public Piped & Invidious instances
const PIPED_INSTANCES = [
  'https://api.piped.private.coffee',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.leptons.xyz',
] as const;

const INVIDIOUS_INSTANCES = [
  'https://yewtu.be',
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://invidious.jing.rocks',
] as const;

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const infoCache = new Map<string, CacheEntry<YouTubeTrack>>();
const searchCache = new Map<string, CacheEntry<YouTubeTrack[]>>();
const globalSearchCache = new Map<string, CacheEntry<GlobalSearchResult>>();
const artistCache = new Map<string, CacheEntry<ArtistProfilePayload>>();
const playlistCache = new Map<string, CacheEntry<YouTubeTrack[]>>();
const radioCache = new Map<string, CacheEntry<YouTubeTrack[]>>();

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.data;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, data: T, ttlMs: number): void {
  if (map.size > 250) {
    const firstKey = map.keys().next().value;
    if (firstKey) map.delete(firstKey);
  }
  map.set(key, { data, expiresAt: Date.now() + ttlMs });
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (YOUTUBE_VIDEO_ID_RE.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`,
    );
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    return YOUTUBE_VIDEO_ID_RE.test(seg) ? seg : null;
  }

  const vParam = parsed.searchParams.get('v') || '';
  if (YOUTUBE_VIDEO_ID_RE.test(vParam)) {
    return vParam;
  }

  const parts = parsed.pathname.split('/').filter(Boolean);
  if (
    parts.length >= 2 &&
    (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v')
  ) {
    const candidate = parts[1];
    return YOUTUBE_VIDEO_ID_RE.test(candidate) ? candidate : null;
  }

  return null;
}

function extractVideoIdFromUrlOrPath(urlOrPath: string): string | null {
  if (!urlOrPath) return null;
  if (YOUTUBE_VIDEO_ID_RE.test(urlOrPath)) return urlOrPath;
  try {
    const u = new URL(urlOrPath, 'https://www.youtube.com');
    const v = u.searchParams.get('v');
    if (v && YOUTUBE_VIDEO_ID_RE.test(v)) return v;
    const parts = u.pathname.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    if (YOUTUBE_VIDEO_ID_RE.test(last)) return last;
  } catch {
    // Ignore invalid URL
  }
  return null;
}

function extractPlaylistIdFromUrlOrPath(urlOrPath: string): string | null {
  if (!urlOrPath) return null;
  if (YOUTUBE_PLAYLIST_ID_RE.test(urlOrPath) && !urlOrPath.includes('/')) return urlOrPath;
  try {
    const u = new URL(urlOrPath, 'https://www.youtube.com');
    const list = u.searchParams.get('list');
    if (list && YOUTUBE_PLAYLIST_ID_RE.test(list)) return list;
  } catch {
    // Ignore
  }
  return null;
}

function splitArtistAndTitle(rawTitle: string, channelName: string): { artist: string; title: string } {
  const cleanChannel =
    channelName
      .replace(/\s*-\s*Topic$/i, '')
      .replace(/\s*VEVO$/i, '')
      .trim() || 'YouTube';

  const cleanedTitle = rawTitle
    .replace(
      /\s*\((Official\s*(Music\s*)?Video|Official\s*Audio|Lyrics?|Lyric\s*Video|Visualizer|HD|4K|Audio)\)/gi,
      '',
    )
    .replace(
      /\s*\[(Official\s*(Music\s*)?Video|Official\s*Audio|Lyrics?|Lyric\s*Video|Visualizer|HD|4K|Audio)\]/gi,
      '',
    )
    .trim();

  const sepIdx = cleanedTitle.indexOf(' - ');
  if (sepIdx > 1 && sepIdx < cleanedTitle.length - 3) {
    const left = cleanedTitle.slice(0, sepIdx).trim();
    const right = cleanedTitle.slice(sepIdx + 3).trim();
    if (left.length <= 50 && right.length >= 2) {
      return { artist: left, title: right };
    }
  }

  return { artist: cleanChannel, title: cleanedTitle || rawTitle.trim() };
}

function parseDurationTextToMs(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((p) => Number.parseInt(p, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) {
    return (parts[0] * 60 + parts[1]) * 1000;
  }
  if (parts.length === 3) {
    return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  }
  return 0;
}

function normalizeThumbnailUrl(videoId: string, _candidateUrl?: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function buildYouTubeTrack(opts: {
  videoId: string;
  rawTitle: string;
  rawChannel: string;
  durationMs: number;
  thumbnailUrl?: string;
  album?: string;
  genre?: string;
}): YouTubeTrack {
  const nowYear = new Date().getFullYear();
  const { artist, title } = splitArtistAndTitle(opts.rawTitle, opts.rawChannel);
  const track: YouTubeTrack = {
    id: `yt_${opts.videoId}`,
    title,
    artist,
    album: (opts.album || opts.rawChannel || 'Single').trim(),
    genre: opts.genre || 'Music',
    moods: ['Streaming'],
    artworkUrl: normalizeThumbnailUrl(opts.videoId, opts.thumbnailUrl),
    previewUrl: `youtube://${opts.videoId}`,
    durationMs: opts.durationMs > 0 ? opts.durationMs : 0,
    releaseDate: `${nowYear}-01-01`,
    releaseYear: nowYear,
    releaseEra: String(nowYear),
    ingestedAt: new Date().toISOString(),
    isNewRelease: false,
    source: 'youtube',
  };
  setCached(infoCache, opts.videoId, track, 30 * 60 * 1000);
  return track;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 3500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SonoraMusicApp/2.0',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function racePublicEndpoints<T>(
  endpoints: readonly string[],
  worker: (baseUrl: string) => Promise<T>,
): Promise<{ data: T; instance: string } | null> {
  try {
    return await Promise.any(
      endpoints.map(async (baseUrl) => {
        const data = await worker(baseUrl);
        return { data, instance: baseUrl };
      }),
    );
  } catch {
    return null;
  }
}

interface PipedSearchItem {
  url?: string;
  type?: string;
  title?: string;
  name?: string;
  thumbnail?: string;
  uploaderName?: string;
  duration?: number;
  videos?: number;
  isShort?: boolean;
}

interface PipedStreamsResponse {
  title?: string;
  uploader?: string;
  thumbnailUrl?: string;
  duration?: number;
  relatedStreams?: PipedSearchItem[];
}

interface InvidiousSearchItem {
  type?: string;
  videoId?: string;
  playlistId?: string;
  title?: string;
  author?: string;
  lengthSeconds?: number;
  videoCount?: number;
  playlistThumbnail?: string;
  videoThumbnails?: Array<{ url?: string; quality?: string }>;
}

interface InvidiousVideoResponse {
  recommendedVideos?: Array<{
    videoId?: string;
    title?: string;
    author?: string;
    lengthSeconds?: number;
    videoThumbnails?: Array<{ url?: string }>;
  }>;
}

interface InvidiousPlaylistResponse {
  title?: string;
  author?: string;
  videos?: Array<{
    videoId?: string;
    title?: string;
    author?: string;
    lengthSeconds?: number;
    videoThumbnails?: Array<{ url?: string }>;
  }>;
}

function parsePipedSongItems(items: PipedSearchItem[], limit: number): YouTubeTrack[] {
  const tracks: YouTubeTrack[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item.isShort) continue;
    if (item.type && item.type !== 'stream') continue;
    const videoId = extractVideoIdFromUrlOrPath(item.url || '');
    if (!videoId || seen.has(videoId)) continue;
    const durationSec = typeof item.duration === 'number' ? item.duration : 0;
    // Skip ultra-short clips (< 40s) when duration is known
    if (durationSec > 0 && durationSec < 40) continue;
    const rawTitle = (item.title || item.name || '').trim();
    if (!rawTitle) continue;
    seen.add(videoId);
    tracks.push(
      buildYouTubeTrack({
        videoId,
        rawTitle,
        rawChannel: item.uploaderName || 'Music',
        durationMs: durationSec > 0 ? durationSec * 1000 : 0,
        thumbnailUrl: item.thumbnail,
      }),
    );
    if (tracks.length >= limit) break;
  }
  return tracks;
}

function parsePipedPlaylists(items: PipedSearchItem[], limit: number): GlobalPlaylistItem[] {
  const out: GlobalPlaylistItem[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item.type && item.type !== 'playlist') continue;
    const plId = extractPlaylistIdFromUrlOrPath(item.url || '');
    const title = (item.name || item.title || '').trim();
    if (!plId || !title || seen.has(plId)) continue;
    seen.add(plId);
    out.push({
      id: plId,
      title,
      artist: (item.uploaderName || 'Playlist').replace(/\s*-\s*Topic$/i, '').trim(),
      artworkUrl: item.thumbnail || '',
      trackCount: typeof item.videos === 'number' && item.videos > 0 ? item.videos : 0,
      source: 'piped',
    });
    if (out.length >= limit) break;
  }
  return out;
}

async function queryPipedSearch(
  query: string,
  limit: number,
): Promise<{ songs: YouTubeTrack[]; playlists: GlobalPlaylistItem[]; instance: string } | null> {
  const res = await racePublicEndpoints(PIPED_INSTANCES, async (base) => {
    const songsUrl = `${base}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
    const albumsUrl = `${base}/search?q=${encodeURIComponent(query)}&filter=music_albums`;
    const [songsData, albumsData] = await Promise.allSettled([
      fetchJsonWithTimeout<{ items?: PipedSearchItem[] }>(songsUrl, 3400),
      fetchJsonWithTimeout<{ items?: PipedSearchItem[] }>(albumsUrl, 3400),
    ]);

    let songs =
      songsData.status === 'fulfilled' && Array.isArray(songsData.value.items)
        ? parsePipedSongItems(songsData.value.items, limit)
        : [];

    // Fallback to general Piped videos filter if music_songs returned nothing
    if (songs.length === 0) {
      const vidData = await fetchJsonWithTimeout<{ items?: PipedSearchItem[] }>(
        `${base}/search?q=${encodeURIComponent(`${query} audio`)}&filter=videos`,
        3200,
      );
      if (Array.isArray(vidData.items)) {
        songs = parsePipedSongItems(vidData.items, limit);
      }
    }

    if (songs.length === 0) {
      throw new Error('No Piped song items');
    }

    const playlists =
      albumsData.status === 'fulfilled' && Array.isArray(albumsData.value.items)
        ? parsePipedPlaylists(albumsData.value.items, 10)
        : [];

    return { songs, playlists };
  });

  if (!res) return null;
  return { ...res.data, instance: res.instance };
}

async function queryInvidiousSearch(
  query: string,
  limit: number,
): Promise<{ songs: YouTubeTrack[]; playlists: GlobalPlaylistItem[]; instance: string } | null> {
  const res = await racePublicEndpoints(INVIDIOUS_INSTANCES, async (base) => {
    const videoUrl = `${base}/api/v1/search?q=${encodeURIComponent(`${query} song`)}&type=video`;
    const playlistUrl = `${base}/api/v1/search?q=${encodeURIComponent(query)}&type=playlist`;

    const [vidData, plData] = await Promise.allSettled([
      fetchJsonWithTimeout<InvidiousSearchItem[]>(videoUrl, 3500),
      fetchJsonWithTimeout<InvidiousSearchItem[]>(playlistUrl, 3500),
    ]);

    const rawVideos =
      vidData.status === 'fulfilled' && Array.isArray(vidData.value) ? vidData.value : [];
    const songs: YouTubeTrack[] = [];
    const seen = new Set<string>();

    for (const item of rawVideos) {
      const vid = item.videoId || '';
      if (!YOUTUBE_VIDEO_ID_RE.test(vid) || seen.has(vid)) continue;
      const len = typeof item.lengthSeconds === 'number' ? item.lengthSeconds : 0;
      if (len > 0 && len < 40) continue;
      const rawTitle = (item.title || '').trim();
      if (!rawTitle) continue;
      seen.add(vid);
      const thumb = item.videoThumbnails?.[item.videoThumbnails.length - 1]?.url;
      songs.push(
        buildYouTubeTrack({
          videoId: vid,
          rawTitle,
          rawChannel: item.author || 'Music',
          durationMs: len > 0 ? len * 1000 : 0,
          thumbnailUrl: thumb,
        }),
      );
      if (songs.length >= limit) break;
    }

    if (songs.length === 0) {
      throw new Error('No Invidious song items');
    }

    const rawPls = plData.status === 'fulfilled' && Array.isArray(plData.value) ? plData.value : [];
    const playlists: GlobalPlaylistItem[] = [];
    const seenPl = new Set<string>();
    for (const p of rawPls) {
      const pid = p.playlistId || '';
      const title = (p.title || '').trim();
      if (!YOUTUBE_PLAYLIST_ID_RE.test(pid) || !title || seenPl.has(pid)) continue;
      seenPl.add(pid);
      playlists.push({
        id: pid,
        title,
        artist: (p.author || 'Playlist').replace(/\s*-\s*Topic$/i, '').trim(),
        artworkUrl: p.playlistThumbnail || '',
        trackCount: typeof p.videoCount === 'number' ? p.videoCount : 0,
        source: 'invidious',
      });
      if (playlists.length >= 10) break;
    }

    return { songs, playlists };
  });

  if (!res) return null;
  return { ...res.data, instance: res.instance };
}

export async function scrapeYouTubeVideosDirect(query: string, limit = 20): Promise<YouTubeTrack[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    cleanQuery,
  )}&sp=EgIQAQ%253D%253D`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  let html = '';
  try {
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }

  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) return [];

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return [];
  }

  const contents =
    (
      parsed as {
        contents?: {
          twoColumnSearchResultsRenderer?: {
            primaryContents?: {
              sectionListRenderer?: {
                contents?: Array<{
                  itemSectionRenderer?: {
                    contents?: Array<{
                      videoRenderer?: {
                        videoId?: string;
                        title?: { runs?: Array<{ text?: string }> };
                        ownerText?: { runs?: Array<{ text?: string }> };
                        longBylineText?: { runs?: Array<{ text?: string }> };
                        lengthText?: { simpleText?: string };
                        thumbnail?: { thumbnails?: Array<{ url?: string }> };
                      };
                    }>;
                  };
                }>;
              };
            };
          };
        };
      }
    )?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ||
    [];

  const results: YouTubeTrack[] = [];
  const seenIds = new Set<string>();

  for (const section of contents) {
    const items = section?.itemSectionRenderer?.contents || [];
    for (const item of items) {
      const vr = item?.videoRenderer;
      if (!vr?.videoId || !YOUTUBE_VIDEO_ID_RE.test(vr.videoId) || seenIds.has(vr.videoId)) {
        continue;
      }

      const rawTitle = (vr.title?.runs || []).map((r) => r.text || '').join('').trim();
      if (!rawTitle) continue;

      const rawChannel =
        vr.ownerText?.runs?.[0]?.text || vr.longBylineText?.runs?.[0]?.text || 'YouTube';
      const durationMs = vr.lengthText?.simpleText
        ? parseDurationTextToMs(vr.lengthText.simpleText)
        : 0;
      if (durationMs > 0 && durationMs < 40_000) {
        continue;
      }

      seenIds.add(vr.videoId);
      const thumbs = vr.thumbnail?.thumbnails || [];
      const bestThumb = thumbs[thumbs.length - 1]?.url;

      results.push(
        buildYouTubeTrack({
          videoId: vr.videoId,
          rawTitle,
          rawChannel,
          durationMs,
          thumbnailUrl: bestThumb,
        }),
      );
      if (results.length >= limit) break;
    }
    if (results.length >= limit) break;
  }

  return results;
}

async function scrapeYouTubePlaylistsDirect(
  query: string,
  limit = 8,
): Promise<GlobalPlaylistItem[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${cleanQuery} album playlist`,
  )}&sp=EgIQAw%253D%253D`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  let html = '';
  try {
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }

  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) return [];

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return [];
  }

  const contents =
    (
      parsed as {
        contents?: {
          twoColumnSearchResultsRenderer?: {
            primaryContents?: {
              sectionListRenderer?: {
                contents?: Array<{
                  itemSectionRenderer?: {
                    contents?: Array<{
                      playlistRenderer?: {
                        playlistId?: string;
                        title?: { simpleText?: string };
                        shortBylineText?: { runs?: Array<{ text?: string }> };
                        videoCount?: string;
                        thumbnails?: Array<{ thumbnails?: Array<{ url?: string }> }>;
                      };
                      lockupViewModel?: {
                        contentId?: string;
                        metadata?: {
                          lockupMetadataViewModel?: {
                            title?: { content?: string };
                          };
                        };
                      };
                    }>;
                  };
                }>;
              };
            };
          };
        };
      }
    )?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ||
    [];

  const results: GlobalPlaylistItem[] = [];
  const seen = new Set<string>();

  for (const section of contents) {
    const items = section?.itemSectionRenderer?.contents || [];
    for (const item of items) {
      const pr = item?.playlistRenderer;
      if (pr?.playlistId && YOUTUBE_PLAYLIST_ID_RE.test(pr.playlistId) && !seen.has(pr.playlistId)) {
        seen.add(pr.playlistId);
        const title = (pr.title?.simpleText || '').trim();
        if (!title) continue;
        const artist = (pr.shortBylineText?.runs?.[0]?.text || cleanQuery)
          .replace(/\s*-\s*Topic$/i, '')
          .trim();
        const thumbList = pr.thumbnails?.[0]?.thumbnails || [];
        const thumb = thumbList[thumbList.length - 1]?.url || '';
        const countNum = Number.parseInt(pr.videoCount || '0', 10) || 0;
        results.push({
          id: pr.playlistId,
          title,
          artist,
          artworkUrl: thumb,
          trackCount: countNum,
          source: 'youtube',
        });
      } else if (
        item?.lockupViewModel?.contentId &&
        YOUTUBE_PLAYLIST_ID_RE.test(item.lockupViewModel.contentId) &&
        !seen.has(item.lockupViewModel.contentId)
      ) {
        const pid = item.lockupViewModel.contentId;
        const title = item.lockupViewModel.metadata?.lockupMetadataViewModel?.title?.content?.trim();
        if (title) {
          seen.add(pid);
          results.push({
            id: pid,
            title,
            artist: cleanQuery,
            artworkUrl: '',
            trackCount: 0,
            source: 'youtube',
          });
        }
      }
      if (results.length >= limit) break;
    }
    if (results.length >= limit) break;
  }

  return results;
}

function buildSynthesizedAlbumCards(songs: YouTubeTrack[], query: string): GlobalPlaylistItem[] {
  // Ensure Albums/Playlists shelf always shows rich playable collections if upstream playlist endpoints returned empty
  const byAlbum = new Map<string, YouTubeTrack[]>();
  for (const s of songs) {
    const key = (s.album || s.artist || query).trim();
    const arr = byAlbum.get(key) || [];
    arr.push(s);
    byAlbum.set(key, arr);
  }
  const out: GlobalPlaylistItem[] = [];
  for (const [label, list] of byAlbum.entries()) {
    const first = list[0];
    if (!first) continue;
    const vid = first.id.replace(/^yt_/, '');
    out.push({
      id: `mix_${vid}`,
      title: `${label} Essentials`,
      artist: first.artist,
      artworkUrl: first.artworkUrl,
      trackCount: list.length,
      source: 'youtube',
    });
    if (out.length >= 6) break;
  }
  return out;
}

export async function fetchYouTubeVideoTrack(videoId: string): Promise<YouTubeTrack> {
  if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) {
    throw new Error('Invalid YouTube video ID.');
  }

  const cached = getCached(infoCache, videoId);
  if (cached) return cached;

  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`,
  )}&format=json`;

  const res = await fetch(oembedUrl, {
    headers: { 'User-Agent': 'SonoraMusicApp/2.0' },
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('This YouTube video cannot be embedded for background playback.');
    }
    if (res.status === 404) {
      throw new Error('YouTube video not found.');
    }
    throw new Error(`Unable to fetch YouTube video details (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
  };

  return buildYouTubeTrack({
    videoId,
    rawTitle: (data.title || 'YouTube Audio Stream').trim(),
    rawChannel: (data.author_name || 'YouTube').trim(),
    durationMs: 0,
    thumbnailUrl: data.thumbnail_url,
  });
}

export async function searchYouTubeTracks(query: string, limit = 20): Promise<YouTubeTrack[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return [];

  const cacheKey = `${cleanQuery.toLowerCase()}__${limit}`;
  const cached = getCached(searchCache, cacheKey);
  if (cached) return cached;

  const piped = await queryPipedSearch(cleanQuery, limit);
  if (piped && piped.songs.length > 0) {
    setCached(searchCache, cacheKey, piped.songs, 15 * 60 * 1000);
    return piped.songs;
  }

  const inv = await queryInvidiousSearch(cleanQuery, limit);
  if (inv && inv.songs.length > 0) {
    setCached(searchCache, cacheKey, inv.songs, 15 * 60 * 1000);
    return inv.songs;
  }

  const direct = await scrapeYouTubeVideosDirect(`${cleanQuery} song`, limit);
  setCached(searchCache, cacheKey, direct, 15 * 60 * 1000);
  return direct;
}

export async function searchGlobalMusic(query: string, limit = 24): Promise<GlobalSearchResult> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) {
    return {
      query: '',
      instanceUsed: 'none',
      topResult: null,
      songs: [],
      playlists: [],
    };
  }

  const cacheKey = `${cleanQuery.toLowerCase()}__${limit}`;
  const cached = getCached(globalSearchCache, cacheKey);
  if (cached) return cached;

  let songs: YouTubeTrack[] = [];
  let playlists: GlobalPlaylistItem[] = [];
  let instanceUsed = 'youtube';

  const piped = await queryPipedSearch(cleanQuery, limit);
  if (piped && piped.songs.length > 0) {
    songs = piped.songs;
    playlists = piped.playlists;
    instanceUsed = piped.instance;
  } else {
    const inv = await queryInvidiousSearch(cleanQuery, limit);
    if (inv && inv.songs.length > 0) {
      songs = inv.songs;
      playlists = inv.playlists;
      instanceUsed = inv.instance;
    } else {
      const [directSongs, directPlaylists] = await Promise.all([
        scrapeYouTubeVideosDirect(`${cleanQuery} official audio`, limit),
        scrapeYouTubePlaylistsDirect(cleanQuery, 8),
      ]);
      songs = directSongs;
      playlists = directPlaylists;
      instanceUsed = 'youtube.com';
    }
  }

  // Fill empty playlist artwork from top matching songs or fetch YouTube playlists if Piped returned none
  if (playlists.length === 0 && songs.length > 0) {
    const directPlaylists = await scrapeYouTubePlaylistsDirect(cleanQuery, 6);
    playlists = directPlaylists.length > 0 ? directPlaylists : buildSynthesizedAlbumCards(songs, cleanQuery);
  }
  playlists = playlists.map((pl, idx) => ({
    ...pl,
    artworkUrl: pl.artworkUrl || songs[idx % Math.max(1, songs.length)]?.artworkUrl || '',
  }));

  let topResult: GlobalSearchTopResult | null = null;
  if (songs.length > 0) {
    const qLower = cleanQuery.toLowerCase();
    const artistExact = songs.find((s) => s.artist.toLowerCase() === qLower);
    const firstSong = artistExact || songs[0];
    const isLikelyArtistSearch =
      songs.filter((s) => s.artist.toLowerCase().includes(qLower)).length >= 2 ||
      firstSong.artist.toLowerCase() === qLower;

    topResult = {
      kind: isLikelyArtistSearch ? 'artist' : 'song',
      track: firstSong,
      artistName: firstSong.artist,
      artworkUrl: firstSong.artworkUrl,
    };
  }

  const result: GlobalSearchResult = {
    query: cleanQuery,
    instanceUsed,
    topResult,
    songs,
    playlists,
  };

  setCached(globalSearchCache, cacheKey, result, 15 * 60 * 1000);
  return result;
}

export async function fetchArtistProfile(artistName: string): Promise<ArtistProfilePayload> {
  const cleanName = artistName.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('Missing artist name.');
  }

  const cacheKey = cleanName.toLowerCase();
  const cached = getCached(artistCache, cacheKey);
  if (cached) return cached;

  const [primarySearch, hitsSearch] = await Promise.all([
    searchGlobalMusic(cleanName, 20),
    searchYouTubeTracks(`${cleanName} top songs`, 15),
  ]);

  const seen = new Set<string>();
  const combined: YouTubeTrack[] = [];
  for (const t of [...primarySearch.songs, ...hitsSearch]) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    combined.push(t);
  }

  // Rank tracks that belong to or feature this artist first
  const nameLower = cleanName.toLowerCase();
  combined.sort((a, b) => {
    const aScore =
      (a.artist.toLowerCase().includes(nameLower) ? 2 : 0) +
      (a.title.toLowerCase().includes(nameLower) ? 1 : 0);
    const bScore =
      (b.artist.toLowerCase().includes(nameLower) ? 2 : 0) +
      (b.title.toLowerCase().includes(nameLower) ? 1 : 0);
    return bScore - aScore;
  });

  const topTracks = combined.slice(0, 20);
  const playlists =
    primarySearch.playlists.length > 0
      ? primarySearch.playlists
      : buildSynthesizedAlbumCards(topTracks, cleanName);

  const payload: ArtistProfilePayload = {
    name: cleanName,
    artworkUrl: topTracks[0]?.artworkUrl || '',
    instanceUsed: primarySearch.instanceUsed,
    topTracks,
    playlists,
  };

  setCached(artistCache, cacheKey, payload, 20 * 60 * 1000);
  return payload;
}

export async function fetchGlobalPlaylistTracks(
  playlistId: string,
  fallbackTitle?: string,
): Promise<YouTubeTrack[]> {
  const cleanId = playlistId.trim();
  if (!cleanId) return [];

  if (cleanId.startsWith('mix_')) {
    const seedVideoId = cleanId.slice(4);
    if (YOUTUBE_VIDEO_ID_RE.test(seedVideoId)) {
      const seedTrack = await fetchYouTubeVideoTrack(seedVideoId).catch(() => null);
      const radio = await fetchRadioRecommendations(
        seedVideoId,
        seedTrack?.title || fallbackTitle || '',
        seedTrack?.artist || '',
        [],
      );
      return seedTrack ? [seedTrack, ...radio.filter((t) => t.id !== seedTrack.id)] : radio;
    }
  }

  if (!YOUTUBE_PLAYLIST_ID_RE.test(cleanId)) {
    throw new Error('Invalid playlist ID.');
  }

  const cached = getCached(playlistCache, cleanId);
  if (cached) return cached;

  const pipedRes = await racePublicEndpoints(PIPED_INSTANCES, async (base) => {
    const data = await fetchJsonWithTimeout<{ relatedStreams?: PipedSearchItem[] }>(
      `${base}/playlists/${encodeURIComponent(cleanId)}`,
      4000,
    );
    const tracks = parsePipedSongItems(data.relatedStreams || [], 30);
    if (tracks.length === 0) throw new Error('Empty Piped playlist');
    return tracks;
  });

  if (pipedRes) {
    setCached(playlistCache, cleanId, pipedRes.data, 20 * 60 * 1000);
    return pipedRes.data;
  }

  const invRes = await racePublicEndpoints(INVIDIOUS_INSTANCES, async (base) => {
    const data = await fetchJsonWithTimeout<InvidiousPlaylistResponse>(
      `${base}/api/v1/playlists/${encodeURIComponent(cleanId)}`,
      4000,
    );
    const videos = Array.isArray(data.videos) ? data.videos : [];
    const tracks: YouTubeTrack[] = [];
    for (const v of videos) {
      if (!v.videoId || !YOUTUBE_VIDEO_ID_RE.test(v.videoId)) continue;
      tracks.push(
        buildYouTubeTrack({
          videoId: v.videoId,
          rawTitle: v.title || 'Track',
          rawChannel: v.author || data.author || 'Playlist',
          durationMs: typeof v.lengthSeconds === 'number' ? v.lengthSeconds * 1000 : 0,
          thumbnailUrl: v.videoThumbnails?.[v.videoThumbnails.length - 1]?.url,
          album: data.title || fallbackTitle,
        }),
      );
      if (tracks.length >= 30) break;
    }
    if (tracks.length === 0) throw new Error('Empty Invidious playlist');
    return tracks;
  });

  if (invRes) {
    setCached(playlistCache, cleanId, invRes.data, 20 * 60 * 1000);
    return invRes.data;
  }

  if (fallbackTitle) {
    const fallbackTracks = await searchYouTubeTracks(fallbackTitle, 15);
    setCached(playlistCache, cleanId, fallbackTracks, 10 * 60 * 1000);
    return fallbackTracks;
  }

  return [];
}

export async function fetchRadioRecommendations(
  videoId: string,
  title: string,
  artist: string,
  excludeIds: string[],
): Promise<YouTubeTrack[]> {
  const excluded = new Set(excludeIds);
  if (videoId && YOUTUBE_VIDEO_ID_RE.test(videoId)) {
    excluded.add(`yt_${videoId}`);

    const cacheKey = `${videoId}__${artist.toLowerCase()}`;
    const cached = getCached(radioCache, cacheKey);
    if (cached) {
      return cached.filter((t) => !excluded.has(t.id)).slice(0, 12);
    }

    // 1. Try Piped /streams/{videoId} relatedStreams
    const pipedRadio = await racePublicEndpoints(PIPED_INSTANCES, async (base) => {
      const data = await fetchJsonWithTimeout<PipedStreamsResponse>(
        `${base}/streams/${encodeURIComponent(videoId)}`,
        3800,
      );
      const tracks = parsePipedSongItems(data.relatedStreams || [], 18);
      if (tracks.length === 0) throw new Error('No Piped related streams');
      return tracks;
    });

    if (pipedRadio) {
      setCached(radioCache, cacheKey, pipedRadio.data, 20 * 60 * 1000);
      const filtered = pipedRadio.data.filter((t) => !excluded.has(t.id));
      if (filtered.length > 0) return filtered.slice(0, 12);
    }

    // 2. Try Invidious /api/v1/videos/{videoId} recommendedVideos
    const invRadio = await racePublicEndpoints(INVIDIOUS_INSTANCES, async (base) => {
      const data = await fetchJsonWithTimeout<InvidiousVideoResponse>(
        `${base}/api/v1/videos/${encodeURIComponent(videoId)}`,
        3800,
      );
      const recs = Array.isArray(data.recommendedVideos) ? data.recommendedVideos : [];
      const tracks: YouTubeTrack[] = [];
      for (const r of recs) {
        if (!r.videoId || !YOUTUBE_VIDEO_ID_RE.test(r.videoId)) continue;
        const len = typeof r.lengthSeconds === 'number' ? r.lengthSeconds : 0;
        if (len > 0 && len < 40) continue;
        tracks.push(
          buildYouTubeTrack({
            videoId: r.videoId,
            rawTitle: r.title || 'Recommended Track',
            rawChannel: r.author || artist || 'Music',
            durationMs: len > 0 ? len * 1000 : 0,
            thumbnailUrl: r.videoThumbnails?.[r.videoThumbnails.length - 1]?.url,
          }),
        );
        if (tracks.length >= 18) break;
      }
      if (tracks.length === 0) throw new Error('No Invidious recommended videos');
      return tracks;
    });

    if (invRadio) {
      setCached(radioCache, cacheKey, invRadio.data, 20 * 60 * 1000);
      const filtered = invRadio.data.filter((t) => !excluded.has(t.id));
      if (filtered.length > 0) return filtered.slice(0, 12);
    }
  }

  // 3. Guaranteed search-based radio fallback (works for both YouTube & non-YouTube tracks)
  const seedQuery = artist
    ? `${artist} similar songs mix`
    : title
      ? `${title} mix`
      : 'trending music hits';
  const searchTracks = await searchYouTubeTracks(seedQuery, 18);
  return searchTracks.filter((t) => !excluded.has(t.id)).slice(0, 12);
}

function isShortOrClipTitle(title: string): boolean {
  return /#shorts\b|\byoutube shorts\b|\bstatus video\b|\bwhatsapp status\b/i.test(title);
}

export async function scrapeYouTubePlaylistVideos(
  playlistId: string,
  limit = 100,
): Promise<YouTubeTrack[]> {
  const cleanId = playlistId.trim();
  if (!YOUTUBE_PLAYLIST_ID_RE.test(cleanId)) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  let html = '';
  try {
    const res = await fetch(`https://www.youtube.com/playlist?list=${encodeURIComponent(cleanId)}`, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }

  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) return [];

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return [];
  }

  const metadataTitle =
    (
      parsed as {
        metadata?: { playlistMetadataRenderer?: { title?: string } };
      }
    )?.metadata?.playlistMetadataRenderer?.title || 'Playlist';

  const tabs =
    (
      parsed as {
        contents?: {
          twoColumnBrowseResultsRenderer?: {
            tabs?: Array<{
              tabRenderer?: {
                content?: {
                  sectionListRenderer?: {
                    contents?: Array<{
                      itemSectionRenderer?: {
                        contents?: Array<{
                          playlistVideoListRenderer?: {
                            contents?: Array<{
                              playlistVideoRenderer?: {
                                videoId?: string;
                                title?: { runs?: Array<{ text?: string }>; simpleText?: string };
                                shortBylineText?: { runs?: Array<{ text?: string }> };
                                lengthSeconds?: string;
                                lengthText?: { simpleText?: string };
                                thumbnail?: { thumbnails?: Array<{ url?: string }> };
                              };
                            }>;
                          };
                        }>;
                      };
                    }>;
                  };
                };
              };
            }>;
          };
        };
      }
    )?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];

  const tracks: YouTubeTrack[] = [];
  const seen = new Set<string>();

  for (const tab of tabs) {
    const sections = tab?.tabRenderer?.content?.sectionListRenderer?.contents || [];
    for (const sec of sections) {
      const items = sec?.itemSectionRenderer?.contents || [];
      for (const item of items) {
        const rows = item?.playlistVideoListRenderer?.contents || [];
        for (const row of rows) {
          const pvr = row?.playlistVideoRenderer;
          if (!pvr?.videoId || !YOUTUBE_VIDEO_ID_RE.test(pvr.videoId) || seen.has(pvr.videoId)) {
            continue;
          }
          const rawTitle = (
            pvr.title?.simpleText ||
            (pvr.title?.runs || []).map((r) => r.text || '').join('')
          ).trim();
          if (!rawTitle || isShortOrClipTitle(rawTitle)) continue;

          const lenSec = pvr.lengthSeconds ? Number.parseInt(pvr.lengthSeconds, 10) : 0;
          const durationMs =
            lenSec > 0
              ? lenSec * 1000
              : pvr.lengthText?.simpleText
                ? parseDurationTextToMs(pvr.lengthText.simpleText)
                : 0;
          if (durationMs > 0 && durationMs < 45_000) continue;

          seen.add(pvr.videoId);
          const rawChannel = pvr.shortBylineText?.runs?.[0]?.text || 'Music';
          const thumbs = pvr.thumbnail?.thumbnails || [];
          tracks.push(
            buildYouTubeTrack({
              videoId: pvr.videoId,
              rawTitle,
              rawChannel,
              durationMs,
              thumbnailUrl: thumbs[thumbs.length - 1]?.url,
              album: metadataTitle,
            }),
          );
          if (tracks.length >= limit) break;
        }
        if (tracks.length >= limit) break;
      }
      if (tracks.length >= limit) break;
    }
    if (tracks.length >= limit) break;
  }

  return tracks;
}

export async function harvestYouTubeCatalogBatch(
  query: string,
  opts?: { page?: number; includePlaylists?: boolean; limit?: number },
): Promise<{ tracks: YouTubeTrack[]; instanceUsed: string }> {
  const cleanQuery = query.trim().slice(0, 120);
  if (!cleanQuery) return { tracks: [], instanceUsed: 'none' };

  const page = Math.max(1, Math.min(10, opts?.page ?? 1));
  const includePlaylists = opts?.includePlaylists ?? page === 1;
  const maxLimit = Math.min(180, Math.max(20, opts?.limit ?? 120));

  const seenVid = new Set<string>();
  const collected: YouTubeTrack[] = [];
  let instanceUsed = 'youtube.com';

  const pushTracks = (list: YouTubeTrack[]) => {
    for (const t of list) {
      if (collected.length >= maxLimit) break;
      const vid = t.id.replace(/^yt_/, '');
      if (!YOUTUBE_VIDEO_ID_RE.test(vid) || seenVid.has(vid)) continue;
      if (t.durationMs > 0 && t.durationMs < 45_000) continue;
      if (isShortOrClipTitle(t.title)) continue;
      seenVid.add(vid);
      collected.push(t);
    }
  };

  const tasks: Array<Promise<void>> = [];

  // 1. Invidious paged search (supports page=1..N cleanly)
  tasks.push(
    racePublicEndpoints(INVIDIOUS_INSTANCES, async (base) => {
      const url = `${base}/api/v1/search?q=${encodeURIComponent(cleanQuery)}&type=video&page=${page}`;
      const raw = await fetchJsonWithTimeout<InvidiousSearchItem[]>(url, 4000);
      if (!Array.isArray(raw) || raw.length === 0) throw new Error('Empty Invidious page');
      const mapped: YouTubeTrack[] = [];
      for (const item of raw) {
        const vid = item.videoId || '';
        if (!YOUTUBE_VIDEO_ID_RE.test(vid)) continue;
        const len = typeof item.lengthSeconds === 'number' ? item.lengthSeconds : 0;
        if (len > 0 && len < 45) continue;
        const rawTitle = (item.title || '').trim();
        if (!rawTitle || isShortOrClipTitle(rawTitle)) continue;
        mapped.push(
          buildYouTubeTrack({
            videoId: vid,
            rawTitle,
            rawChannel: item.author || 'Music',
            durationMs: len > 0 ? len * 1000 : 0,
            thumbnailUrl: item.videoThumbnails?.[item.videoThumbnails.length - 1]?.url,
          }),
        );
      }
      if (mapped.length === 0) throw new Error('No tracks parsed');
      return mapped;
    }).then((res) => {
      if (res) {
        instanceUsed = res.instance;
        pushTracks(res.data);
      }
    }),
  );

  // 2. Direct YouTube search (high reliability)
  if (page === 1) {
    tasks.push(
      scrapeYouTubeVideosDirect(cleanQuery, 35).then((list) => {
        pushTracks(list);
      }),
    );
  } else {
    const modifiers = ['full song', 'official audio', 'jukebox', 'hits', 'unplugged', 'classic'];
    const mod = modifiers[(page - 2) % modifiers.length];
    tasks.push(
      scrapeYouTubeVideosDirect(`${cleanQuery} ${mod}`, 35).then((list) => {
        pushTracks(list);
      }),
    );
  }

  // 3. Piped music_songs search on page 1
  if (page === 1) {
    tasks.push(
      queryPipedSearch(cleanQuery, 28).then((res) => {
        if (res) {
          instanceUsed = res.instance;
          pushTracks(res.songs);
        }
      }),
    );
  }

  // 4. Playlist expansion (yields 40-100+ full-length tracks from matching playlists)
  if (includePlaylists) {
    tasks.push(
      (async () => {
        const pls = await scrapeYouTubePlaylistsDirect(cleanQuery, 2);
        if (pls.length === 0) return;
        const expanded = await Promise.allSettled(
          pls.slice(0, 2).map((pl) => scrapeYouTubePlaylistVideos(pl.id, 80)),
        );
        for (const r of expanded) {
          if (r.status === 'fulfilled') {
            pushTracks(r.value);
          }
        }
      })(),
    );
  }

  await Promise.allSettled(tasks);
  return { tracks: collected, instanceUsed };
}

