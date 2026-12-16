import { type IngestedTrack, ingestionPipeline } from './ingestionPipeline.ts';

export interface HistorySignal {
  trackId: string;
  artist: string;
  genre: string;
  moods?: string[];
  playedAtMs?: number;
}

export interface DailyCustomPlaylist {
  id: string;
  title: string;
  subtitle: string;
  coverUrl: string;
  focusGenre: string;
  focusMood: string;
  tracks: IngestedTrack[];
}

export interface SuggestedTrackItem {
  track: IngestedTrack;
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

function pickMixCover(tracks: IngestedTrack[]): string {
  for (const t of tracks) {
    if (t.artworkUrl && !t.artworkUrl.startsWith('/src/assets/')) {
      return t.artworkUrl;
    }
  }
  return '';
}

function computeDailyHash(dateStr: string, salt: string): number {
  const combined = `${dateStr}:${salt}`;
  let h = 2166136261;
  for (let i = 0; i < combined.length; i++) {
    h ^= combined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export async function generateDailyRecommendations(input: {
  history: HistorySignal[];
  favoriteGenres: string[];
  favoriteMoods: string[];
  favoriteArtists: string[];
}): Promise<RecommendationBundle> {
  const todayKey = new Date().toISOString().slice(0, 10);

  // 1. Weighted frequency & recency scoring across listening history + explicit favorites
  const genreWeights = new Map<string, number>();
  const moodWeights = new Map<string, number>();
  const artistWeights = new Map<string, number>();
  const playedTrackIds = new Set<string>();

  input.favoriteGenres.forEach((g, idx) => {
    const clean = g.trim();
    if (clean) genreWeights.set(clean, (genreWeights.get(clean) || 0) + (8 - idx));
  });
  input.favoriteMoods.forEach((m, idx) => {
    const clean = m.trim();
    if (clean) moodWeights.set(clean, (moodWeights.get(clean) || 0) + (8 - idx));
  });
  input.favoriteArtists.forEach((a, idx) => {
    const clean = a.trim();
    if (clean) artistWeights.set(clean, (artistWeights.get(clean) || 0) + (8 - idx));
  });

  const now = Date.now();
  input.history.slice(0, 60).forEach((item, index) => {
    playedTrackIds.add(item.trackId);
    // Exponential recency weight: most recent plays carry stronger taste signal
    const ageHours = item.playedAtMs ? Math.max(0, (now - item.playedAtMs) / 3_600_000) : index * 2;
    const recencyWeight = Math.max(1, 10 * Math.exp(-ageHours / 72));

    if (item.genre) {
      genreWeights.set(item.genre, (genreWeights.get(item.genre) || 0) + recencyWeight);
    }
    if (item.artist) {
      artistWeights.set(item.artist, (artistWeights.get(item.artist) || 0) + recencyWeight * 1.25);
    }
    if (Array.isArray(item.moods)) {
      for (const m of item.moods) {
        moodWeights.set(m, (moodWeights.get(m) || 0) + recencyWeight * 0.9);
      }
    }
  });

  const sortMap = (map: Map<string, number>, fallback: string[]): string[] => {
    const entries = Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k);
    return entries.length > 0 ? entries : fallback;
  };

  const topGenres = sortMap(genreWeights, ['Indie', 'Pop', 'Electronic']).slice(0, 4);
  const topMoods = sortMap(moodWeights, ['Late Night', 'Chill', 'Focus']).slice(0, 4);
  const topArtists = sortMap(artistWeights, ['Khruangbin', 'Tame Impala', 'Billie Eilish']).slice(0, 5);

  // 2. Ensure catalog has fresh full-length tracks matching user's top artists & genres
  const seedQueries = [...topArtists.slice(0, 2), ...topGenres.slice(0, 2)];
  const currentCatalog = ingestionPipeline.getAllTracks();
  if (currentCatalog.length < 25 || input.history.length > 0) {
    const fetches = await Promise.allSettled(
      seedQueries.map((q) => ingestionPipeline.fetchAudiusSearch(q, 8)),
    );
    const fresh: IngestedTrack[] = [];
    for (const f of fetches) {
      if (f.status === 'fulfilled') fresh.push(...f.value);
    }
    if (fresh.length > 0) {
      ingestionPipeline.upsertTracks(fresh);
    }
  }

  const catalog = ingestionPipeline.getAllTracks();
  const topGenreLower = new Set(topGenres.map((g) => g.toLowerCase()));
  const topMoodLower = new Set(topMoods.map((m) => m.toLowerCase()));
  const topArtistLower = new Set(topArtists.map((a) => a.toLowerCase()));

  // 3. Score every track in catalog for personalized suggestions
  const scored: SuggestedTrackItem[] = catalog.map((track) => {
    let score = 0;
    const reasons: string[] = [];

    if (topArtistLower.has(track.artist.toLowerCase())) {
      score += 48;
      reasons.push(`Matches your plays of ${track.artist}`);
    }
    if (topGenreLower.has(track.genre.toLowerCase())) {
      score += 32;
      if (reasons.length === 0) reasons.push(`Aligned with your ${track.genre} taste`);
    }
    const matchedMood = track.moods.find((m) => topMoodLower.has(m.toLowerCase()));
    if (matchedMood) {
      score += 22;
      if (reasons.length === 0) reasons.push(`Fits your ${matchedMood} mood`);
    }
    if (track.isNewRelease) {
      score += 12;
      if (reasons.length === 0) reasons.push(`Fresh ${track.releaseYear} release`);
    }
    // Slight penalty for tracks played very recently so suggestions stay fresh
    if (playedTrackIds.has(track.id)) {
      score -= 18;
    }

    // Daily deterministic jitter so suggestions rotate smoothly every morning
    const jitter = computeDailyHash(todayKey, track.id) % 19;
    score += jitter;

    return {
      track,
      affinityScore: Math.max(1, Math.round(score)),
      reason: reasons[0] || `Curated from today's ${track.genre} releases`,
    };
  });

  scored.sort((a, b) => b.affinityScore - a.affinityScore);

  // Deduplicate artist flooding (max 2 tracks per artist in top suggestions)
  const suggestedTracks: SuggestedTrackItem[] = [];
  const artistCounter = new Map<string, number>();
  for (const item of scored) {
    const key = item.track.artist.toLowerCase();
    const count = artistCounter.get(key) || 0;
    if (count >= 2) continue;
    artistCounter.set(key, count + 1);
    suggestedTracks.push(item);
    if (suggestedTracks.length >= 20) break;
  }

  // 4. Generate 3 Custom Daily Playlists
  const primaryGenre = topGenres[0] || 'Indie';
  const secondaryGenre = topGenres[1] || 'Electronic';
  const primaryMood = topMoods[0] || 'Late Night';

  const buildPlaylistTracks = (
    predicate: (t: IngestedTrack) => boolean,
    fallbackList: IngestedTrack[],
    salt: string,
  ): IngestedTrack[] => {
    const matched = catalog
      .filter(predicate)
      .sort(
        (a, b) =>
          (computeDailyHash(todayKey, `${salt}:${b.id}`) % 100) -
          (computeDailyHash(todayKey, `${salt}:${a.id}`) % 100),
      );
    const merged: IngestedTrack[] = [];
    const seen = new Set<string>();
    for (const t of [...matched, ...fallbackList]) {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        merged.push(t);
      }
      if (merged.length >= 12) break;
    }
    return merged;
  };

  const suggestionPool = suggestedTracks.map((s) => s.track);

  const mix1Tracks = buildPlaylistTracks(
    (t) =>
      t.genre.toLowerCase() === primaryGenre.toLowerCase() ||
      topArtistLower.has(t.artist.toLowerCase()),
    suggestionPool,
    'mix1',
  );
  const mix2Tracks = buildPlaylistTracks(
    (t) =>
      t.moods.some((m) => m.toLowerCase() === primaryMood.toLowerCase()) ||
      t.genre.toLowerCase() === secondaryGenre.toLowerCase(),
    suggestionPool,
    'mix2',
  );
  const mix3Tracks = buildPlaylistTracks(
    (t) => t.isNewRelease && !playedTrackIds.has(t.id),
    suggestionPool,
    'mix3',
  );

  const dailyPlaylists: DailyCustomPlaylist[] = [
    {
      id: `daily_core_${todayKey}`,
      title: `Daily Mix 01 · ${primaryGenre}`,
      subtitle: `${topArtists.slice(0, 2).join(', ')} and new ${primaryGenre} discoveries`,
      coverUrl: pickMixCover(mix1Tracks),
      focusGenre: primaryGenre,
      focusMood: primaryMood,
      tracks: mix1Tracks,
    },
    {
      id: `daily_mood_${todayKey}`,
      title: `${primaryMood} Sessions`,
      subtitle: `Curated for your ${primaryMood.toLowerCase()} listening sessions`,
      coverUrl: pickMixCover(mix2Tracks),
      focusGenre: secondaryGenre,
      focusMood: primaryMood,
      tracks: mix2Tracks,
    },
    {
      id: `daily_radar_${todayKey}`,
      title: 'Release Radar · Fresh Cuts',
      subtitle: 'Newly ingested releases matched to your listening history',
      coverUrl: pickMixCover(mix3Tracks),
      focusGenre: primaryGenre,
      focusMood: topMoods[1] || 'Chill',
      tracks: mix3Tracks,
    },
  ];

  return {
    date: todayKey,
    profileSummary: {
      topGenres,
      topMoods,
      topArtists,
      historyAnalyzedCount: input.history.length,
    },
    dailyPlaylists,
    suggestedTracks,
  };
}
