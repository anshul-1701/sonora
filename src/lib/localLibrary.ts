import { Track } from '../types/music';

export const LOCAL_PLAYLISTS_KEY = 'sonora_local_playlists_v1';
export const LOCAL_LIKED_STORAGE_KEY = 'sonora_liked_tracks_v1';
export const LOCAL_YOUTUBE_STORAGE_KEY = 'sonora_youtube_tracks_v1';

export interface LocalCustomPlaylist {
  id: string;
  title: string;
  description: string;
  coverUrl: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface SonoraBackupPayload {
  app: 'Sonora';
  version: 1;
  exportedAt: string;
  playlists: LocalCustomPlaylist[];
  likedTracks: Track[];
  youtubeTracks: Track[];
  favoriteGenres?: string[];
  favoriteMoods?: string[];
}

export const DEFAULT_COVER_URL = '';

function isSafeUrl(url: string, allowDataImage = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/api/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('local://') ||
    trimmed.startsWith('youtube://')
  ) {
    return true;
  }
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeTrack(raw: unknown): Track | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 160) : '';
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 200) : '';
  const artist = typeof obj.artist === 'string' ? obj.artist.trim().slice(0, 160) : 'Unknown Artist';
  const previewUrl = typeof obj.previewUrl === 'string' ? obj.previewUrl.trim() : '';

  if (!id || !title || !isSafeUrl(previewUrl, false)) {
    return null;
  }

  const rawArtwork = typeof obj.artworkUrl === 'string' ? obj.artworkUrl.trim() : '';
  const artworkUrl = isSafeUrl(rawArtwork, true) ? rawArtwork : DEFAULT_COVER_URL;

  const releaseYear =
    typeof obj.releaseYear === 'number' && Number.isFinite(obj.releaseYear)
      ? obj.releaseYear
      : new Date().getFullYear();

  return {
    id,
    title,
    artist,
    artistId: typeof obj.artistId === 'string' ? obj.artistId.slice(0, 120) : undefined,
    album: typeof obj.album === 'string' ? obj.album.trim().slice(0, 200) : 'Single',
    genre: typeof obj.genre === 'string' ? obj.genre.trim().slice(0, 80) : 'Music',
    moods: Array.isArray(obj.moods)
      ? obj.moods.filter((m): m is string => typeof m === 'string').slice(0, 5)
      : [],
    artworkUrl,
    previewUrl,
    durationMs:
      typeof obj.durationMs === 'number' && Number.isFinite(obj.durationMs) && obj.durationMs >= 0
        ? obj.durationMs
        : 0,
    releaseDate:
      typeof obj.releaseDate === 'string' && obj.releaseDate.trim()
        ? obj.releaseDate.trim().slice(0, 20)
        : `${releaseYear}-01-01`,
    releaseYear,
    releaseEra: typeof obj.releaseEra === 'string' ? obj.releaseEra.slice(0, 20) : String(releaseYear),
    source: typeof obj.source === 'string' ? obj.source.slice(0, 40) : undefined,
  };
}

export function loadLocalPlaylists(): LocalCustomPlaylist[] {
  try {
    const raw = localStorage.getItem(LOCAL_PLAYLISTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): LocalCustomPlaylist | null => {
        if (!item || typeof item !== 'object') return null;
        const p = item as Record<string, unknown>;
        const id = typeof p.id === 'string' ? p.id.trim() : '';
        const title = typeof p.title === 'string' ? p.title.trim() : '';
        if (!id || !title) return null;
        const cover = typeof p.coverUrl === 'string' && isSafeUrl(p.coverUrl, true)
          ? p.coverUrl
          : DEFAULT_COVER_URL;
        const tracks = Array.isArray(p.tracks)
          ? p.tracks.map(sanitizeTrack).filter((t): t is Track => Boolean(t))
          : [];
        return {
          id,
          title: title.slice(0, 90),
          description: typeof p.description === 'string' ? p.description.slice(0, 350) : '',
          coverUrl: cover,
          tracks,
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
          updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
        };
      })
      .filter((p): p is LocalCustomPlaylist => Boolean(p));
  } catch {
    return [];
  }
}

export function saveLocalPlaylists(playlists: LocalCustomPlaylist[]): void {
  localStorage.setItem(LOCAL_PLAYLISTS_KEY, JSON.stringify(playlists));
}

export function createLocalPlaylistRecord(input: {
  title: string;
  description?: string;
  coverUrl?: string;
  initialTracks?: Track[];
}): LocalCustomPlaylist {
  const now = Date.now();
  const rand = Math.random().toString(36).slice(2, 8);
  return {
    id: `local_pl_${now}_${rand}`,
    title: input.title.trim().slice(0, 90) || 'Untitled Playlist',
    description: (input.description || '').trim().slice(0, 350),
    coverUrl: input.coverUrl && isSafeUrl(input.coverUrl, true) ? input.coverUrl : DEFAULT_COVER_URL,
    tracks: input.initialTracks || [],
    createdAt: now,
    updatedAt: now,
  };
}

export function reorderTrackList(tracks: Track[], fromIndex: number, toIndex: number): Track[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= tracks.length ||
    toIndex >= tracks.length ||
    fromIndex === toIndex
  ) {
    return tracks;
  }
  const next = [...tracks];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function buildBackupPayload(params: {
  playlists: LocalCustomPlaylist[];
  likedTracks: Track[];
  youtubeTracks: Track[];
  favoriteGenres?: string[];
  favoriteMoods?: string[];
}): SonoraBackupPayload {
  return {
    app: 'Sonora',
    version: 1,
    exportedAt: new Date().toISOString(),
    playlists: params.playlists,
    likedTracks: params.likedTracks,
    youtubeTracks: params.youtubeTracks,
    favoriteGenres: params.favoriteGenres,
    favoriteMoods: params.favoriteMoods,
  };
}

export function downloadLibraryBackup(payload: SonoraBackupPayload): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `sonora-library-backup-${dateStamp}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

export function parseLibraryBackup(jsonText: string): SonoraBackupPayload {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup format.');
  }

  const obj = raw as Record<string, unknown>;
  const rawPlaylists = Array.isArray(obj.playlists) ? obj.playlists : [];
  const rawLiked = Array.isArray(obj.likedTracks) ? obj.likedTracks : [];
  const rawYoutube = Array.isArray(obj.youtubeTracks) ? obj.youtubeTracks : [];

  if (!Array.isArray(obj.playlists) && !Array.isArray(obj.likedTracks) && !Array.isArray(obj.youtubeTracks)) {
    throw new Error('This JSON file does not contain Sonora playlists, liked songs, or saved URLs.');
  }

  const playlists: LocalCustomPlaylist[] = rawPlaylists
    .map((item, idx): LocalCustomPlaylist | null => {
      if (!item || typeof item !== 'object') return null;
      const p = item as Record<string, unknown>;
      const title = typeof p.title === 'string' ? p.title.trim() : '';
      if (!title) return null;
      const id =
        typeof p.id === 'string' && p.id.trim()
          ? p.id.trim().slice(0, 120)
          : `local_pl_imp_${Date.now()}_${idx}`;
      const coverUrl =
        typeof p.coverUrl === 'string' && isSafeUrl(p.coverUrl, true)
          ? p.coverUrl
          : DEFAULT_COVER_URL;
      const tracks = Array.isArray(p.tracks)
        ? p.tracks.map(sanitizeTrack).filter((t): t is Track => Boolean(t))
        : [];
      return {
        id,
        title: title.slice(0, 90),
        description: typeof p.description === 'string' ? p.description.slice(0, 350) : '',
        coverUrl,
        tracks,
        createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
        updatedAt: Date.now(),
      };
    })
    .filter((p): p is LocalCustomPlaylist => Boolean(p));

  const likedTracks = rawLiked.map(sanitizeTrack).filter((t): t is Track => Boolean(t));
  const youtubeTracks = rawYoutube.map(sanitizeTrack).filter((t): t is Track => Boolean(t));

  const favoriteGenres = Array.isArray(obj.favoriteGenres)
    ? obj.favoriteGenres.filter((g): g is string => typeof g === 'string').slice(0, 10)
    : undefined;
  const favoriteMoods = Array.isArray(obj.favoriteMoods)
    ? obj.favoriteMoods.filter((m): m is string => typeof m === 'string').slice(0, 10)
    : undefined;

  return {
    app: 'Sonora',
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    playlists,
    likedTracks,
    youtubeTracks,
    favoriteGenres,
    favoriteMoods,
  };
}
