export interface Track {
  id: string;
  title: string;
  artist: string;
  artistId?: string;
  album: string;
  genre: string;
  moods?: string[];
  artworkUrl: string;
  previewUrl: string;
  durationMs: number;
  releaseDate: string;
  releaseYear: number;
  releaseEra?: string;
  ingestedAt?: string;
  isNewRelease?: boolean;
  source?: string;
  country?: string;
  language?: string;
  isTrending?: boolean;
}

export interface SyncedLyricLine {
  timeSec: number;
  text: string;
}

export interface LyricsData {
  synced: SyncedLyricLine[];
  plain: string[];
  source: 'lrclib' | 'unavailable';
  instrumental: boolean;
  matchedTitle?: string;
  matchedArtist?: string;
}

export interface EqBand {
  id: string;
  label: string;
  frequency: number;
  type: BiquadFilterType;
  gain: number; // -12 to +12 dB
}

export interface EqPreset {
  id: string;
  name: string;
  gains: [number, number, number, number, number];
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  ownerName: string;
  coverUrl: string;
  isPublic: boolean;
  isCollaborative: boolean;
  inviteCode: string;
  trackCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlaylistTrackEntry {
  entryId: string;
  trackId: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  artworkUrl: string;
  previewUrl: string;
  durationMs: number;
  releaseDate: string;
  addedByUid: string;
  addedByName: string;
  addedAt?: unknown;
}

export interface PlaylistCollaborator {
  uid: string;
  displayName: string;
  role: 'editor';
  inviteCode: string;
  joinedAt?: unknown;
}

export interface OfflineTrackRecord {
  id: string;
  track: Track;
  audioBlob: Blob;
  lyrics: LyricsData | null;
  savedAt: number;
  sizeBytes: number;
}

export interface DailyCustomPlaylist {
  id: string;
  title: string;
  subtitle: string;
  coverUrl: string;
  focusGenre: string;
  focusMood: string;
  tracks: Track[];
}

export interface SuggestedTrackItem {
  track: Track;
  reason: string;
  affinityScore: number;
}

export interface RecommendationBundle {
  date: string;
  profileSummary: {
    topGenres: string[];
    topMoods: string[];
    topArtists: string[];
    historyAnalyzedCount: number;
  };
  dailyPlaylists: DailyCustomPlaylist[];
  suggestedTracks: SuggestedTrackItem[];
}

export interface PipelineStatus {
  totalTracks: number;
  lastDailyRunDate: string | null;
  nextScheduledRunAt: string;
  isRunning: boolean;
  genreCounts: Record<string, number>;
  moodCounts: Record<string, number>;
  languageCounts?: Record<string, number>;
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
  track?: Track;
  artistName?: string;
  artworkUrl?: string;
  playlist?: GlobalPlaylistItem;
}

export interface GlobalSearchResult {
  query: string;
  instanceUsed: string;
  topResult: GlobalSearchTopResult | null;
  songs: Track[];
  playlists: GlobalPlaylistItem[];
}

export interface ArtistProfileData {
  name: string;
  artworkUrl: string;
  instanceUsed: string;
  topTracks: Track[];
  playlists: GlobalPlaylistItem[];
}
