import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Check,
  Disc3,
  Download,
  FileAudio,
  HardDrive,
  Heart,
  Home,
  Keyboard,
  Library,
  ListMusic,
  ListPlus,
  Loader2,
  LogIn,
  LogOut,
  Maximize2,
  Mic2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import heroStudioConsoleImg from './assets/images/hero_studio_console_1797004099608.jpg';
import { AnimatedHeartIcon } from './components/AnimatedHeartIcon';
import { ArtistProfileView } from './components/ArtistProfileView';
import { CatalogBuilderModal } from './components/CatalogBuilderModal';
import {
  CatalogCategoryFilterChips,
  CatalogHeaderPill,
  CatalogSidebarCount,
  CatalogStatsHeroNote,
  ExploreCollectionsGrid,
} from './components/CatalogStatsWidgets';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { CoverArt } from './components/CoverArt';
import { EqualizerPanel } from './components/EqualizerPanel';
import { ImmersivePlayerOverlay } from './components/ImmersivePlayerOverlay';
import { InfiniteScrollFooter, usePaginatedSlice } from './components/InfiniteScrollFooter';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { LocalFilesView } from './components/LocalFilesView';
import { LocalPlaylistDetailView } from './components/LocalPlaylistDetailView';
import { LyricsPanel } from './components/LyricsPanel';
import { MiniSoundwave } from './components/MiniSoundwave';
import { NowPlayingPanel } from './components/NowPlayingPanel';
import { PlaylistDetailView } from './components/PlaylistDetailView';
import { ProgressBar } from './components/ProgressBar';
import { QueuePanel } from './components/QueuePanel';
import { SettingsModal } from './components/SettingsModal';
import { SonoraLogo } from './components/SonoraLogo';
import { YouTubeView } from './components/YouTubeView';
import {
  catalogHarvester,
} from './lib/catalogHarvester';
import {
  CatalogLanguageCategory,
  hydrateCatalogFromServerSeed,
  queryCatalogIndexedDb,
  upsertTracksToIndexedDb,
} from './lib/catalogIndexedDb';
import {
  AddToPlaylistModal,
  CreatePlaylistModal,
  JoinInviteModal,
} from './components/PlaylistModal';
import { formatDuration, TrackRow } from './components/TrackRow';
import { audioEqualizer, EQ_PRESETS } from './lib/audioEngine';
import { auth, googleProvider } from './lib/firebase';
import { playbackClock } from './lib/playbackClock';
import {
  buildBackupPayload,
  createLocalPlaylistRecord,
  downloadLibraryBackup,
  loadLocalPlaylists,
  LocalCustomPlaylist,
  reorderTrackList,
  saveLocalPlaylists,
  SonoraBackupPayload,
} from './lib/localLibrary';
import {
  clearLocalAudioRecords,
  deleteLocalAudioRecord,
  getLocalAudioRecord,
  ingestLocalAudioFiles,
  listLocalAudioRecords,
  LocalAudioRecord,
} from './lib/localAudioFiles';
import {
  getYouTubeVideoIdFromTrack,
  isYouTubeTrack,
  youtubeAudioPlayer,
} from './lib/youtubePlayer';
import {
  getOfflineTrack,
  listOfflineTracks,
  removeOfflineTrack,
  saveTrackOffline,
} from './lib/offlineVault';
import {
  addTrackToPlaylist,
  createPlaylist,
  deletePlaylist,
  joinCollaborativePlaylist,
  loadListeningHistory,
  recordListeningHistory,
  removeTrackFromPlaylist,
  subscribeJoinedPlaylists,
  subscribeMyPlaylists,
  subscribePlaylistCollaborators,
  subscribePlaylistDetail,
  subscribePlaylistTracks,
  subscribePublicPlaylists,
  syncUserProfile,
  updatePlaylistDetails,
} from './lib/playlistsService';
import {
  ArtistProfileData,
  DailyCustomPlaylist,
  GlobalPlaylistItem,
  GlobalSearchResult,
  LyricsData,
  OfflineTrackRecord,
  PipelineStatus,
  Playlist,
  PlaylistCollaborator,
  PlaylistTrackEntry,
  RecommendationBundle,
  Track,
} from './types/music';

type MainView =
  | 'discover'
  | 'browse'
  | 'artist'
  | 'library'
  | 'liked'
  | 'offline'
  | 'local'
  | 'youtube'
  | 'playlist'
  | 'local-playlist';
type RightPanelMode = 'now-playing' | 'queue' | 'lyrics' | 'equalizer';

const PUNJABI_ARTIST_PILLS = [
  'Karan Aujla',
  'Cheema Y',
  'Navaan Sandhu',
  'Diljit Dosanjh',
  'Shubh',
  'AP Dhillon',
  'Sidhu Moose Wala',
  'Amrinder Gill',
  'Jazzy B',
  'Arjan Dhillon',
  'Prem Dhillon',
  'Jordan Sandhu',
  'Satbir Aujla',
] as const;
const HINDI_ARTIST_PILLS = [
  'Kishore Kumar',
  'Lata Mangeshkar',
  'Mohd Rafi',
  'Mukesh',
  'Asha Bhosle',
  'RD Burman',
  'Arijit Singh',
  'Pritam',
  'Vishal Mishra',
  'Shreya Ghoshal',
] as const;
const GENRES = ['All', 'Pop', 'Hip-Hop', 'Electronic', 'R&B', 'Indie', 'Rock', 'Jazz', 'Classical', 'Acoustic'];
const MOODS = ['All', 'Late Night', 'Focus', 'Energetic', 'Chill', 'Workout', 'Acoustic'];
const ERAS = ['All', '2026', '2025', '2020s', '2010s', '2000s', 'Classics'];

const LOCAL_HISTORY_KEY = 'sonora_local_history_v1';
const LOCAL_GENRES_KEY = 'sonora_fav_genres_v1';
const LOCAL_MOODS_KEY = 'sonora_fav_moods_v1';
const LOCAL_EQ_KEY = 'sonora_eq_state_v1';
const LOCAL_LIKED_KEY = 'sonora_liked_tracks_v1';
const LOCAL_YOUTUBE_KEY = 'sonora_youtube_tracks_v1';
const LOCAL_LEFT_COLLAPSED_KEY = 'sonora_left_collapsed_v1';
const LOCAL_RIGHT_OPEN_KEY = 'sonora_right_panel_open_v1';
const LOCAL_VISUALIZER_KEY = 'sonora_visualizer_enabled_v1';
const LOCAL_AUTOPLAY_RADIO_KEY = 'sonora_autoplay_radio_v1';

interface LocalHistoryEntry {
  track: Track;
  playedAtMs: number;
}

interface ArtistSpotlight {
  name: string;
  artworkUrl: string;
  genre: string;
  trackCount: number;
  topTrack: Track;
}

interface AlbumSpotlight {
  album: string;
  artist: string;
  artworkUrl: string;
  releaseYear: number;
  tracks: Track[];
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function App() {
  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Navigation & Collapsible 3-Column Shell State
  const [view, setView] = useState<MainView>('discover');
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(() =>
    readLocalJson<boolean>(LOCAL_LEFT_COLLAPSED_KEY, false),
  );
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() =>
    readLocalJson<boolean>(LOCAL_RIGHT_OPEN_KEY, true),
  );
  const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>('now-playing');
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [immersiveOpen, setImmersiveOpen] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [expandedViewport, setExpandedViewport] = useState(false);
  const isAppFullscreen = nativeFullscreen || expandedViewport;
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [heroBannerFailed, setHeroBannerFailed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Catalog & Recommendations
  const [latestTracks, setLatestTracks] = useState<Track[]>([]);
  const [latestTotal, setLatestTotal] = useState(0);
  const [loadingMoreLatest, setLoadingMoreLatest] = useState(false);
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus | null>(null);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [loadingLatest, setLoadingLatest] = useState(true);

  const [recommendations, setRecommendations] = useState<RecommendationBundle | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [editingTaste, setEditingTaste] = useState(false);

  // User Taste, Liked Songs & History
  const [localHistory, setLocalHistory] = useState<LocalHistoryEntry[]>(() =>
    readLocalJson<LocalHistoryEntry[]>(LOCAL_HISTORY_KEY, []),
  );
  const [likedTracks, setLikedTracks] = useState<Track[]>(() =>
    readLocalJson<Track[]>(LOCAL_LIKED_KEY, []),
  );
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(() =>
    readLocalJson<string[]>(LOCAL_GENRES_KEY, ['Indie', 'Electronic']),
  );
  const [favoriteMoods, setFavoriteMoods] = useState<string[]>(() =>
    readLocalJson<string[]>(LOCAL_MOODS_KEY, ['Late Night', 'Focus']),
  );

  // Browse / Global Music Search / Artist Profile State
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearchInput, setDebouncedSearchInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | CatalogLanguageCategory>('All');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedMood, setSelectedMood] = useState('All');
  const [selectedEra, setSelectedEra] = useState('All');
  const [selectedArtist, setSelectedArtist] = useState('');
  const [browseTracks, setBrowseTracks] = useState<Track[]>([]);
  const [browseTotal, setBrowseTotal] = useState(0);
  const [browseHasMore, setBrowseHasMore] = useState(false);
  const [idbQueryElapsedMs, setIdbQueryElapsedMs] = useState<number | null>(null);
  const [loadingBrowse, setLoadingBrowse] = useState(false);
  const [loadingMoreBrowse, setLoadingMoreBrowse] = useState(false);
  const [globalSearchResult, setGlobalSearchResult] = useState<GlobalSearchResult | null>(null);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
  const [globalSearchError, setGlobalSearchError] = useState<string | null>(null);
  const [loadingGlobalPlaylistId, setLoadingGlobalPlaylistId] = useState<string | null>(null);
  const [activeArtistName, setActiveArtistName] = useState('');
  const [artistProfile, setArtistProfile] = useState<ArtistProfileData | null>(null);
  const [loadingArtist, setLoadingArtist] = useState(false);
  const [artistError, setArtistError] = useState<string | null>(null);
  const previousViewRef = useRef<MainView>('browse');

  // Playlists & Collaboration (Local localStorage + Cloud Firestore)
  const [localPlaylists, setLocalPlaylists] = useState<LocalCustomPlaylist[]>(() =>
    loadLocalPlaylists(),
  );
  const [activeLocalPlaylistId, setActiveLocalPlaylistId] = useState<string | null>(null);
  const [myPlaylists, setMyPlaylists] = useState<Playlist[]>([]);
  const [joinedPlaylists, setJoinedPlaylists] = useState<Playlist[]>([]);
  const [publicPlaylists, setPublicPlaylists] = useState<Playlist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [activePlaylist, setActivePlaylist] = useState<Playlist | null>(null);
  const [activePlaylistTracks, setActivePlaylistTracks] = useState<PlaylistTrackEntry[]>([]);
  const [activeCollaborators, setActiveCollaborators] = useState<PlaylistCollaborator[]>([]);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [pendingTrackForNewPlaylist, setPendingTrackForNewPlaylist] = useState<Track | null>(null);
  const [addTargetTrack, setAddTargetTrack] = useState<Track | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [catalogBuilderOpen, setCatalogBuilderOpen] = useState(false);
  const [joinInviteModal, setJoinInviteModal] = useState<{
    open: boolean;
    playlistId?: string;
    code?: string;
  }>({ open: false });

  // Offline Vault, Local Device Audio & Global Stream History
  const [offlineRecords, setOfflineRecords] = useState<OfflineTrackRecord[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const [offlineModeOnly, setOfflineModeOnly] = useState(false);
  const [localAudioRecords, setLocalAudioRecords] = useState<LocalAudioRecord[]>([]);
  const [importingLocalFiles, setImportingLocalFiles] = useState(false);
  const [localImportProgress, setLocalImportProgress] = useState<{ done: number; total: number } | null>(
    null,
  );
  const [youtubeSavedTracks, setYoutubeSavedTracks] = useState<Track[]>(() =>
    readLocalJson<Track[]>(LOCAL_YOUTUBE_KEY, []),
  );
  const [youtubeSearchResults, setYoutubeSearchResults] = useState<Track[]>([]);
  const [searchingYouTube, setSearchingYouTube] = useState(false);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);

  // Audio Player State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [autoplayRadio, setAutoplayRadio] = useState<boolean>(() =>
    readLocalJson<boolean>(LOCAL_AUTOPLAY_RADIO_KEY, true),
  );
  const [loadingRadio, setLoadingRadio] = useState(false);
  const radioFetchingRef = useRef(false);
  const consecutiveErrorsRef = useRef(0);

  // Lyrics & Visualizer State
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [showVisualizer, setShowVisualizer] = useState<boolean>(() =>
    readLocalJson<boolean>(LOCAL_VISUALIZER_KEY, true),
  );

  const toggleVisualizer = useCallback(() => {
    setShowVisualizer((prev) => {
      const next = !prev;
      localStorage.setItem(LOCAL_VISUALIZER_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // Equalizer State
  const initialEq = readLocalJson<{
    enabled: boolean;
    gains: [number, number, number, number, number];
    preampDb: number;
    presetId: string;
  }>(LOCAL_EQ_KEY, {
    enabled: true,
    gains: EQ_PRESETS[1].gains,
    preampDb: 0,
    presetId: EQ_PRESETS[1].id,
  });
  const [eqEnabled, setEqEnabled] = useState(initialEq.enabled);
  const [eqGains, setEqGains] = useState<[number, number, number, number, number]>(initialEq.gains);
  const [eqPreampDb, setEqPreampDb] = useState(initialEq.preampDb);
  const [eqPresetId, setEqPresetId] = useState(initialEq.presetId);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const toggleLeftCollapsed = useCallback(() => {
    setLeftCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(LOCAL_LEFT_COLLAPSED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const openRightPanelMode = useCallback((mode: RightPanelMode) => {
    setRightPanelMode((prevMode) => {
      if (rightPanelOpen && prevMode === mode && window.innerWidth >= 1280) {
        return mode;
      }
      return mode;
    });
    setRightPanelOpen(true);
    localStorage.setItem(LOCAL_RIGHT_OPEN_KEY, JSON.stringify(true));
    if (window.innerWidth < 1280) {
      setMobileRightOpen(true);
    }
  }, [rightPanelOpen]);

  const toggleRightPanelMode = useCallback(
    (mode: RightPanelMode) => {
      if (window.innerWidth < 1280) {
        if (mobileRightOpen && rightPanelMode === mode) {
          setMobileRightOpen(false);
        } else {
          setRightPanelMode(mode);
          setMobileRightOpen(true);
        }
        return;
      }
      if (rightPanelOpen && rightPanelMode === mode) {
        setRightPanelOpen(false);
        localStorage.setItem(LOCAL_RIGHT_OPEN_KEY, JSON.stringify(false));
      } else {
        setRightPanelMode(mode);
        setRightPanelOpen(true);
        localStorage.setItem(LOCAL_RIGHT_OPEN_KEY, JSON.stringify(true));
      }
    },
    [mobileRightOpen, rightPanelMode, rightPanelOpen],
  );

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Deep link detection (?playlist=... or ?join=...&code=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const plId = params.get('playlist');
    const joinId = params.get('join');
    const code = params.get('code');
    if (joinId && code) {
      setJoinInviteModal({ open: true, playlistId: joinId, code });
    } else if (plId) {
      setActivePlaylistId(plId);
      setView('playlist');
    }
  }, []);

  // Load Offline Vault & Local Audio Files on mount
  const refreshOfflineVault = useCallback(async () => {
    try {
      const list = await listOfflineTracks();
      setOfflineRecords(list);
    } catch {
      // Ignore IndexedDB unavailability
    }
  }, []);

  const refreshLocalAudio = useCallback(async () => {
    try {
      const list = await listLocalAudioRecords();
      setLocalAudioRecords(list);
    } catch {
      // Ignore IndexedDB unavailability
    }
  }, []);

  useEffect(() => {
    void refreshOfflineVault();
    void refreshLocalAudio();
    void hydrateCatalogFromServerSeed().then(() => catalogHarvester.refreshStats());
  }, [refreshOfflineVault, refreshLocalAudio]);

  const offlineTrackIds = useMemo(
    () => new Set(offlineRecords.map((r) => r.id)),
    [offlineRecords],
  );

  // Load Latest Releases & Pipeline Status
  const fetchLatestCatalog = useCallback(async () => {
    setLoadingLatest(true);
    try {
      const [latestRes, pipeRes] = await Promise.all([
        fetch('/api/catalog/latest?limit=50&offset=0'),
        fetch('/api/catalog/pipeline'),
      ]);
      if (latestRes.ok) {
        const json = (await latestRes.json()) as { tracks?: Track[]; total?: number };
        const incoming = json.tracks || [];
        setLatestTracks(incoming);
        setLatestTotal(json.total || incoming.length);
        if (incoming.length > 0) {
          void upsertTracksToIndexedDb(incoming);
        }
      }
      if (pipeRes.ok) {
        const pipe = (await pipeRes.json()) as PipelineStatus;
        setPipelineStatus(pipe);
      }
    } catch {
      // Offline fallback: populate from IndexedDB catalog
      try {
        const localRes = await queryCatalogIndexedDb({ limit: 50, offset: 0 });
        if (localRes.tracks.length > 0) {
          setLatestTracks(localRes.tracks);
          setLatestTotal(localRes.total);
        }
      } catch {
        // Ignore IndexedDB error
      }
    } finally {
      setLoadingLatest(false);
    }
  }, []);

  const loadMoreLatest = useCallback(async () => {
    if (loadingMoreLatest || latestTracks.length >= latestTotal) return;
    setLoadingMoreLatest(true);
    try {
      const res = await fetch(`/api/catalog/latest?limit=50&offset=${latestTracks.length}`);
      if (res.ok) {
        const json = (await res.json()) as { tracks?: Track[]; total?: number };
        const incoming = json.tracks || [];
        setLatestTracks((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          return [...prev, ...incoming.filter((t) => !seen.has(t.id))];
        });
        if (typeof json.total === 'number') setLatestTotal(json.total);
      }
    } finally {
      setLoadingMoreLatest(false);
    }
  }, [loadingMoreLatest, latestTracks.length, latestTotal]);

  useEffect(() => {
    void fetchLatestCatalog();
  }, [fetchLatestCatalog]);

  // Trigger Personalized Daily Recommendation Engine
  const refreshRecommendations = useCallback(
    async (
      historyOverride?: LocalHistoryEntry[],
      genresOverride?: string[],
      moodsOverride?: string[],
    ) => {
      setLoadingRecs(true);
      try {
        const hist = historyOverride || localHistory;
        const gList = genresOverride || favoriteGenres;
        const mList = moodsOverride || favoriteMoods;
        const res = await fetch('/api/catalog/recommendations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            history: hist.map((h) => ({
              trackId: h.track.id,
              artist: h.track.artist,
              genre: h.track.genre,
              moods: h.track.moods || [],
              playedAtMs: h.playedAtMs,
            })),
            favoriteGenres: gList,
            favoriteMoods: mList,
            favoriteArtists: [],
          }),
        });
        if (res.ok) {
          const bundle = (await res.json()) as RecommendationBundle;
          setRecommendations(bundle);
        }
      } catch {
        // Ignore if offline
      } finally {
        setLoadingRecs(false);
      }
    },
    [localHistory, favoriteGenres, favoriteMoods],
  );

  useEffect(() => {
    void refreshRecommendations();
  }, [refreshRecommendations]);

  // Sync Firestore Listening History & Playlists when signed in
  useEffect(() => {
    if (!authReady) return;
    const unsubPublic = subscribePublicPlaylists(setPublicPlaylists);
    if (!user) {
      setMyPlaylists([]);
      setJoinedPlaylists([]);
      return () => unsubPublic();
    }

    const unsubMy = subscribeMyPlaylists(user.uid, setMyPlaylists);
    const unsubJoined = subscribeJoinedPlaylists(user.uid, setJoinedPlaylists);

    void loadListeningHistory(user.uid)
      .then((cloudHistory) => {
        if (cloudHistory.length > 0) {
          const merged: LocalHistoryEntry[] = cloudHistory.map((t, idx) => ({
            track: t,
            playedAtMs: Date.now() - idx * 3600_000,
          }));
          setLocalHistory(merged);
          localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(merged.slice(0, 40)));
        }
      })
      .catch(() => {});

    void syncUserProfile(user, favoriteGenres, [], eqPresetId).catch(() => {});

    return () => {
      unsubPublic();
      unsubMy();
      unsubJoined();
    };
  }, [authReady, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Active Playlist Real-Time Listeners
  useEffect(() => {
    if (!activePlaylistId || view !== 'playlist') return;
    const unsubDetail = subscribePlaylistDetail(activePlaylistId, setActivePlaylist);
    const unsubTracks = subscribePlaylistTracks(activePlaylistId, setActivePlaylistTracks);
    const unsubCollabs = user
      ? subscribePlaylistCollaborators(activePlaylistId, setActiveCollaborators)
      : () => {};

    return () => {
      unsubDetail();
      unsubTracks();
      unsubCollabs();
    };
  }, [activePlaylistId, view, user]);

  // Browse / IndexedDB Instant Filter Fetch (ms latency over 100k+ tracks)
  const runBrowseQuery = useCallback(
    async (opts?: {
      q?: string;
      language?: 'All' | CatalogLanguageCategory;
      genre?: string;
      mood?: string;
      era?: string;
      artist?: string;
    }) => {
      const q = opts?.q ?? searchInput;
      const language = opts?.language ?? selectedCategory;
      const genre = opts?.genre ?? selectedGenre;
      const mood = opts?.mood ?? selectedMood;
      const era = opts?.era ?? selectedEra;
      const artist = opts?.artist ?? selectedArtist;

      setLoadingBrowse(true);
      try {
        const combinedQuery = artist ? artist : q.trim();
        const eraOrMoodFilter =
          era !== 'All' ? era : mood !== 'All' ? mood : genre !== 'All' ? genre : '';

        const idbResult = await queryCatalogIndexedDb({
          query: combinedQuery,
          category: language,
          eraOrMood: eraOrMoodFilter,
          offset: 0,
          limit: 50,
        });

        setIdbQueryElapsedMs(idbResult.elapsedMs);

        if (idbResult.tracks.length >= 8 || offlineModeOnly) {
          setBrowseTracks(idbResult.tracks);
          setBrowseTotal(idbResult.total);
          setBrowseHasMore(idbResult.hasMore);
          return;
        }

        // Supplement sparse local matches from server catalog index when online
        try {
          const params = new URLSearchParams();
          if (combinedQuery) params.set('q', combinedQuery);
          if (language !== 'All') {
            params.set(
              'language',
              language === 'Old Hindi Melodies' || language === 'Trending Hindi'
                ? 'Hindi'
                : language === 'English & Global'
                  ? 'English'
                  : language,
            );
          }
          if (genre !== 'All') params.set('genre', genre);
          if (mood !== 'All') params.set('mood', mood);
          if (era !== 'All') params.set('era', era);
          params.set('limit', '50');
          params.set('offset', '0');

          const res = await fetch(`/api/catalog/search?${params.toString()}`);
          if (res.ok) {
            const json = (await res.json()) as { tracks?: Track[]; total?: number };
            const serverTracks = json.tracks || [];
            if (serverTracks.length > 0) {
              void upsertTracksToIndexedDb(serverTracks);
            }
            const seen = new Set(idbResult.tracks.map((t) => t.id));
            const merged = [
              ...idbResult.tracks,
              ...serverTracks.filter((t) => !seen.has(t.id)),
            ].slice(0, 50);
            setBrowseTracks(merged);
            setBrowseTotal(Math.max(idbResult.total, json.total ?? merged.length));
            setBrowseHasMore(
              idbResult.hasMore || (typeof json.total === 'number' && merged.length < json.total),
            );
            return;
          }
        } catch {
          // Fall through to local IndexedDB results
        }

        setBrowseTracks(idbResult.tracks);
        setBrowseTotal(idbResult.total);
        setBrowseHasMore(idbResult.hasMore);
      } finally {
        setLoadingBrowse(false);
      }
    },
    [
      searchInput,
      selectedCategory,
      selectedGenre,
      selectedMood,
      selectedEra,
      selectedArtist,
      offlineModeOnly,
    ],
  );

  const loadMoreBrowse = useCallback(async () => {
    if (loadingMoreBrowse || (!browseHasMore && browseTracks.length >= browseTotal)) return;
    setLoadingMoreBrowse(true);
    try {
      const combinedQuery = selectedArtist ? selectedArtist : searchInput.trim();
      const eraOrMoodFilter =
        selectedEra !== 'All'
          ? selectedEra
          : selectedMood !== 'All'
            ? selectedMood
            : selectedGenre !== 'All'
              ? selectedGenre
              : '';

      const idbResult = await queryCatalogIndexedDb({
        query: combinedQuery,
        category: selectedCategory,
        eraOrMood: eraOrMoodFilter,
        offset: browseTracks.length,
        limit: 50,
      });

      setIdbQueryElapsedMs(idbResult.elapsedMs);
      setBrowseTracks((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...idbResult.tracks.filter((t) => !seen.has(t.id))];
      });
      setBrowseTotal((prev) => Math.max(prev, idbResult.total));
      setBrowseHasMore(idbResult.hasMore);
    } finally {
      setLoadingMoreBrowse(false);
    }
  }, [
    loadingMoreBrowse,
    browseHasMore,
    browseTracks.length,
    browseTotal,
    selectedArtist,
    searchInput,
    selectedCategory,
    selectedGenre,
    selectedMood,
    selectedEra,
  ]);

  const runGlobalMusicSearch = useCallback(
    async (rawQuery: string) => {
      const clean = rawQuery.trim();
      if (clean.length < 2) {
        setGlobalSearchResult(null);
        setGlobalSearchError(null);
        return;
      }
      setSearchingGlobal(true);
      setGlobalSearchError(null);
      try {
        const res = await fetch(`/api/music/search?q=${encodeURIComponent(clean)}&limit=24`);
        const json = (await res.json()) as GlobalSearchResult & { error?: string };
        if (!res.ok) {
          setGlobalSearchError(json.error || 'Global search is temporarily unavailable.');
          return;
        }
        setGlobalSearchResult(json);
        if (json.songs && json.songs.length > 0) {
          void upsertTracksToIndexedDb(
            json.songs,
            selectedCategory === 'All' ? undefined : selectedCategory,
          );
        }
      } catch {
        setGlobalSearchError('Unable to reach global search service right now.');
      } finally {
        setSearchingGlobal(false);
      }
    },
    [selectedCategory],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchInput(searchInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (view !== 'browse') return;
    const clean = debouncedSearchInput.trim();
    if (clean.length < 2) {
      setGlobalSearchResult(null);
      setGlobalSearchError(null);
      return;
    }
    void runGlobalMusicSearch(clean);
  }, [view, debouncedSearchInput, runGlobalMusicSearch]);

  useEffect(() => {
    if (view === 'browse') {
      void runBrowseQuery({ q: debouncedSearchInput });
    }
  }, [view, debouncedSearchInput, selectedCategory, selectedGenre, selectedMood, selectedEra, selectedArtist]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync EQ settings to Web Audio Engine & localStorage
  useEffect(() => {
    audioEqualizer.setEnabled(eqEnabled);
    audioEqualizer.setGains(eqGains);
    audioEqualizer.setPreampDb(eqPreampDb);
    localStorage.setItem(
      LOCAL_EQ_KEY,
      JSON.stringify({ enabled: eqEnabled, gains: eqGains, preampDb: eqPreampDb, presetId: eqPresetId }),
    );
  }, [eqEnabled, eqGains, eqPreampDb, eqPresetId]);

  // Fetch Synced Lyrics when current track changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }
    let cancelled = false;
    const loadLyrics = async () => {
      setLoadingLyrics(true);
      try {
        const offline = await getOfflineTrack(currentTrack.id);
        if (offline?.lyrics && !cancelled) {
          setLyrics(offline.lyrics);
          setLoadingLyrics(false);
          return;
        }
        if (
          offlineModeOnly ||
          ((currentTrack.source === 'local-file' || currentTrack.previewUrl.startsWith('local://')) &&
            currentTrack.artist === 'Local Artist')
        ) {
          if (!cancelled) setLyrics({ synced: [], plain: [], source: 'unavailable', instrumental: false });
          return;
        }
        const params = new URLSearchParams({
          artist: currentTrack.artist,
          title: currentTrack.title,
          album: currentTrack.album,
        });
        const res = await fetch(`/api/lyrics?${params.toString()}`);
        if (res.ok && !cancelled) {
          const data = (await res.json()) as LyricsData;
          setLyrics(data);
        }
      } catch {
        if (!cancelled) setLyrics(null);
      } finally {
        if (!cancelled) setLoadingLyrics(false);
      }
    };
    void loadLyrics();
    return () => {
      cancelled = true;
    };
  }, [currentTrack, offlineModeOnly]);

  const handleSearchLyrics = useCallback(
    async (query: string) => {
      const cleaned = query.trim();
      if (!cleaned) return;
      setLoadingLyrics(true);
      try {
        const res = await fetch(`/api/lyrics?q=${encodeURIComponent(cleaned)}`);
        if (res.ok) {
          const data = (await res.json()) as LyricsData;
          setLyrics(data);
        } else {
          setLyrics({ synced: [], plain: [], source: 'unavailable', instrumental: false });
        }
      } catch {
        setLyrics({ synced: [], plain: [], source: 'unavailable', instrumental: false });
      } finally {
        setLoadingLyrics(false);
      }
    },
    [],
  );

  // Record played track to listening history
  const logTrackPlay = useCallback(
    (track: Track) => {
      const entry: LocalHistoryEntry = { track, playedAtMs: Date.now() };
      setLocalHistory((prev) => {
        const updated = [entry, ...prev.filter((p) => p.track.id !== track.id)].slice(0, 50);
        localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(updated));
        return updated;
      });
      if (user) {
        void recordListeningHistory(user.uid, track).catch(() => {});
      }
    },
    [user],
  );

  const queueRef = useRef(queue);
  queueRef.current = queue;
  const autoplayRadioRef = useRef(autoplayRadio);
  autoplayRadioRef.current = autoplayRadio;
  const combinedPoolRef = useRef<Track[]>([]);

  // Core Audio Playback (HTML5 Audio + Hidden YouTube IFrame Player API)
  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], options?: { isAutoSkip?: boolean }) => {
      if (!options?.isAutoSkip) {
        consecutiveErrorsRef.current = 0;
      }

      if (newQueue && newQueue.length > 0) {
        setQueue(newQueue);
      } else if (queueRef.current.length === 0) {
        setQueue([track]);
      } else if (!queueRef.current.some((t) => t.id === track.id)) {
        setQueue((prev) => [...prev, track]);
      }

      const audio = audioRef.current;

      if (currentTrack?.id === track.id && !options?.isAutoSkip) {
        if (isYouTubeTrack(track)) {
          if (isPlaying) {
            youtubeAudioPlayer.pause();
            setIsPlaying(false);
          } else {
            youtubeAudioPlayer.play();
            setIsPlaying(true);
          }
          return;
        }
        if (!audio) return;
        await audioEqualizer.resume();
        if (audio.paused) {
          await audio.play();
          setIsPlaying(true);
        } else {
          audio.pause();
          setIsPlaying(false);
        }
        return;
      }

      if (isYouTubeTrack(track)) {
        if (offlineModeOnly) {
          showToast('Offline Mode is active. Disable Offline Mode to stream online tracks.');
          return;
        }
        const videoId = getYouTubeVideoIdFromTrack(track);
        if (!videoId) {
          showToast('Invalid audio stream track.');
          return;
        }
        if (audio && !audio.paused) {
          audio.pause();
        }
        setCurrentTrack(track);
        playbackClock.reset(track.durationMs > 0 ? track.durationMs / 1000 : 180);
        setYoutubeSavedTracks((prev) => {
          const updated = [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 50);
          localStorage.setItem(LOCAL_YOUTUBE_KEY, JSON.stringify(updated));
          return updated;
        });
        try {
          await youtubeAudioPlayer.loadAndPlay(videoId, volume, muted);
          setIsPlaying(true);
          logTrackPlay(track);
        } catch (err) {
          setIsPlaying(false);
          showToast(err instanceof Error ? err.message : 'Unable to stream audio track.');
        }
        return;
      }

      youtubeAudioPlayer.stop();
      if (!audio) return;

      const isLocalFile = track.source === 'local-file' || track.previewUrl.startsWith('local://');
      const localRecord = isLocalFile ? await getLocalAudioRecord(track.id) : null;

      if (isLocalFile && !localRecord) {
        showToast('Local audio file is no longer stored on this device.');
        return;
      }

      const cachedRecord = isLocalFile ? null : await getOfflineTrack(track.id);
      if (!isLocalFile && offlineModeOnly && !cachedRecord) {
        showToast('Offline Mode is active. Save this track offline to play it without internet.');
        return;
      }

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      let srcUrl = '';
      if (localRecord) {
        const blobUrl = URL.createObjectURL(localRecord.fileBlob);
        objectUrlRef.current = blobUrl;
        srcUrl = blobUrl;
      } else if (cachedRecord) {
        const blobUrl = URL.createObjectURL(cachedRecord.audioBlob);
        objectUrlRef.current = blobUrl;
        srcUrl = blobUrl;
      } else if (track.previewUrl.startsWith('/api/')) {
        srcUrl = track.previewUrl;
      } else {
        srcUrl = `/api/audio-proxy?url=${encodeURIComponent(track.previewUrl)}`;
      }

      audio.crossOrigin = 'anonymous';
      audio.src = srcUrl;
      audio.volume = muted ? 0 : volume;
      setCurrentTrack(track);
      playbackClock.reset(track.durationMs > 0 ? track.durationMs / 1000 : 180);

      try {
        audioEqualizer.attach(audio);
        await audioEqualizer.resume();
        await audio.play();
        setIsPlaying(true);
        logTrackPlay(track);
      } catch {
        setIsPlaying(false);
      }
    },
    [currentTrack, isPlaying, offlineModeOnly, muted, volume, logTrackPlay, showToast],
  );

  const playTrackRef = useRef(playTrack);
  playTrackRef.current = playTrack;

  const appendAutoplayRadioTracks = useCallback(
    async (seedTrack: Track, playImmediately: boolean): Promise<Track[]> => {
      if (radioFetchingRef.current) return [];
      radioFetchingRef.current = true;
      setLoadingRadio(true);
      try {
        const currentQueue = queueRef.current;
        const existingIds = new Set(currentQueue.map((t) => t.id));
        existingIds.add(seedTrack.id);

        const videoId = getYouTubeVideoIdFromTrack(seedTrack) || '';
        const params = new URLSearchParams();
        if (videoId) params.set('videoId', videoId);
        if (seedTrack.title) params.set('title', seedTrack.title);
        if (seedTrack.artist) params.set('artist', seedTrack.artist);
        const excludeList = Array.from(existingIds).slice(0, 50);
        if (excludeList.length > 0) params.set('exclude', excludeList.join(','));

        let freshTracks: Track[] = [];
        try {
          const res = await fetch(`/api/music/radio?${params.toString()}`);
          if (res.ok) {
            const json = (await res.json()) as { tracks?: Track[] };
            freshTracks = (json.tracks || []).filter((t) => !existingIds.has(t.id));
            if (freshTracks.length > 0) {
              void upsertTracksToIndexedDb(freshTracks);
            }
          }
        } catch {
          // Fall back to IndexedDB / catalog pool if offline or transient network failure
        }

        if (freshTracks.length === 0) {
          try {
            const idbRadio = await queryCatalogIndexedDb({
              query: seedTrack.artist,
              limit: 20,
              offset: 0,
            });
            freshTracks = idbRadio.tracks.filter((t) => !existingIds.has(t.id)).slice(0, 10);
          } catch {
            // Ignore IndexedDB error
          }
        }

        if (freshTracks.length === 0) {
          freshTracks = combinedPoolRef.current
            .filter((t) => !existingIds.has(t.id))
            .slice(0, 8);
        }

        if (freshTracks.length > 0) {
          const mergedQueue = [...queueRef.current, ...freshTracks];
          setQueue(mergedQueue);
          if (playImmediately) {
            await playTrackRef.current(freshTracks[0], mergedQueue);
          }
        } else if (playImmediately && queueRef.current.length > 0) {
          await playTrackRef.current(queueRef.current[0]);
        }

        return freshTracks;
      } finally {
        radioFetchingRef.current = false;
        setLoadingRadio(false);
      }
    },
    [],
  );

  const toggleAutoplayRadio = useCallback(() => {
    setAutoplayRadio((prev) => {
      const next = !prev;
      localStorage.setItem(LOCAL_AUTOPLAY_RADIO_KEY, JSON.stringify(next));
      showToast(
        next
          ? 'Autoplay Radio enabled — queuing similar tracks endlessly'
          : 'Autoplay Radio turned off',
      );
      return next;
    });
  }, [showToast]);

  const playNext = useCallback(
    (fromAutoSkip = false) => {
      if (!currentTrack || queue.length === 0) return;

      if (shuffle && queue.length > 1) {
        const candidates = queue.filter((t) => t.id !== currentTrack.id);
        const next = candidates[Math.floor(Math.random() * candidates.length)];
        if (next) {
          void playTrack(next, undefined, { isAutoSkip: fromAutoSkip });
          return;
        }
      }

      const idx = queue.findIndex((t) => t.id === currentTrack.id);
      if (idx >= 0 && idx + 1 < queue.length) {
        void playTrack(queue[idx + 1], undefined, { isAutoSkip: fromAutoSkip });
        return;
      }

      // Reached end of queue
      if (autoplayRadioRef.current && !offlineModeOnly) {
        void appendAutoplayRadioTracks(currentTrack, true);
        return;
      }

      if (repeatRef.current || !fromAutoSkip) {
        void playTrack(queue[0], undefined, { isAutoSkip: fromAutoSkip });
      } else {
        setIsPlaying(false);
      }
    },
    [currentTrack, queue, shuffle, offlineModeOnly, playTrack, appendAutoplayRadioTracks],
  );

  const handleSeek = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, sec);
      if (isYouTubeTrack(currentTrack)) {
        youtubeAudioPlayer.seekTo(clamped);
        playbackClock.setTime(clamped);
        return;
      }
      if (!audioRef.current) return;
      audioRef.current.currentTime = clamped;
      playbackClock.setTime(clamped);
    },
    [currentTrack],
  );

  const playPrev = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    if (playbackClock.getCurrentTime() > 3) {
      handleSeek(0);
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const prevIdx = (idx - 1 + queue.length) % queue.length;
    void playTrack(queue[prevIdx]);
  }, [currentTrack, queue, playTrack, handleSeek]);

  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const playNextRef = useRef(playNext);
  playNextRef.current = playNext;
  const playPrevRef = useRef(playPrev);
  playPrevRef.current = playPrev;
  const handleSeekRef = useRef(handleSeek);
  handleSeekRef.current = handleSeek;
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
  const latestTracksRef = useRef(latestTracks);
  latestTracksRef.current = latestTracks;

  // Drive isolated 60fps progress bar animation only for active HTML5 audio playback
  useEffect(() => {
    const activeHtml5 = Boolean(isPlaying && currentTrack && !isYouTubeTrack(currentTrack));
    playbackClock.attachAudioRaf(audioRef.current, activeHtml5);
  }, [isPlaying, currentTrack]);

  // Clean up all audio listeners, YouTube iframe, object URLs, and timers on unmount
  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      playbackClock.destroy();
      youtubeAudioPlayer.destroy();
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  // Browser Media Session API (Phone lock screen, wireless earbuds, OS media keys)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    if (!currentTrack) {
      ms.metadata = null;
      ms.playbackState = 'none';
      return;
    }

    const resolveArtwork = (url: string): MediaImage[] => {
      if (!url || url.startsWith('local://') || url.startsWith('youtube://') || url.startsWith('/src/assets/')) return [];
      const absUrl = url.startsWith('/') ? `${window.location.origin}${url}` : url;
      return [{ src: absUrl, sizes: '512x512', type: 'image/jpeg' }];
    };

    try {
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'Sonora',
        artwork: resolveArtwork(currentTrack.artworkUrl),
      });
    } catch {
      // Ignore MediaMetadata errors in unsupported frames
    }
  }, [currentTrack]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = !currentTrack
      ? 'none'
      : isPlaying
        ? 'playing'
        : 'paused';
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (typeof ms.setPositionState !== 'function' || !currentTrack) return;

    let lastSyncMs = 0;
    const syncPosition = (force = false) => {
      const now = Date.now();
      if (!force && now - lastSyncMs < 4000) return;
      lastSyncMs = now;
      const snap = playbackClock.getSnapshot();
      const totalSec =
        Number.isFinite(snap.durationSec) && snap.durationSec > 0
          ? snap.durationSec
          : currentTrack.durationMs > 0
            ? currentTrack.durationMs / 1000
            : 0;
      if (totalSec <= 0) return;
      try {
        ms.setPositionState({
          duration: totalSec,
          playbackRate: 1,
          position: Math.min(totalSec, Math.max(0, snap.currentTimeSec)),
        });
      } catch {
        // Ignore invalid position state transitions
      }
    };

    syncPosition(true);
    return playbackClock.subscribe(() => syncPosition(false));
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      [
        'play',
        () => {
          const track = currentTrackRef.current;
          if (!track) {
            const first = latestTracksRef.current[0];
            if (first) void playTrackRef.current(first, latestTracksRef.current);
            return;
          }
          if (isYouTubeTrack(track)) {
            youtubeAudioPlayer.play();
            setIsPlaying(true);
            return;
          }
          const audio = audioRef.current;
          if (audio) {
            void audioEqualizer.resume().then(() => audio.play()).then(() => setIsPlaying(true)).catch(() => {});
          }
        },
      ],
      [
        'pause',
        () => {
          const track = currentTrackRef.current;
          if (!track) return;
          if (isYouTubeTrack(track)) {
            youtubeAudioPlayer.pause();
            setIsPlaying(false);
            return;
          }
          if (audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(false);
          }
        },
      ],
      ['previoustrack', () => playPrevRef.current()],
      ['nexttrack', () => playNextRef.current()],
      [
        'seekbackward',
        (details) => {
          const offset = details.seekOffset ?? 5;
          handleSeekRef.current(Math.max(0, playbackClock.getCurrentTime() - offset));
        },
      ],
      [
        'seekforward',
        (details) => {
          const offset = details.seekOffset ?? 5;
          const track = currentTrackRef.current;
          const cur = playbackClock.getCurrentTime();
          const dur = playbackClock.getDuration();
          const total =
            Number.isFinite(dur) && dur > 0
              ? dur
              : track && track.durationMs > 0
                ? track.durationMs / 1000
                : cur + offset;
          handleSeekRef.current(Math.min(total, cur + offset));
        },
      ],
      [
        'seekto',
        (details) => {
          if (typeof details.seekTime === 'number') {
            handleSeekRef.current(details.seekTime);
          }
        },
      ],
      [
        'stop',
        () => {
          const track = currentTrackRef.current;
          if (track && isYouTubeTrack(track)) {
            youtubeAudioPlayer.pause();
          } else if (audioRef.current) {
            audioRef.current.pause();
          }
          handleSeekRef.current(0);
          setIsPlaying(false);
        },
      ],
    ];

    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSessionAction in older browsers
      }
    }

    return () => {
      for (const [action] of handlers) {
        try {
          ms.setActionHandler(action, null);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  useEffect(() => {
    youtubeAudioPlayer.setCallbacks({
      onStateChange: (state) => {
        if (state === 'playing') {
          consecutiveErrorsRef.current = 0;
          setIsPlaying(true);
        } else if (state === 'paused') {
          setIsPlaying(false);
        } else if (state === 'ended') {
          if (repeatRef.current) {
            youtubeAudioPlayer.seekTo(0);
            youtubeAudioPlayer.play();
          } else {
            playNextRef.current(false);
          }
        }
      },
      onTimeUpdate: (cur, dur) => {
        playbackClock.setTime(cur, dur);
      },
      onError: (msg) => {
        consecutiveErrorsRef.current += 1;
        if (consecutiveErrorsRef.current <= 5) {
          showToast('Track unavailable — skipping to next track...');
          playNextRef.current(true);
        } else {
          consecutiveErrorsRef.current = 0;
          setIsPlaying(false);
          showToast(msg);
        }
      },
    });
  }, [showToast]);

  // Proactive Autoplay Radio prefetch when <= 1 upcoming track remains
  useEffect(() => {
    if (!autoplayRadio || !currentTrack || !isPlaying || offlineModeOnly) return;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    const remaining = idx >= 0 ? queue.length - 1 - idx : queue.length;
    if (remaining <= 1) {
      void appendAutoplayRadioTracks(currentTrack, false);
    }
  }, [autoplayRadio, currentTrack, isPlaying, offlineModeOnly, queue, appendAutoplayRadioTracks]);

  useEffect(() => {
    if (isYouTubeTrack(currentTrack)) {
      youtubeAudioPlayer.setVolume(volume, muted);
    }
  }, [volume, muted, currentTrack]);

  // Global YouTube / Piped Search & Playlist Playback
  const handleSearchYouTube = useCallback(async (query: string) => {
    const clean = query.trim();
    if (!clean) return;
    setSearchingYouTube(true);
    setYoutubeError(null);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(clean)}&limit=18`);
      const json = (await res.json()) as { tracks?: Track[]; error?: string };
      if (!res.ok) {
        setYoutubeError(json.error || 'Could not search tracks right now.');
        return;
      }
      setYoutubeSearchResults(json.tracks || []);
      if ((json.tracks || []).length === 0) {
        setYoutubeError(`No playable audio results found for "${clean}".`);
      }
    } catch {
      setYoutubeError('Failed to reach global search service.');
    } finally {
      setSearchingYouTube(false);
    }
  }, []);

  const handlePlayGlobalPlaylist = useCallback(
    async (playlist: GlobalPlaylistItem) => {
      setLoadingGlobalPlaylistId(playlist.id);
      try {
        const res = await fetch(
          `/api/music/playlist?id=${encodeURIComponent(playlist.id)}&title=${encodeURIComponent(
            `${playlist.artist} ${playlist.title}`,
          )}`,
        );
        if (!res.ok) {
          showToast('Unable to load album tracks right now.');
          return;
        }
        const json = (await res.json()) as { tracks?: Track[] };
        const tracks = json.tracks || [];
        if (tracks.length === 0) {
          showToast(`No playable tracks found in "${playlist.title}".`);
          return;
        }
        await playTrack(tracks[0], tracks);
        showToast(`Playing "${playlist.title}" (${tracks.length} tracks)`);
      } catch {
        showToast('Failed to load playlist tracks.');
      } finally {
        setLoadingGlobalPlaylistId(null);
      }
    },
    [playTrack, showToast],
  );

  const handleStartRadioFromTrack = useCallback(
    async (seedTrack: Track) => {
      if (!autoplayRadio) {
        setAutoplayRadio(true);
        localStorage.setItem(LOCAL_AUTOPLAY_RADIO_KEY, JSON.stringify(true));
      }
      showToast(`Starting ${seedTrack.artist} Radio...`);
      await playTrack(seedTrack, [seedTrack]);
      await appendAutoplayRadioTracks(seedTrack, false);
    },
    [autoplayRadio, playTrack, appendAutoplayRadioTracks, showToast],
  );

  const handleRemoveSavedYouTubeTrack = useCallback(
    (id: string) => {
      setYoutubeSavedTracks((prev) => {
        const next = prev.filter((t) => t.id !== id);
        localStorage.setItem(LOCAL_YOUTUBE_KEY, JSON.stringify(next));
        return next;
      });
      showToast('Removed track from stream history');
    },
    [showToast],
  );

  const handleClearSavedYouTubeTracks = useCallback(() => {
    setYoutubeSavedTracks([]);
    localStorage.setItem(LOCAL_YOUTUBE_KEY, JSON.stringify([]));
    showToast('Cleared stream history');
  }, [showToast]);

  // Local Device Audio Upload & Management
  const handleUploadLocalFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setImportingLocalFiles(true);
      setLocalImportProgress({ done: 0, total: files.length });
      try {
        const { added, skipped } = await ingestLocalAudioFiles(files, (done, total) => {
          setLocalImportProgress({ done, total });
        });
        await refreshLocalAudio();
        if (added.length > 0) {
          showToast(
            `Added ${added.length} local track${added.length === 1 ? '' : 's'}${
              skipped > 0 ? ` (${skipped} unsupported skipped)` : ''
            }`,
          );
        } else {
          showToast('No supported .mp3, .wav, or .m4a files found');
        }
      } catch {
        showToast('Could not read local audio files');
      } finally {
        setImportingLocalFiles(false);
        setLocalImportProgress(null);
      }
    },
    [refreshLocalAudio, showToast],
  );

  const handleRemoveLocalTrack = useCallback(
    async (id: string) => {
      await deleteLocalAudioRecord(id);
      await refreshLocalAudio();
      showToast('Removed local audio file');
    },
    [refreshLocalAudio, showToast],
  );

  const handleClearLocalFiles = useCallback(async () => {
    await clearLocalAudioRecords();
    await refreshLocalAudio();
    showToast('Cleared all local audio files');
  }, [refreshLocalAudio, showToast]);

  const handleShuffleLocalTracks = useCallback(
    (tracks: Track[]) => {
      if (tracks.length === 0) return;
      const copy = [...tracks];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setShuffle(true);
      void playTrack(copy[0], copy);
    },
    [playTrack],
  );

  // Toggle Offline Save
  const handleToggleOffline = useCallback(
    async (track: Track) => {
      if (isYouTubeTrack(track)) {
        showToast('YouTube streams play online and are not saved to Offline Vault');
        return;
      }

      if (track.source === 'local-file' || track.previewUrl.startsWith('local://')) {
        showToast('Local files are already stored on your device');
        return;
      }

      if (offlineTrackIds.has(track.id)) {
        await removeOfflineTrack(track.id);
        await refreshOfflineVault();
        showToast(`Removed "${track.title}" from Offline Vault`);
        return;
      }

      setDownloadingIds((prev) => new Set(prev).add(track.id));
      try {
        let trackLyrics: LyricsData | null = null;
        try {
          const lrcRes = await fetch(
            `/api/lyrics?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(track.title)}`,
          );
          if (lrcRes.ok) trackLyrics = (await lrcRes.json()) as LyricsData;
        } catch {
          // Lyrics optional
        }
        await saveTrackOffline(track, trackLyrics);
        await refreshOfflineVault();
        showToast(`Saved "${track.title}" for offline listening`);
      } catch {
        showToast('Could not save track offline.');
      } finally {
        setDownloadingIds((prev) => {
          const next = new Set(prev);
          next.delete(track.id);
          return next;
        });
      }
    },
    [offlineTrackIds, refreshOfflineVault, showToast],
  );

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setNativeFullscreen(active);
      if (!active) setExpandedViewport(false);
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const toggleAppFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        // Ignore exit errors
      }
      setExpandedViewport(false);
      return;
    }

    if (expandedViewport) {
      setExpandedViewport(false);
      return;
    }

    try {
      if (rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
        return;
      }
      if (rootEl.webkitRequestFullscreen) {
        await rootEl.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Embedded iframes without allowfullscreen block OS fullscreen; expand edge-to-edge instead
    }
    setExpandedViewport(true);
    showToast('Full-screen mode active (press Esc to exit)');
  }, [expandedViewport, showToast]);

  const handleSaveAllOffline = async (tracksToSave: Track[]) => {
    const pending = tracksToSave.filter(
      (t) =>
        !offlineTrackIds.has(t.id) &&
        !isYouTubeTrack(t) &&
        t.source !== 'local-file' &&
        !t.previewUrl.startsWith('local://'),
    );
    if (pending.length === 0) {
      showToast('All tracks in this playlist are already saved offline.');
      return;
    }
    showToast(`Downloading ${pending.length} tracks to Offline Vault...`);
    for (const t of pending.slice(0, 15)) {
      if (!offlineTrackIds.has(t.id)) {
        await handleToggleOffline(t);
      }
    }
  };

  const likedTrackIds = useMemo(() => new Set(likedTracks.map((t) => t.id)), [likedTracks]);

  const handleToggleLike = useCallback(
    (track: Track) => {
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
        localStorage.setItem(LOCAL_LIKED_KEY, JSON.stringify(next));
        showToast(
          exists
            ? `Removed "${track.title}" from Liked Songs`
            : `Saved "${track.title}" to Liked Songs`,
        );
        return next;
      });
    },
    [showToast],
  );

  const handleAddToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        const withoutDup = prev.filter((t) => t.id !== track.id || t.id === currentTrack?.id);
        return [...withoutDup, track];
      });
      showToast(`Added "${track.title}" to Up Next queue`);
    },
    [currentTrack?.id, showToast],
  );

  // Global Keyboard Shortcuts (Play/Pause, Skip, Seek, Mute, Search, Like, Full-Screen, Help)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
        if (immersiveOpen) {
          setImmersiveOpen(false);
          return;
        }
        if (showCreateModal) {
          setShowCreateModal(false);
          setPendingTrackForNewPlaylist(null);
          return;
        }
        if (addTargetTrack) {
          setAddTargetTrack(null);
          return;
        }
        if (joinInviteModal.open) {
          setJoinInviteModal({ open: false });
          return;
        }
        if (expandedViewport) {
          setExpandedViewport(false);
          return;
        }
      }

      if (isTyping) return;

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (target?.tagName === 'BUTTON') target.blur();
        if (currentTrack) void playTrack(currentTrack);
        else if (latestTracks[0]) void playTrack(latestTracks[0], latestTracks);
        return;
      }

      if (e.shiftKey && e.key === 'ArrowRight') {
        e.preventDefault();
        playNext();
        return;
      }

      if (e.shiftKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        playPrev();
        return;
      }

      if (!e.shiftKey && e.key === 'ArrowRight' && currentTrack) {
        e.preventDefault();
        const cur = playbackClock.getCurrentTime();
        const dur = playbackClock.getDuration();
        const maxDur =
          Number.isFinite(dur) && dur > 0
            ? dur
            : currentTrack.durationMs > 0
              ? currentTrack.durationMs / 1000
              : cur + 5;
        handleSeek(Math.min(maxDur, cur + 5));
        return;
      }

      if (!e.shiftKey && e.key === 'ArrowLeft' && currentTrack) {
        e.preventDefault();
        handleSeek(Math.max(0, playbackClock.getCurrentTime() - 5));
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'm') {
        e.preventDefault();
        setMuted((prevMuted) => {
          const nextMuted = !prevMuted;
          if (audioRef.current) audioRef.current.volume = nextMuted ? 0 : volume;
          return nextMuted;
        });
      } else if (lower === 'l' && currentTrack) {
        e.preventDefault();
        handleToggleLike(currentTrack);
      } else if (lower === 'f' && currentTrack) {
        e.preventDefault();
        setImmersiveOpen((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addTargetTrack,
    currentTrack,
    expandedViewport,
    handleSeek,
    handleToggleLike,
    immersiveOpen,
    joinInviteModal.open,
    latestTracks,
    playNext,
    playPrev,
    playTrack,
    settingsOpen,
    shortcutsOpen,
    showCreateModal,
    volume,
  ]);

  // Local Playlist CRUD, Track Reordering & Library Backup
  const activeLocalPlaylist = useMemo(
    () => localPlaylists.find((p) => p.id === activeLocalPlaylistId) || null,
    [localPlaylists, activeLocalPlaylistId],
  );

  const handleRenameLocalPlaylist = useCallback(
    (playlistId: string, title: string, description: string) => {
      setLocalPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, title: title.trim() || pl.title, description: description.trim(), updatedAt: Date.now() }
            : pl,
        );
        saveLocalPlaylists(next);
        return next;
      });
      showToast('Updated playlist details');
    },
    [showToast],
  );

  const handleDeleteLocalPlaylist = useCallback(
    (playlistId: string) => {
      setLocalPlaylists((prev) => {
        const next = prev.filter((pl) => pl.id !== playlistId);
        saveLocalPlaylists(next);
        return next;
      });
      if (activeLocalPlaylistId === playlistId) {
        setActiveLocalPlaylistId(null);
        setView('library');
      }
      showToast('Deleted playlist');
    },
    [activeLocalPlaylistId, showToast],
  );

  const handleAddTrackToLocalPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      let targetTitle = '';
      setLocalPlaylists((prev) => {
        const next = prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          targetTitle = pl.title;
          if (pl.tracks.some((t) => t.id === track.id)) return pl;
          return { ...pl, tracks: [...pl.tracks, track], updatedAt: Date.now() };
        });
        saveLocalPlaylists(next);
        return next;
      });
      if (targetTitle) {
        showToast(`Added "${track.title}" to ${targetTitle}`);
      }
    },
    [showToast],
  );

  const handleRemoveTrackFromLocalPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setLocalPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId), updatedAt: Date.now() }
            : pl,
        );
        saveLocalPlaylists(next);
        return next;
      });
      showToast('Removed track from playlist');
    },
    [showToast],
  );

  const handleToggleTrackInLocalPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      let actionLabel = '';
      setLocalPlaylists((prev) => {
        const next = prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          const exists = pl.tracks.some((t) => t.id === track.id);
          actionLabel = exists ? `Removed from ${pl.title}` : `Added to ${pl.title}`;
          return {
            ...pl,
            tracks: exists ? pl.tracks.filter((t) => t.id !== track.id) : [...pl.tracks, track],
            updatedAt: Date.now(),
          };
        });
        saveLocalPlaylists(next);
        return next;
      });
      if (actionLabel) showToast(actionLabel);
    },
    [showToast],
  );

  const handleReorderLocalPlaylist = useCallback(
    (playlistId: string, fromIndex: number, toIndex: number) => {
      setLocalPlaylists((prev) => {
        const next = prev.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                tracks: reorderTrackList(pl.tracks, fromIndex, toIndex),
                updatedAt: Date.now(),
              }
            : pl,
        );
        saveLocalPlaylists(next);
        return next;
      });
    },
    [],
  );

  const handleExportBackup = useCallback(() => {
    const payload = buildBackupPayload({
      playlists: localPlaylists,
      likedTracks,
      youtubeTracks: youtubeSavedTracks,
      favoriteGenres,
      favoriteMoods,
    });
    const fileName = downloadLibraryBackup(payload);
    showToast(`Exported backup: ${fileName}`);
    return fileName;
  }, [favoriteGenres, favoriteMoods, likedTracks, localPlaylists, showToast, youtubeSavedTracks]);

  const handleImportBackup = useCallback(
    (payload: SonoraBackupPayload) => {
      setLocalPlaylists((prev) => {
        const map = new Map<string, LocalCustomPlaylist>();
        for (const p of prev) map.set(p.id, p);
        for (const imported of payload.playlists) {
          const existing = map.get(imported.id);
          if (!existing) {
            map.set(imported.id, imported);
          } else {
            const existingIds = new Set(existing.tracks.map((t) => t.id));
            const mergedTracks = [
              ...existing.tracks,
              ...imported.tracks.filter((t) => !existingIds.has(t.id)),
            ];
            map.set(imported.id, {
              ...existing,
              title: imported.title || existing.title,
              description: imported.description || existing.description,
              coverUrl: imported.coverUrl || existing.coverUrl,
              tracks: mergedTracks,
              updatedAt: Date.now(),
            });
          }
        }
        const next = Array.from(map.values());
        saveLocalPlaylists(next);
        return next;
      });

      setLikedTracks((prev) => {
        const map = new Map<string, Track>();
        for (const t of prev) map.set(t.id, t);
        for (const t of payload.likedTracks) {
          if (!map.has(t.id)) map.set(t.id, t);
        }
        const next = Array.from(map.values());
        localStorage.setItem(LOCAL_LIKED_KEY, JSON.stringify(next));
        return next;
      });

      setYoutubeSavedTracks((prev) => {
        const map = new Map<string, Track>();
        for (const t of payload.youtubeTracks) map.set(t.id, t);
        for (const t of prev) {
          if (!map.has(t.id)) map.set(t.id, t);
        }
        const next = Array.from(map.values()).slice(0, 100);
        localStorage.setItem(LOCAL_YOUTUBE_KEY, JSON.stringify(next));
        return next;
      });

      if (payload.favoriteGenres && payload.favoriteGenres.length > 0) {
        setFavoriteGenres(payload.favoriteGenres);
        localStorage.setItem(LOCAL_GENRES_KEY, JSON.stringify(payload.favoriteGenres));
      }
      if (payload.favoriteMoods && payload.favoriteMoods.length > 0) {
        setFavoriteMoods(payload.favoriteMoods);
        localStorage.setItem(LOCAL_MOODS_KEY, JSON.stringify(payload.favoriteMoods));
      }

      showToast(
        `Imported ${payload.playlists.length} playlists, ${payload.likedTracks.length} liked songs, and ${payload.youtubeTracks.length} YouTube URLs`,
      );
    },
    [showToast],
  );

  // Auth Actions
  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in to Sonora');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out');
  };

  // Pipeline Manual Sync
  const handleSyncCatalog = async () => {
    setSyncingCatalog(true);
    try {
      const res = await fetch('/api/catalog/pipeline/sync', { method: 'POST' });
      if (res.ok) {
        const json = (await res.json()) as {
          tracks?: Track[];
          status?: PipelineStatus;
          run?: { newTracksAdded?: number };
        };
        if (json.tracks) setLatestTracks(json.tracks);
        if (json.status) setPipelineStatus(json.status);
        const added = json.run?.newTracksAdded || 0;
        showToast(
          added > 0
            ? `Catalog updated with ${added} new releases`
            : 'Catalog is up to date with today’s releases',
        );
      }
    } finally {
      setSyncingCatalog(false);
    }
  };

  // Save Daily Mix permanently to Firestore
  const handleSaveDailyMix = async (mix: DailyCustomPlaylist) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const created = await createPlaylist(user, {
      title: mix.title,
      description: mix.subtitle,
      coverUrl: mix.coverUrl,
      isPublic: true,
      isCollaborative: true,
    });
    for (const t of mix.tracks.slice(0, 10)) {
      await addTrackToPlaylist(created.id, t, user);
    }
    setActivePlaylistId(created.id);
    setView('playlist');
    showToast(`Saved "${mix.title}" to your playlists`);
  };

  const toggleTasteGenre = (genre: string) => {
    setFavoriteGenres((prev) => {
      const next = prev.includes(genre)
        ? prev.filter((g) => g !== genre)
        : [genre, ...prev].slice(0, 5);
      localStorage.setItem(LOCAL_GENRES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleTasteMood = (mood: string) => {
    setFavoriteMoods((prev) => {
      const next = prev.includes(mood)
        ? prev.filter((m) => m !== mood)
        : [mood, ...prev].slice(0, 5);
      localStorage.setItem(LOCAL_MOODS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleOpenArtist = useCallback(
    async (artistName: string) => {
      const clean = artistName.trim();
      if (!clean) return;
      if (view !== 'artist') {
        previousViewRef.current = view;
      }
      setActiveArtistName(clean);
      setArtistProfile(null);
      setArtistError(null);
      setLoadingArtist(true);
      setView('artist');
      try {
        const res = await fetch(`/api/music/artist?name=${encodeURIComponent(clean)}`);
        const json = (await res.json()) as ArtistProfileData & { error?: string };
        if (!res.ok) {
          setArtistError(json.error || `Unable to load tracks for ${clean}.`);
          return;
        }
        setArtistProfile(json);
        if (json.topTracks && json.topTracks.length > 0) {
          void upsertTracksToIndexedDb(json.topTracks);
        }
      } catch {
        setArtistError(`Unable to load artist profile for ${clean}.`);
      } finally {
        setLoadingArtist(false);
      }
    },
    [view],
  );

  const editablePlaylists = useMemo(() => {
    const map = new Map<string, Playlist>();
    for (const p of myPlaylists) map.set(p.id, p);
    for (const p of joinedPlaylists) {
      if (p.isCollaborative) map.set(p.id, p);
    }
    return Array.from(map.values());
  }, [myPlaylists, joinedPlaylists]);

  // Derived Home Spotlights (Artists & Albums) + Quick Picks
  const combinedPool = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of recommendations?.suggestedTracks.map((s) => s.track) || []) map.set(t.id, t);
    for (const t of latestTracks) map.set(t.id, t);
    return Array.from(map.values());
  }, [latestTracks, recommendations]);
  combinedPoolRef.current = combinedPool;

  const artistSpotlights = useMemo<ArtistSpotlight[]>(() => {
    const grouped = new Map<string, { tracks: Track[]; artworkUrl: string; genre: string }>();
    for (const t of combinedPool) {
      if (!t.artist) continue;
      const existing = grouped.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
        if (!existing.artworkUrl && t.artworkUrl) existing.artworkUrl = t.artworkUrl;
      } else {
        grouped.set(t.artist, { tracks: [t], artworkUrl: t.artworkUrl, genre: t.genre });
      }
    }
    return Array.from(grouped.entries())
      .slice(0, 10)
      .map(([name, info]) => ({
        name,
        artworkUrl: info.artworkUrl,
        genre: info.genre,
        trackCount: info.tracks.length,
        topTrack: info.tracks[0],
      }));
  }, [combinedPool]);

  const albumSpotlights = useMemo<AlbumSpotlight[]>(() => {
    const grouped = new Map<string, AlbumSpotlight>();
    for (const t of latestTracks) {
      const albumTitle = (t.album || '').trim();
      if (!albumTitle) continue;
      const key = `${albumTitle.toLowerCase()}__${t.artist.toLowerCase()}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.tracks.push(t);
      } else {
        grouped.set(key, {
          album: albumTitle,
          artist: t.artist,
          artworkUrl: t.artworkUrl,
          releaseYear: t.releaseYear || 2026,
          tracks: [t],
        });
      }
      if (grouped.size >= 10) break;
    }
    return Array.from(grouped.values());
  }, [latestTracks]);

  const currentArtistTrackCount = useMemo(() => {
    if (!currentTrack) return 0;
    return combinedPool.filter((t) => t.artist === currentTrack.artist).length || 1;
  }, [combinedPool, currentTrack]);

  const upcomingQueueTracks = useMemo(() => {
    if (!currentTrack) return queue;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    return idx >= 0 ? queue.slice(idx + 1) : queue;
  }, [currentTrack, queue]);

  const offlineTotalMb = useMemo(() => {
    const totalBytes = offlineRecords.reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
    return (totalBytes / (1024 * 1024)).toFixed(1);
  }, [offlineRecords]);

  const volumePct = Math.min(100, Math.max(0, (muted ? 0 : volume) * 100));

  const globalSearchRestSongs = useMemo(
    () => (globalSearchResult?.songs ? globalSearchResult.songs.slice(4) : []),
    [globalSearchResult],
  );
  const globalSearchSongsPagination = usePaginatedSlice(
    globalSearchRestSongs,
    50,
    debouncedSearchInput,
  );
  const likedPagination = usePaginatedSlice(likedTracks, 50);
  const offlinePagination = usePaginatedSlice(offlineRecords, 50);

  const renderRightPanelContent = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-[#040507]/58 rounded-xl border border-white/[0.09] overflow-hidden shadow-2xl">
      {/* Segmented Switcher Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.06] p-1 rounded-lg min-w-0">
          {(
            [
              { id: 'now-playing', label: 'Playing' },
              { id: 'queue', label: 'Queue' },
              { id: 'lyrics', label: 'Lyrics' },
              { id: 'equalizer', label: 'EQ' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRightPanelMode(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                rightPanelMode === tab.id
                  ? 'bg-white/[0.12] text-[#F4F4F5]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isMobileDrawer) {
              setMobileRightOpen(false);
            } else {
              setRightPanelOpen(false);
              localStorage.setItem(LOCAL_RIGHT_OPEN_KEY, JSON.stringify(false));
            }
          }}
          title="Collapse right panel"
          aria-label="Collapse right panel"
          className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0"
        >
          {isMobileDrawer ? <X className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Active Right Panel Body */}
      {rightPanelMode === 'now-playing' && (
        <NowPlayingPanel
          track={currentTrack}
          isPlaying={isPlaying}
          isLiked={currentTrack ? likedTrackIds.has(currentTrack.id) : false}
          isOffline={currentTrack ? offlineTrackIds.has(currentTrack.id) : false}
          isDownloading={currentTrack ? downloadingIds.has(currentTrack.id) : false}
          showVisualizer={showVisualizer}
          artistTrackCount={currentArtistTrackCount}
          upcomingTracks={upcomingQueueTracks}
          onTogglePlay={() => {
            if (currentTrack) void playTrack(currentTrack);
          }}
          onToggleLike={handleToggleLike}
          onToggleOffline={(t) => void handleToggleOffline(t)}
          onToggleVisualizer={toggleVisualizer}
          onAddToPlaylist={(t) => setAddTargetTrack(t)}
          onOpenArtist={handleOpenArtist}
          onOpenQueue={() => setRightPanelMode('queue')}
          onOpenLyrics={() => setRightPanelMode('lyrics')}
          onOpenImmersive={() => setImmersiveOpen(true)}
          onPlayTrack={(t) => void playTrack(t)}
        />
      )}

      {rightPanelMode === 'queue' && (
        <QueuePanel
          embedded
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          queue={queue}
          autoplayRadio={autoplayRadio}
          loadingRadio={loadingRadio}
          onToggleAutoplayRadio={toggleAutoplayRadio}
          onLoadRadioMore={() => {
            if (currentTrack) void appendAutoplayRadioTracks(currentTrack, false);
          }}
          onPlayTrack={(t) => void playTrack(t)}
          onRemoveFromQueue={(id) =>
            setQueue((prev) => prev.filter((t) => t.id !== id || t.id === currentTrack?.id))
          }
          onClearUpcoming={() =>
            setQueue((prev) => (currentTrack ? prev.filter((t) => t.id === currentTrack.id) : []))
          }
          onClose={() => setRightPanelOpen(false)}
        />
      )}

      {rightPanelMode === 'lyrics' && (
        <LyricsPanel
          embedded
          track={currentTrack}
          lyrics={lyrics}
          loading={loadingLyrics}
          onOpenImmersive={() => setImmersiveOpen(true)}
          onSearchLyrics={(q) => void handleSearchLyrics(q)}
          onSeek={handleSeek}
          onClose={() => setRightPanelOpen(false)}
        />
      )}

      {rightPanelMode === 'equalizer' && (
        <EqualizerPanel
          embedded
          enabled={eqEnabled}
          onToggleEnabled={setEqEnabled}
          gains={eqGains}
          onChangeGains={(nextGains, presetId) => {
            setEqGains(nextGains);
            setEqPresetId(presetId);
          }}
          preampDb={eqPreampDb}
          onChangePreamp={setEqPreampDb}
          activePresetId={eqPresetId}
          isPlaying={isPlaying}
          onClose={() => setRightPanelOpen(false)}
        />
      )}
    </div>
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-[#000000] text-[#F4F4F5]">
      <CosmicBackdrop />
      {/* Hidden Audio Element wired to Web Audio Equalizer */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          playbackClock.setTime(
            el.currentTime,
            Number.isFinite(el.duration) && el.duration > 0 ? el.duration : undefined,
          );
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) playbackClock.setDuration(d);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) playbackClock.setDuration(d);
        }}
        onEnded={() => {
          if (repeat && audioRef.current) {
            audioRef.current.currentTime = 0;
            void audioRef.current.play();
          } else {
            playNext(false);
          }
        }}
        onPlay={() => {
          consecutiveErrorsRef.current = 0;
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          if (!currentTrack || isYouTubeTrack(currentTrack)) return;
          consecutiveErrorsRef.current += 1;
          if (consecutiveErrorsRef.current <= 5) {
            showToast('Audio unavailable — skipping to next track...');
            playNext(true);
          } else {
            consecutiveErrorsRef.current = 0;
            setIsPlaying(false);
            showToast('Unable to play this audio stream.');
          }
        }}
      />

      {/* 3-Column Spotify Workspace Shell */}
      <div
        className={`relative z-10 flex-1 flex min-h-0 overflow-hidden transition-all duration-200 ${
          isAppFullscreen ? 'gap-0 p-0' : 'gap-2 p-2 pb-0'
        }`}
      >
        {/* Column 1: Collapsible Left Library Rail (hidden on mobile; replaced by mobile bottom nav bar) */}
        <aside
          className={`hidden md:flex ${
            leftCollapsed ? 'md:w-[76px]' : 'md:w-[260px]'
          } shrink-0 flex-col bg-[#040507]/55 rounded-xl border border-white/[0.09] overflow-hidden transition-[width] duration-200`}
        >
          {/* Brand & Collapse Toggle */}
          <div
            className={`flex items-center ${
              leftCollapsed ? 'flex-col gap-2 justify-center px-2 py-3' : 'justify-between px-4 py-4'
            } border-b border-white/[0.08]`}
          >
            <button
              type="button"
              onClick={() => setView('discover')}
              title="Sonora Home"
              className="flex items-center gap-2.5 text-lg font-bold font-display tracking-tight text-[#F4F4F5] cursor-pointer whitespace-nowrap"
            >
              <SonoraLogo isPlaying={isPlaying} size={leftCollapsed ? 'sm' : 'md'} />
              {!leftCollapsed && <span>Sonora</span>}
            </button>

            <button
              type="button"
              onClick={toggleLeftCollapsed}
              title={leftCollapsed ? 'Expand library sidebar' : 'Collapse library sidebar'}
              aria-label={leftCollapsed ? 'Expand library sidebar' : 'Collapse library sidebar'}
              className="inline-flex p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
            >
              {leftCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Primary Navigation: Home, Search, Your Library, + Create Playlist */}
          <nav className="px-2.5 py-3 space-y-1 border-b border-white/[0.08]">
            <button
              type="button"
              title="Home"
              onClick={() => setView('discover')}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
              } py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'discover'
                  ? 'bg-white/[0.1] text-white border border-white/[0.08]'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Home className={`w-4 h-4 shrink-0 ${view === 'discover' ? 'text-[#1DB954]' : ''}`} />
              {!leftCollapsed && <span>Home</span>}
            </button>

            <button
              type="button"
              title="Search"
              onClick={() => {
                setView('browse');
                setTimeout(() => searchInputRef.current?.focus(), 40);
              }}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'browse'
                  ? 'bg-white/[0.1] text-white border border-white/[0.08]'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Search className={`w-4 h-4 shrink-0 ${view === 'browse' ? 'text-[#1DB954]' : ''}`} />
                {!leftCollapsed && <span>Search</span>}
              </span>
              {!leftCollapsed && (
                <CatalogSidebarCount fallbackTotal={pipelineStatus?.totalTracks || 0} />
              )}
            </button>

            <button
              type="button"
              title="Your Library"
              onClick={() => setView('library')}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'library'
                  ? 'bg-white/[0.1] text-white border border-white/[0.08]'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Library className={`w-4 h-4 shrink-0 ${view === 'library' ? 'text-[#1DB954]' : ''}`} />
                {!leftCollapsed && <span>Your Library</span>}
              </span>
              {!leftCollapsed && (
                <span className="text-xs font-mono text-[#71717A]">
                  {localPlaylists.length + editablePlaylists.length + likedTracks.length}
                </span>
              )}
            </button>

            <button
              type="button"
              title="Create Playlist"
              onClick={() => {
                setPendingTrackForNewPlaylist(null);
                setShowCreateModal(true);
              }}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
              } py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap bg-white/[0.06] hover:bg-[#1DB954] text-[#F4F4F5] hover:text-[#09090B] border border-white/[0.08] mt-1`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!leftCollapsed && <span>+ Create Playlist</span>}
            </button>
          </nav>

          {/* Quick Library Shortcuts (Liked Songs & Offline Vault) */}
          <div className="px-2.5 py-2.5 space-y-1 border-b border-white/[0.08]">
            <button
              type="button"
              title="Liked Songs"
              onClick={() => setView('liked')}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'liked'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Heart className={`w-4 h-4 shrink-0 ${view === 'liked' ? 'text-[#1DB954]' : ''}`} />
                {!leftCollapsed && <span>Liked Songs</span>}
              </span>
              {!leftCollapsed && (
                <span className="text-xs font-mono text-[#71717A]">{likedTracks.length}</span>
              )}
            </button>

            <button
              type="button"
              title="Offline Vault"
              onClick={() => setView('offline')}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'offline'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <HardDrive className={`w-4 h-4 shrink-0 ${view === 'offline' ? 'text-[#1DB954]' : ''}`} />
                {!leftCollapsed && <span>Offline Vault</span>}
              </span>
              {!leftCollapsed && (
                <span className="text-xs font-mono text-[#71717A]">{offlineRecords.length}</span>
              )}
            </button>

            <button
              type="button"
              title="Local Files"
              onClick={() => setView('local')}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'local'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <FileAudio className={`w-4 h-4 shrink-0 ${view === 'local' ? 'text-[#1DB954]' : ''}`} />
                {!leftCollapsed && <span>Local Files</span>}
              </span>
              {!leftCollapsed && (
                <span className="text-xs font-mono text-[#71717A]">{localAudioRecords.length}</span>
              )}
            </button>

            <button
              type="button"
              title="YouTube Audio"
              onClick={() => setView('youtube')}
              className={`w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                view === 'youtube'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Radio
                  className={`w-4 h-4 shrink-0 ${
                    view === 'youtube' || autoplayRadio ? 'text-[#1DB954]' : ''
                  }`}
                />
                {!leftCollapsed && <span className="truncate">YouTube Audio</span>}
                {!leftCollapsed && (
                  <MiniSoundwave
                    active={Boolean(isPlaying && (currentTrack?.source === 'youtube' || autoplayRadio))}
                  />
                )}
              </span>
              {!leftCollapsed && (
                <span className="text-xs font-mono text-[#71717A]">{youtubeSavedTracks.length}</span>
              )}
            </button>
          </div>

          {/* Library Playlists Section */}
          <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
            <div className="space-y-2">
              {!leftCollapsed ? (
                <div className="flex items-center justify-between px-2">
                  <span className="text-xs font-semibold text-[#A1A1AA]">Your Library</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) void handleSignIn();
                        else setJoinInviteModal({ open: true });
                      }}
                      title="Join collaborative playlist with invite code"
                      aria-label="Join collaborative playlist"
                      className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingTrackForNewPlaylist(null);
                        setShowCreateModal(true);
                      }}
                      title="Create new playlist"
                      aria-label="Create new playlist"
                      className="p-1.5 rounded-md text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingTrackForNewPlaylist(null);
                      setShowCreateModal(true);
                    }}
                    title="Create new playlist"
                    aria-label="Create new playlist"
                    className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="space-y-0.5">
                {localPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    title={pl.title}
                    onClick={() => {
                      setActiveLocalPlaylistId(pl.id);
                      setView('local-playlist');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center ${
                      leftCollapsed ? 'justify-center px-1.5' : 'gap-2.5 px-2.5'
                    } py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      view === 'local-playlist' && activeLocalPlaylistId === pl.id
                        ? 'bg-white/[0.1] text-white'
                        : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <CoverArt
                      src={pl.coverUrl}
                      title={pl.title}
                      type="playlist"
                      alt={pl.title}
                      rounded="md"
                      className="w-9 h-9 shrink-0"
                    />
                    {!leftCollapsed && (
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate text-[#F4F4F5]">{pl.title}</p>
                        <p className="text-[11px] text-[#71717A] truncate">
                          {pl.tracks.length} tracks · Saved
                        </p>
                      </div>
                    )}
                  </button>
                ))}

                {editablePlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    title={pl.title}
                    onClick={() => {
                      setActivePlaylistId(pl.id);
                      setView('playlist');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center ${
                      leftCollapsed ? 'justify-center px-1.5' : 'gap-2.5 px-2.5'
                    } py-2 rounded-lg text-left transition-colors cursor-pointer ${
                      view === 'playlist' && activePlaylistId === pl.id
                        ? 'bg-white/[0.1] text-white'
                        : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <CoverArt
                      src={pl.coverUrl}
                      title={pl.title}
                      type="playlist"
                      alt={pl.title}
                      rounded="md"
                      className="w-9 h-9 shrink-0"
                    />
                    {!leftCollapsed && (
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate text-[#F4F4F5]">{pl.title}</p>
                        <p className="text-[11px] text-[#71717A] truncate">
                          {pl.trackCount} tracks{pl.isCollaborative ? ' · Collab' : ' · Cloud'}
                        </p>
                      </div>
                    )}
                  </button>
                ))}

                {localPlaylists.length === 0 && editablePlaylists.length === 0 && !leftCollapsed && (
                  <p className="px-2 py-2 text-xs text-[#71717A]">
                    No playlists yet. Click + to create one.
                  </p>
                )}
              </div>

              {!user && !leftCollapsed && (
                <div className="px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] space-y-2 mt-2">
                  <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                    Sign in to collaborate live on cloud playlists across devices.
                  </p>
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="w-full py-1.5 px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#F4F4F5] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>

            {!leftCollapsed && publicPlaylists.length > 0 && (
              <div className="space-y-1.5">
                <span className="px-2 text-xs font-semibold text-[#A1A1AA] block">
                  Community Playlists
                </span>
                {publicPlaylists.slice(0, 6).map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setActivePlaylistId(pl.id);
                      setView('playlist');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      view === 'playlist' && activePlaylistId === pl.id
                        ? 'bg-white/[0.1] text-white'
                        : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <ListMusic className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-xs truncate">{pl.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar Footer Settings */}
          <div className="px-2.5 py-2.5 border-t border-white/[0.08] shrink-0">
            <button
              type="button"
              title="Settings & Backup"
              onClick={() => setSettingsOpen(true)}
              className={`group w-full flex items-center ${
                leftCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              } py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap`}
            >
              <span className="flex items-center gap-3">
                <Settings className="w-4 h-4 shrink-0 transition-transform duration-300 group-hover:rotate-90" />
                {!leftCollapsed && <span>Settings &amp; Backup</span>}
              </span>
            </button>
          </div>
        </aside>

        {/* Column 2: Center Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#030406]/42 rounded-xl border border-white/[0.09] overflow-hidden">
          {/* Top Bar (3-zone contract) */}
          <header className="h-16 shrink-0 px-4 md:px-6 border-b border-white/[0.08] bg-[#020305]/62 backdrop-blur-md flex items-center justify-between gap-4 md:gap-8">
            {/* Zone 1: Brand mark on mobile + Search Bar */}
            <div className="flex items-center gap-2.5 flex-1 max-w-md min-w-0">
              <button
                type="button"
                onClick={() => setView('discover')}
                aria-label="Sonora Home"
                className="md:hidden p-1 rounded-lg shrink-0 cursor-pointer"
              >
                <SonoraLogo isPlaying={isPlaying} size="sm" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSelectedArtist('');
                  setView('browse');
                  if (searchInput.trim().length >= 2) {
                    void runGlobalMusicSearch(searchInput);
                  }
                  void runBrowseQuery({ q: searchInput, artist: '' });
                }}
                className="relative flex-1 min-w-0"
              >
                <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (view !== 'browse' && e.target.value.trim().length >= 2) {
                      setView('browse');
                    }
                  }}
                  placeholder="Search any singer, song, or album... (/)"
                  className="w-full pl-10 pr-8 py-2 bg-[#07080B]/60 border border-white/[0.1] rounded-full text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:bg-[#0D1016]/80 focus:border-[#22D3EE]/70 transition-colors"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchInput('');
                      setGlobalSearchResult(null);
                      setGlobalSearchError(null);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#A1A1AA] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            </div>

            {/* Zone 2: Concise single-line nav links */}
            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#A1A1AA]">
              <button
                type="button"
                onClick={() => setView('discover')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'discover' ? 'text-white' : 'hover:text-white'
                }`}
              >
                Daily Mix
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedEra('2026');
                  setView('browse');
                }}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Latest Releases
              </button>
              <button
                type="button"
                onClick={() => setView('youtube')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'youtube' ? 'text-[#1DB954]' : 'hover:text-white'
                }`}
              >
                YouTube Audio
              </button>
              <button
                type="button"
                onClick={() => toggleRightPanelMode('equalizer')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightPanelOpen && rightPanelMode === 'equalizer'
                    ? 'text-[#1DB954]'
                    : 'hover:text-white'
                }`}
              >
                Equalizer
              </button>
              <button
                type="button"
                onClick={() => toggleRightPanelMode('lyrics')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  rightPanelOpen && rightPanelMode === 'lyrics'
                    ? 'text-[#1DB954]'
                    : 'hover:text-white'
                }`}
              >
                Lyrics
              </button>
            </nav>

            {/* Zone 3: Catalog Counter, Settings, Panel Expand & Account */}
            <div className="flex items-center gap-2 shrink-0">
              <CatalogHeaderPill onClick={() => setCatalogBuilderOpen(true)} />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                title="Settings & Backup"
                aria-label="Open Settings"
                className="group p-2 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] hover:border-[#22D3EE]/45 text-[#A1A1AA] hover:text-[#22D3EE] transition-all cursor-pointer"
              >
                <Settings className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
              </button>

              <button
                type="button"
                onClick={() => void toggleAppFullscreen()}
                title={isAppFullscreen ? 'Exit full screen' : 'Full screen'}
                aria-label={isAppFullscreen ? 'Exit full screen' : 'Enter full screen'}
                aria-pressed={isAppFullscreen}
                className={`group p-2 rounded-full border transition-all cursor-pointer ${
                  isAppFullscreen
                    ? 'bg-[#1DB954]/15 border-[#22D3EE]/50 sonora-cosmic-icon'
                    : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.09] hover:border-[#22D3EE]/45 text-[#A1A1AA] hover:text-[#22D3EE]'
                }`}
              >
                {isAppFullscreen ? (
                  <Minimize2 className="w-4 h-4 transition-transform duration-200 group-hover:scale-90" />
                ) : (
                  <Maximize2 className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
                )}
              </button>

              {!rightPanelOpen && (
                <button
                  type="button"
                  onClick={() => openRightPanelMode('now-playing')}
                  title="Show Now Playing panel"
                  aria-label="Show Now Playing panel"
                  className="hidden xl:inline-flex p-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
                >
                  <PanelRightOpen className="w-4 h-4" />
                </button>
              )}

              {user ? (
                <div className="flex items-center gap-2">
                  <CoverArt
                    src={user.photoURL}
                    title={user.displayName || 'User'}
                    type="artist"
                    alt={user.displayName || 'User'}
                    rounded="full"
                    className="w-8 h-8 border border-white/10 shrink-0"
                  />
                  <span className="hidden sm:inline text-sm font-medium text-[#E4E4E7] max-w-[110px] truncate">
                    {user.displayName}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title="Sign out"
                    aria-label="Sign out"
                    className="p-2 rounded-full text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="px-4 py-2 rounded-full bg-[#1DB954] text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#1ED760] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
              )}
            </div>
          </header>

          {/* Scrollable Center Viewport */}
          <main className="flex-1 overflow-y-auto px-4 md:px-7 py-6">
            {view === 'discover' && (
              <div className="max-w-6xl mx-auto space-y-10 pb-8">
                {/* Greeting + 2x3 Quick Picks Grid */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5] tracking-tight">
                      {getTimeGreeting()}
                    </h1>
                    <CatalogStatsHeroNote
                      fallbackTotal={pipelineStatus?.totalTracks || 0}
                      onOpenBuilder={() => setCatalogBuilderOpen(true)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {/* Liked Songs Quick Tile */}
                    <button
                      type="button"
                      onClick={() => {
                        if (likedTracks[0]) void playTrack(likedTracks[0], likedTracks);
                        else setView('liked');
                      }}
                      className="group flex items-center justify-between gap-3 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/40 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(29,185,84,0.14)] rounded-lg overflow-hidden pr-3 transition-all duration-200 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 bg-gradient-to-br from-[#1DB954] via-[#14B8A6] to-[#22D3EE] sonora-cosmic-flow flex items-center justify-center shrink-0">
                          <Heart className="w-5 h-5 text-[#09090B] fill-current transition-transform duration-300 group-hover:scale-110" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F4F4F5] truncate">Liked Songs</p>
                          <p className="text-xs text-[#A1A1AA] font-mono">{likedTracks.length} tracks</p>
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </button>

                    {/* Daily Custom Mixes Quick Tiles */}
                    {(recommendations?.dailyPlaylists || []).slice(0, 3).map((mix) => (
                      <button
                        key={`quick-${mix.id}`}
                        type="button"
                        onClick={() => {
                          if (mix.tracks[0]) void playTrack(mix.tracks[0], mix.tracks);
                        }}
                        className="group flex items-center justify-between gap-3 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(34,211,238,0.12)] rounded-lg overflow-hidden pr-3 transition-all duration-200 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CoverArt
                            src={mix.coverUrl}
                            title={mix.title}
                            type="playlist"
                            alt={mix.title}
                            rounded="none"
                            className="w-14 h-14 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F4F4F5] truncate">{mix.title}</p>
                            <p className="text-xs text-[#A1A1AA] truncate">{mix.focusGenre}</p>
                          </div>
                        </div>
                        <span className="w-9 h-9 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </button>
                    ))}

                    {/* Offline Vault Quick Tile */}
                    <button
                      type="button"
                      onClick={() => setView('offline')}
                      className="group flex items-center justify-between gap-3 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(34,211,238,0.12)] rounded-lg overflow-hidden pr-3 transition-all duration-200 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 bg-white/[0.05] flex items-center justify-center shrink-0">
                          <HardDrive className="w-5 h-5 sonora-cosmic-icon transition-transform duration-300 group-hover:scale-110" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F4F4F5] truncate">Offline Vault</p>
                          <p className="text-xs text-[#A1A1AA] font-mono">{offlineRecords.length} saved</p>
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </button>

                    {/* Latest Releases Quick Tile — Cosmic Aurora Gradient + Color-Shifting Sparkles Icon */}
                    <button
                      type="button"
                      onClick={() => {
                        if (latestTracks[0]) void playTrack(latestTracks[0], latestTracks);
                      }}
                      className="group flex items-center justify-between gap-3 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/40 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(29,185,84,0.16)] rounded-lg overflow-hidden pr-3 transition-all duration-200 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 bg-gradient-to-br from-[#0F3D2A]/75 via-[#0B2D36]/75 to-[#2D2007]/65 sonora-cosmic-flow flex items-center justify-center shrink-0">
                          <Sparkles
                            className="w-5 h-5 sonora-cosmic-icon transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110"
                            strokeWidth={1.6}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F4F4F5] truncate">Latest Drops</p>
                          <p className="text-xs text-[#A1A1AA] truncate">Auto-updated daily</p>
                        </div>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </button>
                  </div>
                </section>

                {/* Regional & Trending Catalog Collections */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold font-display text-[#F4F4F5]">
                      Explore Collections
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All');
                        setView('browse');
                      }}
                      className="text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
                    >
                      Browse full catalog
                    </button>
                  </div>
                  <ExploreCollectionsGrid
                    onSelectCollection={(cat) => {
                      setSearchInput('');
                      setSelectedArtist('');
                      setSelectedGenre('All');
                      setSelectedMood('All');
                      setSelectedEra('All');
                      setSelectedCategory(cat);
                      setView('browse');
                    }}
                  />
                </section>

                {/* Studio Editorial Hero Banner */}
                <section className="relative rounded-2xl overflow-hidden border border-white/[0.1] bg-[#07080B]/55 bg-gradient-to-br from-[#0F241B]/55 via-[#06070A]/45 to-[#092129]/50 sonora-cosmic-flow min-h-[220px] flex items-end">
                  {!heroBannerFailed && (
                    <img
                      src={heroStudioConsoleImg}
                      alt="Sonora listening studio"
                      loading="lazy"
                      decoding="async"
                      onError={() => setHeroBannerFailed(true)}
                      className="absolute inset-0 w-full h-full object-cover opacity-40"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#000000]/80 via-[#040507]/50 to-[#000000]/15" />

                  <div className="relative z-10 w-full p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex items-center gap-2 text-xs text-[#D4D4D8]">
                        <span>Daily Personalized Edition</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {recommendations?.date || new Date().toISOString().slice(0, 10)}
                        </span>
                      </div>
                      <h2 className="text-2xl md:text-3xl font-bold font-display text-white tracking-tight text-balance">
                        Full-length streaming tuned to your taste
                      </h2>
                      <p className="text-sm text-[#D4D4D8] leading-relaxed">
                        Fresh releases are tagged automatically every day. Shape sound with the 5-band equalizer, sing along in Theater Mode, or build playlists with friends.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      {recommendations?.dailyPlaylists[0]?.tracks[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            void playTrack(
                              recommendations.dailyPlaylists[0].tracks[0],
                              recommendations.dailyPlaylists[0].tracks,
                            )
                          }
                          className="px-5 py-2.5 rounded-full bg-[#1DB954] text-[#09090B] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#1ED760] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          Play Daily Mix
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSyncCatalog}
                        disabled={syncingCatalog}
                        className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className={`w-4 h-4 ${syncingCatalog ? 'animate-spin' : ''}`} />
                        {syncingCatalog ? 'Syncing...' : 'Sync Releases'}
                      </button>
                    </div>
                  </div>
                </section>

                {/* Daily Personalized Custom Playlists + Taste Profile Tuner */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold font-display text-[#F4F4F5]">
                        Made For You
                      </h2>
                      <p className="text-xs text-[#A1A1AA] mt-0.5">
                        Generated from {localHistory.length} played tracks · Genres:{' '}
                        {(recommendations?.profileSummary.topGenres || favoriteGenres).join(', ')} · Moods:{' '}
                        {(recommendations?.profileSummary.topMoods || favoriteMoods).join(', ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingTaste((v) => !v)}
                      className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#E4E4E7] cursor-pointer whitespace-nowrap"
                    >
                      {editingTaste ? 'Done Tuning' : 'Tune Taste Profile'}
                    </button>
                  </div>

                  {editingTaste && (
                    <div className="p-4 rounded-xl bg-[#07080B]/55 border border-white/[0.09] space-y-4">
                      <div className="space-y-2">
                        <span className="text-xs font-medium text-[#A1A1AA] block">Favorite Genres</span>
                        <div className="flex flex-wrap gap-1.5">
                          {GENRES.filter((g) => g !== 'All').map((g) => {
                            const active = favoriteGenres.includes(g);
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => toggleTasteGenre(g)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#1DB954] text-[#09090B]'
                                    : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white'
                                }`}
                              >
                                {g}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <span className="text-xs font-medium text-[#A1A1AA] block">Preferred Moods</span>
                        <div className="flex flex-wrap gap-1.5">
                          {MOODS.filter((m) => m !== 'All').map((m) => {
                            const active = favoriteMoods.includes(m);
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => toggleTasteMood(m)}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#1DB954] text-[#09090B]'
                                    : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white'
                                }`}
                              >
                                {m}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {loadingRecs && !recommendations ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-52 rounded-xl bg-white/[0.04] animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {(recommendations?.dailyPlaylists || []).map((mix) => (
                        <div
                          key={mix.id}
                          className="group bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-4 flex flex-col justify-between gap-4 transition-all duration-200"
                        >
                          <div className="flex items-start gap-4">
                            <div className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0">
                              <CoverArt
                                src={mix.coverUrl}
                                title={mix.title}
                                type="playlist"
                                alt={mix.title}
                                rounded="lg"
                                className="w-full h-full"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (mix.tracks[0]) void playTrack(mix.tracks[0], mix.tracks);
                                }}
                                aria-label={`Play ${mix.title}`}
                                className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                              >
                                <span className="w-10 h-10 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center">
                                  <Play className="w-4 h-4 fill-current ml-0.5" />
                                </span>
                              </button>
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="text-xs text-[#1ED760] font-medium">
                                {mix.focusGenre} · {mix.focusMood}
                              </p>
                              <h3 className="text-base font-semibold font-display text-[#F4F4F5] truncate">
                                {mix.title}
                              </h3>
                              <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                                {mix.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs">
                            <span className="font-mono text-[#A1A1AA]">{mix.tracks.length} tracks</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleSaveDailyMix(mix)}
                                className="px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#E4E4E7] cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (mix.tracks[0]) void playTrack(mix.tracks[0], mix.tracks);
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-[#1DB954] text-[#09090B] font-semibold hover:bg-[#1ED760] cursor-pointer"
                              >
                                Play
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Artist Spotlight Shelf */}
                {artistSpotlights.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold font-display text-[#F4F4F5]">
                          Artist Spotlight
                        </h2>
                        <p className="text-xs text-[#A1A1AA] mt-0.5">
                          Explore featured singers and click any artist to open their full discography
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setView('browse')}
                        className="text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
                      >
                        Show all
                      </button>
                    </div>

                    <div className="flex gap-4 overflow-x-auto pb-2">
                      {artistSpotlights.map((artist) => (
                        <div
                          key={artist.name}
                          className="group w-40 shrink-0 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-3.5 transition-all duration-200 space-y-3"
                        >
                          <div className="relative aspect-square rounded-full overflow-hidden bg-white/[0.06] shadow-lg">
                            <CoverArt
                              src={artist.artworkUrl}
                              title={artist.name}
                              type="artist"
                              alt={artist.name}
                              rounded="full"
                              className="w-full h-full"
                            />
                            <button
                              type="button"
                              onClick={() => void playTrack(artist.topTrack, latestTracks)}
                              aria-label={`Play ${artist.name}`}
                              className="absolute right-2 bottom-2 w-10 h-10 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenArtist(artist.name)}
                            className="w-full text-left space-y-0.5 cursor-pointer"
                          >
                            <p className="text-sm font-semibold text-[#F4F4F5] truncate group-hover:underline">
                              {artist.name}
                            </p>
                            <p className="text-xs text-[#A1A1AA] truncate">
                              {artist.genre} · <span className="font-mono">{artist.trackCount}</span> tracks
                            </p>
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Album & Release Spotlight Shelf */}
                {albumSpotlights.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold font-display text-[#F4F4F5]">
                          Album & Release Spotlight
                        </h2>
                        <p className="text-xs text-[#A1A1AA] mt-0.5">
                          Recent records and full-length studio releases ready to stream
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-4 overflow-x-auto pb-2">
                      {albumSpotlights.map((item) => (
                        <div
                          key={`${item.album}-${item.artist}`}
                          className="group w-44 shrink-0 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-3.5 transition-all duration-200 space-y-3"
                        >
                          <div className="relative aspect-square rounded-lg overflow-hidden bg-white/[0.06] shadow-lg">
                            <CoverArt
                              src={item.artworkUrl}
                              title={item.album}
                              type="album"
                              alt={item.album}
                              rounded="lg"
                              className="w-full h-full"
                            />
                            <button
                              type="button"
                              onClick={() => void playTrack(item.tracks[0], item.tracks)}
                              aria-label={`Play ${item.album}`}
                              className="absolute right-2 bottom-2 w-10 h-10 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </button>
                          </div>

                          <div className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => void playTrack(item.tracks[0], item.tracks)}
                              className="text-left text-sm font-semibold text-[#F4F4F5] truncate block max-w-full hover:underline cursor-pointer"
                            >
                              {item.album}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenArtist(item.artist)}
                              className="text-left text-xs text-[#A1A1AA] hover:text-white truncate block max-w-full cursor-pointer"
                            >
                              {item.artist} · <span className="font-mono">{item.releaseYear}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Recommended For You Today */}
                {recommendations && recommendations.suggestedTracks.length > 0 && (
                  <section className="space-y-3">
                    <div>
                      <h2 className="text-xl font-bold font-display text-[#F4F4F5]">
                        Recommended Tracks For You
                      </h2>
                      <p className="text-xs text-[#A1A1AA] mt-0.5">
                        Ranked daily by your listening history, favorite genres, and moods
                      </p>
                    </div>

                    <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
                      {recommendations.suggestedTracks.slice(0, 8).map((item, idx) => (
                        <div key={item.track.id} className="pt-1">
                          <TrackRow
                            track={item.track}
                            index={idx}
                            isCurrent={currentTrack?.id === item.track.id}
                            isPlaying={isPlaying}
                            isOffline={offlineTrackIds.has(item.track.id)}
                            isDownloading={downloadingIds.has(item.track.id)}
                            isLiked={likedTrackIds.has(item.track.id)}
                            addedByName={item.reason}
                            onPlay={(t) =>
                              void playTrack(
                                t,
                                recommendations.suggestedTracks.map((s) => s.track),
                              )
                            }
                            onToggleLike={handleToggleLike}
                            onAddToQueue={handleAddToQueue}
                            onToggleOffline={(t) => void handleToggleOffline(t)}
                            onAddToPlaylist={(t) => setAddTargetTrack(t)}
                            onArtistClick={handleOpenArtist}
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Automatic Latest Releases Feed */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold font-display text-[#F4F4F5]">
                        Latest Releases
                      </h2>
                      <p className="text-xs text-[#A1A1AA] mt-0.5">
                        Automatically ingested daily · Showing{' '}
                        <span className="font-mono">{latestTracks.length}</span> of{' '}
                        <span className="font-mono">{latestTotal || latestTracks.length}</span> full-length tracks
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEra('All');
                        setView('browse');
                      }}
                      className="text-xs font-medium text-[#1DB954] hover:underline cursor-pointer"
                    >
                      Browse all genres & eras
                    </button>
                  </div>

                  {loadingLatest ? (
                    <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#A1A1AA]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#1DB954]" />
                      Loading latest releases...
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
                        {latestTracks.map((track, idx) => (
                          <div key={track.id} className="pt-1">
                            <TrackRow
                              track={track}
                              index={idx}
                              isCurrent={currentTrack?.id === track.id}
                              isPlaying={isPlaying}
                              isOffline={offlineTrackIds.has(track.id)}
                              isDownloading={downloadingIds.has(track.id)}
                              isLiked={likedTrackIds.has(track.id)}
                              onPlay={(t) => void playTrack(t, latestTracks)}
                              onToggleLike={handleToggleLike}
                              onAddToQueue={handleAddToQueue}
                              onToggleOffline={(t) => void handleToggleOffline(t)}
                              onAddToPlaylist={(t) => setAddTargetTrack(t)}
                              onArtistClick={handleOpenArtist}
                            />
                          </div>
                        ))}
                      </div>

                      <InfiniteScrollFooter
                        hasMore={latestTracks.length < latestTotal}
                        loading={loadingMoreLatest}
                        remaining={Math.max(0, latestTotal - latestTracks.length)}
                        onLoadMore={() => void loadMoreLatest()}
                      />
                    </div>
                  )}
                </section>
              </div>
            )}

            {view === 'browse' && (
              <div className="max-w-6xl mx-auto space-y-6 pb-8">
                {/* Real-Time Global Music Search Header */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="space-y-1">
                      <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5]">
                        Search Global Music
                      </h1>
                      <p className="text-sm text-[#A1A1AA]">
                        Search any artist, full-length song, or album worldwide with instant playback and Autoplay Radio
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={toggleAutoplayRadio}
                      className={`px-3.5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        autoplayRadio
                          ? 'bg-[#1DB954]/15 text-[#1ED760] border border-[#1DB954]/35 hover:border-[#22D3EE]/50'
                          : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white border border-white/[0.08]'
                      }`}
                    >
                      <span className="relative inline-flex items-center justify-center">
                        {isPlaying && autoplayRadio && (
                          <span
                            aria-hidden="true"
                            className="sonora-radio-ping pointer-events-none absolute -inset-1 rounded-full border border-[#22D3EE]/75"
                          />
                        )}
                        <Radio className={`w-3.5 h-3.5 ${autoplayRadio ? 'sonora-cosmic-icon' : ''}`} />
                      </span>
                      <MiniSoundwave active={isPlaying && autoplayRadio} />
                      <span>Autoplay Radio: {autoplayRadio ? 'On' : 'Off'}</span>
                    </button>
                  </div>

                  {/* Dedicated Real-Time Global Search Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (searchInput.trim().length >= 2) {
                        void runGlobalMusicSearch(searchInput);
                      }
                      void runBrowseQuery({ q: searchInput, artist: '' });
                    }}
                    className="flex items-center gap-2.5"
                  >
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-4 h-4 text-[#A1A1AA] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => {
                          setSelectedArtist('');
                          setSearchInput(e.target.value);
                        }}
                        placeholder="Search any singer, song, or album (e.g. Karan Aujla, Arijit Singh, The Weeknd)..."
                        className="w-full pl-11 pr-10 py-3 bg-[#07080B]/55 border border-white/[0.1] rounded-xl text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:bg-[#0D1016]/75 focus:border-[#22D3EE]/70 transition-colors"
                      />
                      {searchInput && (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onClick={() => {
                            setSearchInput('');
                            setGlobalSearchResult(null);
                            setGlobalSearchError(null);
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={searchingGlobal || searchInput.trim().length < 2}
                      className="px-5 py-3 rounded-xl bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {searchingGlobal ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      Search
                    </button>
                  </form>

                  {/* Quick Trending Artist Prompts when query is empty */}
                  {searchInput.trim().length < 2 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[#71717A]">Try searching:</span>
                      {[
                        'Karan Aujla',
                        'Cheema Y',
                        'Navaan Sandhu',
                        'Diljit Dosanjh',
                        'Shubh',
                        'Arijit Singh',
                        'Kishore Kumar',
                        'The Weeknd',
                      ].map((artistHint) => (
                        <button
                          key={artistHint}
                          type="button"
                          onClick={() => setSearchInput(artistHint)}
                          className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs text-[#E4E4E7] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {artistHint}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Global Search Results: Top Result + Songs + Playlists/Albums */}
                {searchInput.trim().length >= 2 && (
                  <section className="space-y-6">
                    {searchingGlobal ? (
                      <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-[#A1A1AA] bg-[#07080B]/55 border border-white/[0.09] rounded-xl">
                        <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
                        Searching global music streams for &ldquo;{searchInput.trim()}&rdquo;...
                      </div>
                    ) : globalSearchError ? (
                      <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300">
                        {globalSearchError}
                      </div>
                    ) : globalSearchResult && globalSearchResult.songs.length > 0 ? (
                      <div className="space-y-6">
                        {/* Top Result + Top 4 Songs 2-column showcase */}
                        {globalSearchResult.topResult?.track && (
                          <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-5">
                            {/* Top Result Card */}
                            <div className="space-y-2.5">
                              <h2 className="text-base font-bold font-display text-[#F4F4F5]">
                                Top Result
                              </h2>
                              <div className="group bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 rounded-xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 h-[calc(100%-2rem)]">
                                <div className="space-y-4">
                                  <CoverArt
                                    src={globalSearchResult.topResult.track.artworkUrl}
                                    title={globalSearchResult.topResult.track.title}
                                    type="track"
                                    alt={globalSearchResult.topResult.track.title}
                                    rounded="lg"
                                    className="w-24 h-24 shadow-lg"
                                  />
                                  <div className="space-y-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (globalSearchResult.topResult?.track) {
                                          void playTrack(
                                            globalSearchResult.topResult.track,
                                            globalSearchResult.songs,
                                          );
                                        }
                                      }}
                                      className="text-left text-xl font-bold font-display text-[#F4F4F5] hover:underline line-clamp-2 cursor-pointer"
                                    >
                                      {globalSearchResult.topResult.track.title}
                                    </button>
                                    <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleOpenArtist(
                                            globalSearchResult.topResult?.track?.artist || '',
                                          )
                                        }
                                        className="font-medium text-[#E4E4E7] hover:text-white hover:underline cursor-pointer truncate"
                                      >
                                        {globalSearchResult.topResult.track.artist}
                                      </button>
                                      <span>·</span>
                                      <span className="font-mono tabular-nums">
                                        {formatDuration(globalSearchResult.topResult.track.durationMs)}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleOpenArtist(
                                        globalSearchResult.topResult?.track?.artist || '',
                                      )
                                    }
                                    className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    View Artist
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (globalSearchResult.topResult?.track) {
                                        void playTrack(
                                          globalSearchResult.topResult.track,
                                          globalSearchResult.songs,
                                        );
                                      }
                                    }}
                                    aria-label="Play top result"
                                    className="w-11 h-11 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer shrink-0"
                                  >
                                    <Play className="w-5 h-5 fill-current ml-0.5" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Quick Top Songs */}
                            <div className="space-y-2.5 min-w-0">
                              <div className="flex items-center justify-between">
                                <h2 className="text-base font-bold font-display text-[#F4F4F5]">
                                  Songs
                                </h2>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void playTrack(globalSearchResult.songs[0], globalSearchResult.songs)
                                  }
                                  className="text-xs font-semibold text-[#1DB954] hover:underline cursor-pointer whitespace-nowrap"
                                >
                                  Play all ({globalSearchResult.songs.length})
                                </button>
                              </div>
                              <div className="bg-[#07080B]/55 border border-white/[0.09] rounded-xl divide-y divide-white/[0.05] px-2">
                                {globalSearchResult.songs.slice(0, 4).map((track, idx) => (
                                  <div key={track.id} className="py-0.5">
                                    <TrackRow
                                      track={track}
                                      index={idx}
                                      isCurrent={currentTrack?.id === track.id}
                                      isPlaying={isPlaying}
                                      isOffline={false}
                                      isDownloading={false}
                                      isLiked={likedTrackIds.has(track.id)}
                                      hideOfflineAction={true}
                                      onPlay={(t) => void playTrack(t, globalSearchResult.songs)}
                                      onToggleLike={handleToggleLike}
                                      onAddToQueue={handleAddToQueue}
                                      onToggleOffline={() => {}}
                                      onAddToPlaylist={(t) => setAddTargetTrack(t)}
                                      onArtistClick={(artist) => void handleOpenArtist(artist)}
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Remaining Full-Length Songs List */}
                        {globalSearchRestSongs.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="text-sm font-semibold font-display text-[#E4E4E7]">
                                More Songs ·{' '}
                                <span className="font-mono text-[#A1A1AA] tabular-nums">
                                  {globalSearchResult.songs.length}
                                </span>{' '}
                                full-length results
                              </h3>
                            </div>
                            <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
                              {globalSearchSongsPagination.visibleItems.map((track, idx) => (
                                <div key={track.id} className="pt-1">
                                  <TrackRow
                                    track={track}
                                    index={idx + 4}
                                    isCurrent={currentTrack?.id === track.id}
                                    isPlaying={isPlaying}
                                    isOffline={false}
                                    isDownloading={false}
                                    isLiked={likedTrackIds.has(track.id)}
                                    hideOfflineAction={true}
                                    onPlay={(t) => void playTrack(t, globalSearchResult.songs)}
                                    onToggleLike={handleToggleLike}
                                    onAddToQueue={handleAddToQueue}
                                    onToggleOffline={() => {}}
                                    onAddToPlaylist={(t) => setAddTargetTrack(t)}
                                    onArtistClick={(artist) => void handleOpenArtist(artist)}
                                  />
                                </div>
                              ))}
                            </div>
                            <InfiniteScrollFooter
                              hasMore={globalSearchSongsPagination.hasMore}
                              remaining={globalSearchSongsPagination.remaining}
                              onLoadMore={globalSearchSongsPagination.loadMore}
                              sentinelRef={globalSearchSongsPagination.sentinelRef}
                            />
                          </div>
                        )}

                        {/* Playlists & Albums from Global Search */}
                        {globalSearchResult.playlists.length > 0 && (
                          <div className="space-y-3 pt-2">
                            <div className="flex items-center justify-between">
                              <h3 className="text-base font-bold font-display text-[#F4F4F5]">
                                Albums &amp; Playlists
                              </h3>
                              <span className="text-xs text-[#A1A1AA]">
                                Click any card to stream full album
                              </span>
                            </div>
                            <div className="flex gap-4 overflow-x-auto pb-2">
                              {globalSearchResult.playlists.map((pl) => {
                                const isPlLoading = loadingGlobalPlaylistId === pl.id;
                                return (
                                  <button
                                    key={pl.id}
                                    type="button"
                                    disabled={isPlLoading}
                                    onClick={() => void handlePlayGlobalPlaylist(pl)}
                                    className="group w-44 shrink-0 bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-3 text-left transition-all duration-200 space-y-2.5 cursor-pointer"
                                  >
                                    <div className="relative aspect-square rounded-lg overflow-hidden bg-white/[0.06]">
                                      <CoverArt
                                        src={pl.artworkUrl}
                                        title={pl.title}
                                        type="album"
                                        alt={pl.title}
                                        rounded="lg"
                                        className="w-full h-full"
                                      />
                                      <span
                                        className={`absolute right-2 bottom-2 w-10 h-10 rounded-full bg-[#1DB954] text-[#09090B] flex items-center justify-center shadow-xl transition-all duration-200 ${
                                          isPlLoading
                                            ? 'opacity-100 translate-y-0'
                                            : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
                                        }`}
                                      >
                                        {isPlLoading ? (
                                          <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                          <Play className="w-4 h-4 fill-current ml-0.5" />
                                        )}
                                      </span>
                                    </div>
                                    <div className="space-y-0.5 min-w-0">
                                      <p className="text-xs font-semibold text-[#F4F4F5] truncate group-hover:underline">
                                        {pl.title}
                                      </p>
                                      <p className="text-[11px] text-[#A1A1AA] truncate tabular-nums">
                                        {pl.artist}
                                        {pl.trackCount > 0 ? ` · ${pl.trackCount} tracks` : ''}
                                      </p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : globalSearchResult ? (
                      <div className="py-10 text-center border border-dashed border-white/10 rounded-xl space-y-1">
                        <p className="text-sm font-medium text-[#E4E4E7]">
                          No global tracks matched &ldquo;{searchInput.trim()}&rdquo;
                        </p>
                        <p className="text-xs text-[#A1A1AA]">
                          Try a different artist, song title, or browse by genre and mood below.
                        </p>
                      </div>
                    ) : null}
                  </section>
                )}

                {/* Filter Controls & Live 100k+ IndexedDB Breakdown */}
                <div className="bg-[#07080B]/55 border border-white/[0.09] rounded-xl p-4 space-y-4">
                  <CatalogCategoryFilterChips
                    selectedCategory={selectedCategory}
                    onSelectCategory={(cat) => {
                      setSelectedArtist('');
                      setSelectedCategory(cat);
                    }}
                    onOpenBuilder={() => setCatalogBuilderOpen(true)}
                    elapsedMs={idbQueryElapsedMs}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A1A1AA]">
                      Genres, Moods &amp; Eras
                    </span>
                    {(selectedCategory !== 'All' ||
                      selectedGenre !== 'All' ||
                      selectedMood !== 'All' ||
                      selectedEra !== 'All' ||
                      selectedArtist) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All');
                          setSelectedGenre('All');
                          setSelectedMood('All');
                          setSelectedEra('All');
                          setSelectedArtist('');
                        }}
                        className="text-xs text-[#1DB954] hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#A1A1AA] block">Genres</span>
                    <div className="flex flex-wrap gap-1.5">
                      {GENRES.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            setSelectedArtist('');
                            setSelectedGenre(g);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            selectedGenre === g
                              ? 'bg-[#1DB954] text-[#09090B]'
                              : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white hover:bg-white/[0.1]'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#A1A1AA] block">Moods</span>
                    <div className="flex flex-wrap gap-1.5">
                      {MOODS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setSelectedArtist('');
                            setSelectedMood(m);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            selectedMood === m
                              ? 'bg-[#1DB954] text-[#09090B]'
                              : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white hover:bg-white/[0.1]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-[#A1A1AA] block">Release Date</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ERAS.map((era) => (
                        <button
                          key={era}
                          type="button"
                          onClick={() => {
                            setSelectedArtist('');
                            setSelectedEra(era);
                          }}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            selectedEra === era
                              ? 'bg-[#1DB954] text-[#09090B]'
                              : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white hover:bg-white/[0.1]'
                          }`}
                        >
                          {era === 'All' ? 'All Dates' : era}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Punjabi & Hindi Artist Quick-Buttons */}
                  <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#A1A1AA]">
                        Punjabi Stars Quick-Filter
                      </span>
                      {(selectedArtist || searchInput.trim()) && (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              void handleOpenArtist(selectedArtist || searchInput.trim())
                            }
                            className="text-xs text-[#E4E4E7] hover:text-white hover:underline cursor-pointer"
                          >
                            Open {selectedArtist || searchInput.trim()} Profile
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedArtist('');
                              setSearchInput('');
                            }}
                            className="text-xs text-[#1DB954] hover:underline cursor-pointer"
                          >
                            Clear filter
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PUNJABI_ARTIST_PILLS.map((singer) => {
                        const isActive =
                          selectedArtist === singer ||
                          searchInput.trim().toLowerCase() === singer.toLowerCase();
                        return (
                          <button
                            key={singer}
                            type="button"
                            onClick={() => {
                              setSelectedArtist('');
                              setSelectedCategory('Punjabi');
                              setSearchInput(singer);
                            }}
                            className={`px-3 py-1 rounded-full text-xs transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'bg-[#1DB954] text-[#09090B] font-semibold'
                                : 'bg-white/[0.06] text-[#E4E4E7] hover:bg-white/[0.12]'
                            }`}
                          >
                            {singer}
                          </button>
                        );
                      })}
                    </div>

                    <span className="text-xs font-medium text-[#A1A1AA] block pt-1">
                      Old Hindi Melodies &amp; Trending Hindi Quick-Filter
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {HINDI_ARTIST_PILLS.map((singer) => {
                        const isActive =
                          selectedArtist === singer ||
                          searchInput.trim().toLowerCase() === singer.toLowerCase();
                        return (
                          <button
                            key={singer}
                            type="button"
                            onClick={() => {
                              setSelectedArtist('');
                              setSelectedCategory('All');
                              setSearchInput(singer);
                            }}
                            className={`px-3 py-1 rounded-full text-xs transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'bg-[#1DB954] text-[#09090B] font-semibold'
                                : 'bg-white/[0.06] text-[#E4E4E7] hover:bg-white/[0.12]'
                            }`}
                          >
                            {singer}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {loadingBrowse ? (
                  <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#A1A1AA]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#1DB954]" />
                    Searching IndexedDB catalog...
                  </div>
                ) : browseTracks.length === 0 ? (
                  <div className="py-16 text-center border border-dashed border-white/10 rounded-xl space-y-3">
                    <p className="text-sm font-medium text-[#E4E4E7]">
                      No local IndexedDB matches yet for this filter
                    </p>
                    <p className="text-xs text-[#A1A1AA]">
                      Use Catalog Builder to harvest thousands of full-length Punjabi, Old Hindi, Trending Hindi, and Global tracks directly into IndexedDB.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCatalogBuilderOpen(true)}
                      className="px-4 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Open Catalog Builder
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                      <span>
                        Showing <span className="font-mono text-[#F4F4F5]">{browseTracks.length}</span> of{' '}
                        <span className="font-mono text-[#F4F4F5]">
                          {Math.max(browseTracks.length, browseTotal).toLocaleString()}
                        </span>{' '}
                        matching full-length tracks
                      </span>
                    </div>
                    <div className="divide-y divide-white/[0.05] border-t border-white/[0.08]">
                      {browseTracks.map((track, idx) => (
                        <div key={track.id} className="pt-1">
                          <TrackRow
                            track={track}
                            index={idx}
                            isCurrent={currentTrack?.id === track.id}
                            isPlaying={isPlaying}
                            isOffline={offlineTrackIds.has(track.id)}
                            isDownloading={downloadingIds.has(track.id)}
                            isLiked={likedTrackIds.has(track.id)}
                            onPlay={(t) => void playTrack(t, browseTracks)}
                            onToggleLike={handleToggleLike}
                            onAddToQueue={handleAddToQueue}
                            onToggleOffline={(t) => void handleToggleOffline(t)}
                            onAddToPlaylist={(t) => setAddTargetTrack(t)}
                            onArtistClick={handleOpenArtist}
                          />
                        </div>
                      ))}
                    </div>

                    <InfiniteScrollFooter
                      hasMore={browseHasMore || browseTracks.length < browseTotal}
                      loading={loadingMoreBrowse}
                      remaining={Math.max(browseHasMore ? 50 : 0, browseTotal - browseTracks.length)}
                      onLoadMore={() => void loadMoreBrowse()}
                    />
                  </div>
                )}
              </div>
            )}

            {view === 'library' && (
              <div className="max-w-5xl mx-auto space-y-8 pb-8">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
                  <div className="space-y-1">
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5]">
                      Your Library
                    </h1>
                    <p className="text-sm text-[#A1A1AA]">
                      Saved favorites, offline downloads, and collaborative playlists
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="group px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Settings className="w-4 h-4 text-[#1DB954] transition-transform duration-300 group-hover:rotate-90" />
                      Export / Import Backup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) void handleSignIn();
                        else setJoinInviteModal({ open: true });
                      }}
                      className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Users className="w-4 h-4" />
                      Join Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingTrackForNewPlaylist(null);
                        setShowCreateModal(true);
                      }}
                      className="px-4 py-2 rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      + Create Playlist
                    </button>
                  </div>
                </div>

                {/* Quick Collections */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => setView('liked')}
                    className="flex items-center gap-4 p-4 rounded-xl bg-[#07080B]/55 bg-gradient-to-br from-[#1DB954]/20 via-transparent to-[#22D3EE]/10 border border-white/[0.09] hover:border-[#22D3EE]/45 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(29,185,84,0.14)] text-left transition-all duration-200 cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-[#1DB954] via-[#14B8A6] to-[#22D3EE] sonora-cosmic-flow text-[#09090B] flex items-center justify-center shrink-0">
                      <Heart className="w-6 h-6 fill-current" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold font-display text-[#F4F4F5]">Liked Songs</p>
                      <p className="text-xs text-[#A1A1AA] font-mono">{likedTracks.length} saved tracks</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('offline')}
                    className="flex items-center gap-4 p-4 rounded-xl bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/40 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(34,211,238,0.12)] text-left transition-all duration-200 cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                      <HardDrive className="w-6 h-6 sonora-cosmic-icon" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold font-display text-[#F4F4F5]">Offline Vault</p>
                      <p className="text-xs text-[#A1A1AA] font-mono">
                        {offlineRecords.length} tracks · {offlineTotalMb} MB
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('local')}
                    className="flex items-center gap-4 p-4 rounded-xl bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/40 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(29,185,84,0.12)] text-left transition-all duration-200 cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                      <FileAudio className="w-6 h-6 sonora-cosmic-icon" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold font-display text-[#F4F4F5]">Local Files</p>
                      <p className="text-xs text-[#A1A1AA] font-mono">
                        {localAudioRecords.length} tracks · MP3, WAV, M4A
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('youtube')}
                    className="flex items-center gap-4 p-4 rounded-xl bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/40 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(29,185,84,0.12)] text-left transition-all duration-200 cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                      <Radio className="w-6 h-6 sonora-cosmic-icon" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold font-display text-[#F4F4F5]">YouTube Audio</p>
                      <p className="text-xs text-[#A1A1AA] font-mono">
                        {youtubeSavedTracks.length} streamed tracks
                      </p>
                    </div>
                  </button>
                </div>

                {/* Your Playlists */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold font-display text-[#F4F4F5]">Your Playlists</h2>
                  {localPlaylists.length === 0 && editablePlaylists.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-white/10 text-center space-y-3">
                      <p className="text-sm text-[#A1A1AA]">You haven&apos;t created any playlists yet.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingTrackForNewPlaylist(null);
                          setShowCreateModal(true);
                        }}
                        className="px-5 py-2 rounded-full bg-[#1DB954] text-[#09090B] text-xs font-semibold cursor-pointer"
                      >
                        + Create Playlist
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {localPlaylists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setActiveLocalPlaylistId(pl.id);
                            setView('local-playlist');
                          }}
                          className="group bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-3 text-left space-y-2.5 transition-all duration-200 cursor-pointer"
                        >
                          <CoverArt
                            src={pl.coverUrl}
                            title={pl.title}
                            type="playlist"
                            alt={pl.title}
                            rounded="lg"
                            className="w-full aspect-square"
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#F4F4F5] truncate">{pl.title}</p>
                            <p className="text-xs text-[#A1A1AA] truncate">
                              {pl.tracks.length} tracks · Saved locally
                            </p>
                          </div>
                        </button>
                      ))}

                      {editablePlaylists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setActivePlaylistId(pl.id);
                            setView('playlist');
                          }}
                          className="group bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-3 text-left space-y-2.5 transition-all duration-200 cursor-pointer"
                        >
                          <CoverArt
                            src={pl.coverUrl}
                            title={pl.title}
                            type="playlist"
                            alt={pl.title}
                            rounded="lg"
                            className="w-full aspect-square"
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#F4F4F5] truncate">{pl.title}</p>
                            <p className="text-xs text-[#A1A1AA] truncate">
                              {pl.trackCount} tracks{pl.isCollaborative ? ' · Collab' : ' · Cloud'}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* Community Playlists */}
                {publicPlaylists.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="text-lg font-bold font-display text-[#F4F4F5]">Community Playlists</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {publicPlaylists.slice(0, 8).map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setActivePlaylistId(pl.id);
                            setView('playlist');
                          }}
                          className="group bg-[#07080B]/55 hover:bg-[#101218]/70 border border-white/[0.09] hover:border-[#22D3EE]/35 hover:-translate-y-0.5 rounded-xl p-3 text-left space-y-2.5 transition-all duration-200 cursor-pointer"
                        >
                          <CoverArt
                            src={pl.coverUrl}
                            title={pl.title}
                            type="playlist"
                            alt={pl.title}
                            rounded="lg"
                            className="w-full aspect-square"
                          />
                          <div>
                            <p className="text-sm font-semibold text-[#F4F4F5] truncate">{pl.title}</p>
                            <p className="text-xs text-[#A1A1AA] truncate">By {pl.ownerName}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {view === 'liked' && (
              <div className="max-w-5xl mx-auto space-y-6 pb-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
                  <div className="space-y-1">
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5]">
                      Liked Songs
                    </h1>
                    <p className="text-sm text-[#A1A1AA]">
                      <span className="font-mono">{likedTracks.length}</span> favorite full-length tracks saved to your library
                    </p>
                  </div>

                  {likedTracks.length > 0 && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleSaveAllOffline(likedTracks)}
                        className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        Save All Offline
                      </button>
                      <button
                        type="button"
                        onClick={() => void playTrack(likedTracks[0], likedTracks)}
                        className="px-4 py-2 rounded-full bg-[#1DB954] text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#1ED760] cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play Liked
                      </button>
                    </div>
                  )}
                </div>

                {likedTracks.length === 0 ? (
                  <div className="py-16 text-center border border-dashed border-white/10 rounded-xl space-y-3">
                    <Heart className="w-8 h-8 text-[#A1A1AA] mx-auto" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#E4E4E7]">No liked songs yet</p>
                      <p className="text-xs text-[#A1A1AA]">
                        Click the heart icon or press L while listening to collect your favorites here.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setView('browse')}
                      className="px-5 py-2 rounded-full bg-[#1DB954] text-[#09090B] text-xs font-semibold cursor-pointer"
                    >
                      Explore Catalog
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="divide-y divide-white/[0.05]">
                      {likedPagination.visibleItems.map((track, idx) => (
                        <div key={track.id} className="pt-1">
                          <TrackRow
                            track={track}
                            index={idx}
                            isCurrent={currentTrack?.id === track.id}
                            isPlaying={isPlaying}
                            isOffline={offlineTrackIds.has(track.id)}
                            isDownloading={downloadingIds.has(track.id)}
                            isLiked={true}
                            onPlay={(t) => void playTrack(t, likedTracks)}
                            onToggleLike={handleToggleLike}
                            onAddToQueue={handleAddToQueue}
                            onToggleOffline={(t) => void handleToggleOffline(t)}
                            onAddToPlaylist={(t) => setAddTargetTrack(t)}
                            onRemoveFromPlaylist={() => handleToggleLike(track)}
                            removeLabel="Remove from Liked Songs"
                            onArtistClick={handleOpenArtist}
                          />
                        </div>
                      ))}
                    </div>
                    <InfiniteScrollFooter
                      hasMore={likedPagination.hasMore}
                      remaining={likedPagination.remaining}
                      onLoadMore={likedPagination.loadMore}
                      sentinelRef={likedPagination.sentinelRef}
                    />
                  </div>
                )}
              </div>
            )}

            {view === 'offline' && (
              <div className="max-w-5xl mx-auto space-y-6 pb-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
                  <div className="space-y-1">
                    <h1 className="text-2xl md:text-3xl font-bold font-display text-[#F4F4F5]">
                      Offline Listening Vault
                    </h1>
                    <p className="text-sm text-[#A1A1AA]">
                      {offlineRecords.length} tracks cached locally in IndexedDB ·{' '}
                      <span className="font-mono">{offlineTotalMb} MB</span> stored on device
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setOfflineModeOnly((v) => !v)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                        offlineModeOnly
                          ? 'bg-[#1DB954] text-[#09090B]'
                          : 'bg-white/[0.08] text-[#E4E4E7] hover:bg-white/[0.14]'
                      }`}
                    >
                      <WifiOff className="w-4 h-4" />
                      {offlineModeOnly ? 'Offline Mode On' : 'Enable Offline Mode'}
                    </button>

                    {offlineRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const list = offlineRecords.map((r) => r.track);
                          void playTrack(list[0], list);
                        }}
                        className="px-4 py-2 rounded-full bg-white text-[#09090B] text-xs font-semibold inline-flex items-center gap-2 hover:bg-white/90 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play Vault
                      </button>
                    )}
                  </div>
                </div>

                {offlineRecords.length === 0 ? (
                  <div className="py-16 text-center border border-dashed border-white/10 rounded-xl space-y-3">
                    <Download className="w-8 h-8 text-[#A1A1AA] mx-auto" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#E4E4E7]">No offline tracks saved yet</p>
                      <p className="text-xs text-[#A1A1AA]">
                        Click the download icon on any track or playlist to store full-length audio and lyrics locally.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setView('discover')}
                      className="px-5 py-2 rounded-full bg-[#1DB954] text-[#09090B] text-xs font-semibold cursor-pointer"
                    >
                      Browse Latest Releases
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="divide-y divide-white/[0.05]">
                      {offlinePagination.visibleItems.map((rec, idx) => (
                        <div key={rec.id} className="pt-1">
                          <TrackRow
                            track={rec.track}
                            index={idx}
                            isCurrent={currentTrack?.id === rec.track.id}
                            isPlaying={isPlaying}
                            isOffline={true}
                            isDownloading={downloadingIds.has(rec.track.id)}
                            isLiked={likedTrackIds.has(rec.track.id)}
                            addedByName={`${(rec.sizeBytes / (1024 * 1024)).toFixed(1)} MB cached`}
                            onPlay={(t) =>
                              void playTrack(
                                t,
                                offlineRecords.map((r) => r.track),
                              )
                            }
                            onToggleLike={handleToggleLike}
                            onAddToQueue={handleAddToQueue}
                            onToggleOffline={(t) => void handleToggleOffline(t)}
                            onAddToPlaylist={(t) => setAddTargetTrack(t)}
                            onArtistClick={handleOpenArtist}
                          />
                        </div>
                      ))}
                    </div>
                    <InfiniteScrollFooter
                      hasMore={offlinePagination.hasMore}
                      remaining={offlinePagination.remaining}
                      onLoadMore={offlinePagination.loadMore}
                      sentinelRef={offlinePagination.sentinelRef}
                    />
                  </div>
                )}
              </div>
            )}

            {view === 'local' && (
              <LocalFilesView
                records={localAudioRecords}
                importing={importingLocalFiles}
                importProgress={localImportProgress}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                likedTrackIds={likedTrackIds}
                onUploadFiles={handleUploadLocalFiles}
                onPlayTrack={(t, q) => void playTrack(t, q)}
                onShufflePlay={handleShuffleLocalTracks}
                onToggleLike={handleToggleLike}
                onAddToQueue={handleAddToQueue}
                onAddToPlaylist={(t) => setAddTargetTrack(t)}
                onRemoveLocalTrack={handleRemoveLocalTrack}
                onClearAll={handleClearLocalFiles}
                onArtistClick={handleOpenArtist}
              />
            )}

            {view === 'artist' && (
              <ArtistProfileView
                artistName={activeArtistName}
                profile={artistProfile}
                loading={loadingArtist}
                errorMsg={artistError}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                likedTrackIds={likedTrackIds}
                offlineTrackIds={offlineTrackIds}
                downloadingIds={downloadingIds}
                loadingPlaylistId={loadingGlobalPlaylistId}
                onBack={() => setView(previousViewRef.current || 'browse')}
                onPlayTrack={(t, q) => void playTrack(t, q)}
                onShufflePlay={handleShuffleLocalTracks}
                onStartArtistRadio={(seed) => void handleStartRadioFromTrack(seed)}
                onPlayPlaylist={(pl) => void handlePlayGlobalPlaylist(pl)}
                onToggleLike={handleToggleLike}
                onAddToQueue={handleAddToQueue}
                onToggleOffline={(t) => void handleToggleOffline(t)}
                onAddToPlaylist={(t) => setAddTargetTrack(t)}
                onArtistClick={(name) => void handleOpenArtist(name)}
              />
            )}

            {view === 'youtube' && (
              <YouTubeView
                savedTracks={youtubeSavedTracks}
                searchResults={youtubeSearchResults}
                searching={searchingYouTube}
                errorMsg={youtubeError}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                likedTrackIds={likedTrackIds}
                onSearchYouTube={handleSearchYouTube}
                onPlayTrack={(t, q) => void playTrack(t, q)}
                onShufflePlay={handleShuffleLocalTracks}
                onToggleLike={handleToggleLike}
                onAddToQueue={handleAddToQueue}
                onAddToPlaylist={(t) => setAddTargetTrack(t)}
                onRemoveSavedTrack={handleRemoveSavedYouTubeTrack}
                onClearSavedTracks={handleClearSavedYouTubeTracks}
                onArtistClick={(name) => void handleOpenArtist(name)}
              />
            )}

            {view === 'local-playlist' && activeLocalPlaylist && (
              <LocalPlaylistDetailView
                playlist={activeLocalPlaylist}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                offlineTrackIds={offlineTrackIds}
                downloadingIds={downloadingIds}
                likedTrackIds={likedTrackIds}
                onPlayTrack={(t, q) => void playTrack(t, q)}
                onShufflePlay={handleShuffleLocalTracks}
                onToggleLike={handleToggleLike}
                onAddToQueue={handleAddToQueue}
                onToggleOffline={(t) => void handleToggleOffline(t)}
                onSaveAllOffline={(tracks) => void handleSaveAllOffline(tracks)}
                onAddToPlaylist={(t) => setAddTargetTrack(t)}
                onRenamePlaylist={handleRenameLocalPlaylist}
                onDeletePlaylist={handleDeleteLocalPlaylist}
                onAddTrackHere={handleAddTrackToLocalPlaylist}
                onRemoveTrackHere={handleRemoveTrackFromLocalPlaylist}
                onReorderTracks={handleReorderLocalPlaylist}
                onArtistClick={handleOpenArtist}
              />
            )}

            {view === 'playlist' && activePlaylist && (
              <div className="max-w-5xl mx-auto">
                <PlaylistDetailView
                  playlist={activePlaylist}
                  tracks={activePlaylistTracks}
                  collaborators={activeCollaborators}
                  currentUserId={user?.uid || null}
                  currentTrackId={currentTrack?.id || null}
                  isPlaying={isPlaying}
                  offlineTrackIds={offlineTrackIds}
                  downloadingIds={downloadingIds}
                  likedTrackIds={likedTrackIds}
                  onPlayTrack={(t, q) => void playTrack(t, q)}
                  onToggleLike={handleToggleLike}
                  onAddToQueue={handleAddToQueue}
                  onToggleOffline={(t) => void handleToggleOffline(t)}
                  onSaveAllOffline={(tracks) => void handleSaveAllOffline(tracks)}
                  onAddToAnotherPlaylist={(t) => setAddTargetTrack(t)}
                  onAddTrackHere={async (t) => {
                    if (!user) {
                      await handleSignIn();
                      return;
                    }
                    await addTrackToPlaylist(activePlaylist.id, t, user);
                    showToast(`Added "${t.title}" to ${activePlaylist.title}`);
                  }}
                  onRemoveTrackHere={async (entryId) => {
                    await removeTrackFromPlaylist(activePlaylist.id, entryId);
                    showToast('Track removed from playlist');
                  }}
                  onTogglePublic={async (next) => {
                    await updatePlaylistDetails(activePlaylist.id, { isPublic: next });
                  }}
                  onToggleCollaborative={async (next) => {
                    await updatePlaylistDetails(activePlaylist.id, { isCollaborative: next });
                  }}
                  onDeletePlaylist={async () => {
                    await deletePlaylist(activePlaylist.id);
                    setActivePlaylistId(null);
                    setView('discover');
                    showToast('Playlist deleted');
                  }}
                  onJoinCollaborative={async () => {
                    if (!user) {
                      await handleSignIn();
                      return;
                    }
                    setJoinInviteModal({
                      open: true,
                      playlistId: activePlaylist.id,
                      code: '',
                    });
                  }}
                  onArtistClick={handleOpenArtist}
                />
              </div>
            )}

            {view === 'playlist' && !activePlaylist && (
              <div className="py-20 text-center text-sm text-[#A1A1AA]">
                Loading playlist...
              </div>
            )}
          </main>
        </div>

        {/* Column 3: Persistent Collapsible Desktop Right Studio & Now Playing Panel */}
        {rightPanelOpen && (
          <aside className="hidden xl:flex w-[336px] shrink-0 h-full">
            {renderRightPanelContent(false)}
          </aside>
        )}

        {/* Mobile / Tablet Slide-Over Right Panel (Queue, Lyrics, Playing, EQ) */}
        {mobileRightOpen && (
          <>
            <div
              className="fixed inset-0 z-30 bg-black/65 xl:hidden"
              onClick={() => setMobileRightOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-y-2 right-2 z-40 w-[calc(100vw-1rem)] max-w-[360px] xl:hidden flex shadow-2xl">
              {renderRightPanelContent(true)}
            </aside>
          </>
        )}
      </div>

      {/* Sticky Bottom Now Playing Bar (Responsive Desktop & Mobile) */}
      <footer className="relative z-30 shrink-0 bg-[#020305]/65 backdrop-blur-md border-t border-white/[0.09] px-3 py-2 md:h-[84px] md:px-6 md:py-0 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4">
        {/* Desktop Left / Mobile Row 1: Album Art + Track Title + Artist + Mobile Quick Play */}
        <div className="flex items-center justify-between gap-3 min-w-0 md:w-[28%] md:max-w-[320px]">
          <div className="flex items-center gap-2.5 md:gap-3 min-w-0 flex-1">
            {currentTrack ? (
              <>
                <button
                  type="button"
                  onClick={() => openRightPanelMode('now-playing')}
                  className="w-10 h-10 md:w-12 md:h-12 rounded-lg overflow-hidden shrink-0 bg-white/[0.05] border border-white/10 cursor-pointer"
                >
                  <CoverArt
                    src={currentTrack.artworkUrl}
                    title={currentTrack.title}
                    type="track"
                    alt={currentTrack.title}
                    rounded="lg"
                    className="w-full h-full"
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setImmersiveOpen(true)}
                    className="text-left text-xs md:text-sm font-semibold text-[#F4F4F5] hover:underline truncate block max-w-full cursor-pointer"
                  >
                    {currentTrack.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenArtist(currentTrack.artist)}
                    className="text-[11px] md:text-xs text-[#A1A1AA] hover:text-white hover:underline truncate block max-w-full cursor-pointer"
                  >
                    {currentTrack.artist}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleLike(currentTrack)}
                  title={likedTrackIds.has(currentTrack.id) ? 'Remove from Liked Songs (L)' : 'Like song (L)'}
                  aria-label="Like current track"
                  className={`p-1.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                    likedTrackIds.has(currentTrack.id)
                      ? 'text-[#1DB954]'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <AnimatedHeartIcon liked={likedTrackIds.has(currentTrack.id)} className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAddTargetTrack(currentTrack)}
                  title="Add to playlist"
                  aria-label="Add current track to playlist"
                  className="hidden sm:inline-flex p-1.5 rounded-full text-[#A1A1AA] hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <ListPlus className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2.5 text-xs text-[#A1A1AA]">
                <div className="w-10 h-10 md:w-11 md:h-11 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <Disc3 className="w-5 h-5 text-[#71717A]" />
                </div>
                <span className="truncate">Select a track to play</span>
              </div>
            )}
          </div>

          {/* Mobile-only Queue, Lyrics, EQ & Theater Quick Buttons */}
          <div className="flex md:hidden items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleRightPanelMode('queue')}
              aria-label="Up Next Queue"
              className={`p-1.5 rounded-md cursor-pointer ${
                mobileRightOpen && rightPanelMode === 'queue'
                  ? 'text-[#1DB954]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <ListMusic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleRightPanelMode('lyrics')}
              aria-label="Lyrics"
              className={`p-1.5 rounded-md cursor-pointer ${
                mobileRightOpen && rightPanelMode === 'lyrics'
                  ? 'text-[#1DB954]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Mic2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleRightPanelMode('equalizer')}
              aria-label="Equalizer"
              className={`p-1.5 rounded-md cursor-pointer ${
                mobileRightOpen && rightPanelMode === 'equalizer'
                  ? 'text-[#1DB954]'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Sliders className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentTrack) setImmersiveOpen(true);
                else showToast('Play any song to launch Theater Mode');
              }}
              aria-label="Full screen"
              className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#1DB954] cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Transport Controls + Clickable Progress Scrubber with Timestamps */}
        <div className="w-full md:flex-1 md:max-w-xl flex flex-col items-center gap-1 md:gap-1.5">
          <div className="w-full md:w-auto flex items-center justify-between md:justify-center gap-2 md:gap-4">
            <div className="flex items-center gap-2 md:gap-4">
              <button
                type="button"
                onClick={() => setShuffle((s) => !s)}
                aria-label="Toggle shuffle"
                className={`p-1.5 rounded-full transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer ${
                  shuffle
                    ? 'sonora-cosmic-icon -rotate-6'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </button>
              <button
                type="button"
                onClick={playPrev}
                aria-label="Previous track"
                className="p-1.5 text-[#D4D4D8] hover:text-[#22D3EE] transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (currentTrack) void playTrack(currentTrack);
                  else if (latestTracks[0]) void playTrack(latestTracks[0], latestTracks);
                }}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="relative w-8 h-8 md:w-9 md:h-9 rounded-full bg-white text-[#09090B] flex items-center justify-center hover:scale-105 hover:bg-[#1ED760] transition-all cursor-pointer"
              >
                {isPlaying && (
                  <span
                    aria-hidden="true"
                    className="sonora-play-halo pointer-events-none absolute -inset-2 rounded-full bg-gradient-to-tr from-[#1DB954]/85 via-[#22D3EE]/65 to-[#FBBF24]/55 -z-10"
                  />
                )}
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => playNext(false)}
                aria-label="Next track"
                className="p-1.5 text-[#D4D4D8] hover:text-[#22D3EE] transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => setRepeat((r) => !r)}
                aria-label="Toggle repeat"
                className={`p-1.5 rounded-full transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer ${
                  repeat
                    ? 'sonora-cosmic-icon rotate-12'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Repeat className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </button>
            </div>

            {/* Mobile Volume Slider */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !muted;
                  setMuted(nextMuted);
                  if (audioRef.current) audioRef.current.volume = nextMuted ? 0 : volume;
                }}
                aria-label={muted ? 'Unmute' : 'Mute'}
                className="p-1 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number.parseFloat(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                  if (audioRef.current) audioRef.current.volume = v;
                }}
                aria-label="Mobile volume"
                style={{ '--range-pct': `${volumePct}%` } as React.CSSProperties}
                className="w-16 sonora-range"
              />
            </div>
          </div>

          <ProgressBar
            trackDurationMs={currentTrack?.durationMs}
            onSeek={handleSeek}
            ariaLabel="Playback position"
          />
        </div>

        {/* Desktop Right Studio Controls & Volume Slider */}
        <div className="hidden md:flex items-center justify-end gap-1 w-[28%] max-w-[350px]">
          {currentTrack && (
            <button
              type="button"
              onClick={() => void handleToggleOffline(currentTrack)}
              title={offlineTrackIds.has(currentTrack.id) ? 'Saved offline' : 'Save track offline'}
              aria-label="Save current track offline"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                offlineTrackIds.has(currentTrack.id)
                  ? 'text-[#1DB954] bg-[#1DB954]/10'
                  : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {offlineTrackIds.has(currentTrack.id) ? (
                <Check className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={toggleAutoplayRadio}
            title={autoplayRadio ? 'Autoplay Radio On' : 'Autoplay Radio Off'}
            aria-label="Toggle Autoplay Radio"
            className={`px-2 py-2 rounded-lg inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              autoplayRadio
                ? 'text-[#1DB954] bg-[#1DB954]/10 border border-[#1DB954]/25'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              {isPlaying && autoplayRadio && (
                <span
                  aria-hidden="true"
                  className="sonora-radio-ping pointer-events-none absolute -inset-1 rounded-full border border-[#22D3EE]/75"
                />
              )}
              <Radio className={`w-4 h-4 ${autoplayRadio ? 'sonora-cosmic-icon' : ''}`} />
            </span>
            <MiniSoundwave active={isPlaying && autoplayRadio} />
          </button>

          <button
            type="button"
            onClick={() => toggleRightPanelMode('queue')}
            title="Up Next Queue"
            aria-label="Toggle Up Next Queue"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              (rightPanelOpen || mobileRightOpen) && rightPanelMode === 'queue'
                ? 'sonora-cosmic-icon bg-[#1DB954]/10'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => toggleRightPanelMode('lyrics')}
            title="Lyrics"
            aria-label="Toggle Lyrics"
            className={`px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              (rightPanelOpen || mobileRightOpen) && rightPanelMode === 'lyrics'
                ? 'text-[#1ED760] bg-[#1DB954]/10'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Mic2
              className={`w-4 h-4 shrink-0 ${
                (rightPanelOpen || mobileRightOpen) && rightPanelMode === 'lyrics'
                  ? 'sonora-cosmic-icon'
                  : ''
              }`}
            />
            <span className="hidden lg:inline text-xs font-medium">Lyrics</span>
          </button>

          <button
            type="button"
            onClick={() => toggleRightPanelMode('equalizer')}
            title="Built-in Equalizer"
            aria-label="Toggle equalizer panel"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              rightPanelOpen && rightPanelMode === 'equalizer'
                ? 'sonora-cosmic-icon bg-[#1DB954]/10'
                : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Sliders className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 pl-1">
            <button
              type="button"
              onClick={() => {
                const nextMuted = !muted;
                setMuted(nextMuted);
                if (audioRef.current) audioRef.current.volume = nextMuted ? 0 : volume;
              }}
              title="Mute / Unmute (M)"
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-1.5 text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number.parseFloat(e.target.value);
                setVolume(v);
                setMuted(v === 0);
                if (audioRef.current) audioRef.current.volume = v;
              }}
              aria-label="Volume"
              style={{ '--range-pct': `${volumePct}%` } as React.CSSProperties}
              className="w-20 sonora-range"
            />
          </div>

          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentTrack) setImmersiveOpen(true);
              else showToast('Play any song to launch Theater Mode');
            }}
            title="Full-screen immersive mode (F)"
            aria-label="Open full-screen immersive mode"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#1DB954] hover:bg-white/[0.06] cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (collapses left sidebar on small screens) */}
      <nav
        aria-label="Mobile navigation"
        className="relative z-30 md:hidden shrink-0 h-14 bg-[#020305]/75 backdrop-blur-md border-t border-white/[0.09] grid grid-cols-4 items-center px-1"
      >
        <button
          type="button"
          onClick={() => setView('discover')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium cursor-pointer ${
            view === 'discover' ? 'sonora-cosmic-icon' : 'text-[#A1A1AA]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setView('browse');
            setTimeout(() => searchInputRef.current?.focus(), 40);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium cursor-pointer ${
            view === 'browse' ? 'sonora-cosmic-icon' : 'text-[#A1A1AA]'
          }`}
        >
          <Search className="w-5 h-5" />
          <span>Search</span>
        </button>

        <button
          type="button"
          onClick={() => setView('library')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium cursor-pointer ${
            view === 'library' ||
            view === 'liked' ||
            view === 'offline' ||
            view === 'local' ||
            view === 'youtube' ||
            view === 'playlist' ||
            view === 'local-playlist'
              ? 'sonora-cosmic-icon'
              : 'text-[#A1A1AA]'
          }`}
        >
          <Library className="w-5 h-5" />
          <span>Your Library</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPendingTrackForNewPlaylist(null);
            setShowCreateModal(true);
          }}
          className="flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>Create</span>
        </button>
      </nav>

      {/* Full-Screen Immersive Now Playing & Synced Lyrics Overlay */}
      <ImmersivePlayerOverlay
        open={immersiveOpen}
        track={currentTrack}
        isPlaying={isPlaying}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedTrackIds.has(currentTrack.id) : false}
        isOffline={currentTrack ? offlineTrackIds.has(currentTrack.id) : false}
        isDownloading={currentTrack ? downloadingIds.has(currentTrack.id) : false}
        showVisualizer={showVisualizer}
        lyrics={lyrics}
        loadingLyrics={loadingLyrics}
        onClose={() => setImmersiveOpen(false)}
        onTogglePlay={() => {
          if (currentTrack) void playTrack(currentTrack);
        }}
        onPrev={playPrev}
        onNext={() => playNext(false)}
        onSeek={handleSeek}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onToggleRepeat={() => setRepeat((r) => !r)}
        onToggleMute={() => {
          const nextMuted = !muted;
          setMuted(nextMuted);
          if (audioRef.current) audioRef.current.volume = nextMuted ? 0 : volume;
        }}
        onChangeVolume={(v) => {
          setVolume(v);
          setMuted(v === 0);
          if (audioRef.current) audioRef.current.volume = v;
        }}
        onToggleLike={handleToggleLike}
        onToggleOffline={(t) => void handleToggleOffline(t)}
        onToggleVisualizer={toggleVisualizer}
        onOpenEqualizer={() => openRightPanelMode('equalizer')}
        onOpenArtist={handleOpenArtist}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Catalog Builder & 100k+ IndexedDB Harvester Modal */}
      <CatalogBuilderModal
        open={catalogBuilderOpen}
        onClose={() => setCatalogBuilderOpen(false)}
        onCatalogUpdated={() => {
          if (view === 'browse') {
            void runBrowseQuery();
          }
        }}
        onNotify={showToast}
      />

      {/* Settings & Backup Modal */}
      <SettingsModal
        open={settingsOpen}
        playlistCount={localPlaylists.length}
        likedCount={likedTracks.length}
        youtubeCount={youtubeSavedTracks.length}
        offlineModeOnly={offlineModeOnly}
        onClose={() => setSettingsOpen(false)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onToggleOfflineMode={() => setOfflineModeOnly((v) => !v)}
        onOpenEqualizer={() => openRightPanelMode('equalizer')}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Modals */}
      {showCreateModal && (
        <CreatePlaylistModal
          canCreateCloud={Boolean(user)}
          onClose={() => {
            setShowCreateModal(false);
            setPendingTrackForNewPlaylist(null);
          }}
          onCreate={async (input) => {
            if (input.saveToCloud && user) {
              const created = await createPlaylist(user, input);
              if (pendingTrackForNewPlaylist) {
                await addTrackToPlaylist(created.id, pendingTrackForNewPlaylist, user);
                setPendingTrackForNewPlaylist(null);
              }
              setActivePlaylistId(created.id);
              setView('playlist');
              showToast(`Created "${created.title}"`);
              return;
            }

            const newLocal = createLocalPlaylistRecord({
              title: input.title,
              description: input.description,
              coverUrl: input.coverUrl,
              initialTracks: pendingTrackForNewPlaylist ? [pendingTrackForNewPlaylist] : [],
            });
            setLocalPlaylists((prev) => {
              const next = [newLocal, ...prev];
              saveLocalPlaylists(next);
              return next;
            });
            setPendingTrackForNewPlaylist(null);
            setActiveLocalPlaylistId(newLocal.id);
            setView('local-playlist');
            showToast(`Created "${newLocal.title}"`);
          }}
        />
      )}

      {addTargetTrack && (
        <AddToPlaylistModal
          track={addTargetTrack}
          localPlaylists={localPlaylists}
          cloudPlaylists={user ? editablePlaylists : []}
          onClose={() => setAddTargetTrack(null)}
          onToggleLocalPlaylist={handleToggleTrackInLocalPlaylist}
          onAddCloudPlaylist={async (plId) => {
            if (!user) return;
            await addTrackToPlaylist(plId, addTargetTrack, user);
            showToast(`Added "${addTargetTrack.title}" to cloud playlist`);
          }}
          onCreateNew={() => {
            setPendingTrackForNewPlaylist(addTargetTrack);
            setAddTargetTrack(null);
            setShowCreateModal(true);
          }}
        />
      )}

      {joinInviteModal.open && (
        <JoinInviteModal
          initialPlaylistId={joinInviteModal.playlistId}
          initialInviteCode={joinInviteModal.code}
          onClose={() => setJoinInviteModal({ open: false })}
          onJoin={async (playlistId, code) => {
            if (!user) {
              await handleSignIn();
              return;
            }
            const joined = await joinCollaborativePlaylist(playlistId, code, user);
            setActivePlaylistId(joined.id);
            setView('playlist');
            showToast(`Joined "${joined.title}" as collaborator`);
          }}
        />
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div className="fixed bottom-24 right-6 z-50 px-4 py-2.5 rounded-lg bg-[#09090B]/95 border border-white/15 text-xs font-medium text-[#F4F4F5] shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
