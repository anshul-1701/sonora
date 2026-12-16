import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Playlist,
  PlaylistCollaborator,
  PlaylistTrackEntry,
  Track,
} from '../types/music';
import { db, handleFirestoreError, OperationType } from './firebase';

export function sanitizeId(raw: string, prefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${prefix}_${Date.now()}`;
}

export function generateRandomId(prefix: string): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let out = `${prefix}_`;
  for (let i = 0; i < 14; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function syncUserProfile(
  user: User,
  topGenres: string[],
  topArtists: string[],
  eqPreset?: string,
): Promise<void> {
  const path = `users/${user.uid}`;
  const cleanGenres = topGenres.map((g) => g.slice(0, 75)).filter(Boolean).slice(0, 10);
  const cleanArtists = topArtists.map((a) => a.slice(0, 75)).filter(Boolean).slice(0, 10);
  const payload: Record<string, unknown> = {
    uid: user.uid,
    displayName: (user.displayName || 'Listener').slice(0, 100),
    topGenres: cleanGenres,
    topArtists: cleanArtists,
    updatedAt: serverTimestamp(),
  };
  if (user.photoURL) {
    payload.photoURL = user.photoURL.slice(0, 600);
  }
  if (eqPreset) {
    payload.eqPreset = eqPreset.slice(0, 40);
  }

  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordListeningHistory(uid: string, track: Track): Promise<void> {
  const historyId = generateRandomId('h');
  const path = `users/${uid}/history/${historyId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'history', historyId), {
      trackId: sanitizeId(track.id, 'trk'),
      title: track.title.slice(0, 200),
      artist: track.artist.slice(0, 200),
      album: (track.album || 'Single').slice(0, 200),
      genre: (track.genre || 'Pop').slice(0, 80),
      artworkUrl: (track.artworkUrl || '').slice(0, 600),
      previewUrl: (track.previewUrl || '').slice(0, 600),
      durationMs: Math.max(0, Math.min(3600000, track.durationMs || 30000)),
      releaseDate: (track.releaseDate || '').slice(0, 40),
      playedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadListeningHistory(uid: string): Promise<Track[]> {
  const path = `users/${uid}/history`;
  try {
    const q = query(collection(db, 'users', uid, 'history'), orderBy('playedAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const releaseDate = typeof data.releaseDate === 'string' ? data.releaseDate : '2025-01-01';
      return {
        id: String(data.trackId || d.id),
        title: String(data.title || ''),
        artist: String(data.artist || ''),
        album: String(data.album || ''),
        genre: String(data.genre || 'Pop'),
        artworkUrl: String(data.artworkUrl || ''),
        previewUrl: String(data.previewUrl || ''),
        durationMs: Number(data.durationMs || 30000),
        releaseDate,
        releaseYear: Number.parseInt(releaseDate.slice(0, 4), 10) || 2025,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPlaylist(
  user: User,
  input: {
    title: string;
    description: string;
    coverUrl: string;
    isPublic: boolean;
    isCollaborative: boolean;
  },
): Promise<Playlist> {
  const playlistId = generateRandomId('pl');
  const inviteCode = generateInviteCode();
  const path = `playlists/${playlistId}`;
  const docPayload = {
    id: playlistId,
    title: input.title.trim().slice(0, 100) || 'Untitled Mix',
    description: input.description.trim().slice(0, 400),
    ownerId: user.uid,
    ownerName: (user.displayName || 'Listener').slice(0, 100),
    coverUrl: input.coverUrl.slice(0, 600),
    isPublic: Boolean(input.isPublic),
    isCollaborative: Boolean(input.isCollaborative),
    inviteCode,
    trackCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'playlists', playlistId), docPayload);
    return docPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlaylistDetails(
  playlistId: string,
  updates: Partial<Pick<Playlist, 'title' | 'description' | 'isPublic' | 'isCollaborative' | 'coverUrl'>>,
): Promise<void> {
  const path = `playlists/${playlistId}`;
  const cleanUpdates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.title === 'string') cleanUpdates.title = updates.title.trim().slice(0, 100);
  if (typeof updates.description === 'string') cleanUpdates.description = updates.description.trim().slice(0, 400);
  if (typeof updates.isPublic === 'boolean') cleanUpdates.isPublic = updates.isPublic;
  if (typeof updates.isCollaborative === 'boolean') cleanUpdates.isCollaborative = updates.isCollaborative;
  if (typeof updates.coverUrl === 'string') cleanUpdates.coverUrl = updates.coverUrl.slice(0, 600);

  try {
    await updateDoc(doc(db, 'playlists', playlistId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlaylist(playlistId: string): Promise<void> {
  const path = `playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'playlists', playlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addTrackToPlaylist(
  playlistId: string,
  track: Track,
  user: User,
): Promise<void> {
  const trackEntryId = generateRandomId('pt');
  const path = `playlists/${playlistId}/tracks/${trackEntryId}`;
  try {
    const batch = writeBatch(db);
    const trackRef = doc(db, 'playlists', playlistId, 'tracks', trackEntryId);
    const playlistRef = doc(db, 'playlists', playlistId);

    batch.set(trackRef, {
      trackId: sanitizeId(track.id, 'trk'),
      title: track.title.slice(0, 200),
      artist: track.artist.slice(0, 200),
      album: (track.album || 'Single').slice(0, 200),
      genre: (track.genre || 'Pop').slice(0, 80),
      artworkUrl: (track.artworkUrl || '').slice(0, 600),
      previewUrl: (track.previewUrl || '').slice(0, 600),
      durationMs: Math.max(0, Math.min(3600000, track.durationMs || 30000)),
      releaseDate: (track.releaseDate || '').slice(0, 40),
      addedByUid: user.uid,
      addedByName: (user.displayName || 'Collaborator').slice(0, 100),
      addedAt: serverTimestamp(),
    });

    batch.update(playlistRef, {
      trackCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeTrackFromPlaylist(
  playlistId: string,
  trackEntryId: string,
): Promise<void> {
  const path = `playlists/${playlistId}/tracks/${trackEntryId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'playlists', playlistId, 'tracks', trackEntryId));
    batch.update(doc(db, 'playlists', playlistId), {
      trackCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function joinCollaborativePlaylist(
  playlistId: string,
  inviteCode: string,
  user: User,
): Promise<Playlist> {
  const path = `playlists/${playlistId}`;
  try {
    const plSnap = await getDoc(doc(db, 'playlists', playlistId));
    if (!plSnap.exists()) {
      throw new Error('Playlist not found.');
    }
    const playlist = plSnap.data() as Playlist;
    if (!playlist.isCollaborative) {
      throw new Error('This playlist is not accepting collaborators.');
    }
    if (playlist.ownerId === user.uid) {
      return playlist;
    }
    if (playlist.inviteCode !== inviteCode.trim()) {
      throw new Error('Invalid invite code for this collaborative playlist.');
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'playlists', playlistId, 'collaborators', user.uid), {
      uid: user.uid,
      displayName: (user.displayName || 'Friend').slice(0, 100),
      role: 'editor',
      inviteCode: inviteCode.trim(),
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'joinedPlaylists', playlistId), {
      playlistId,
      title: playlist.title.slice(0, 100),
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return playlist;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Playlist not found') || error.message.includes('Invalid invite code') || error.message.includes('not accepting collaborators'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMyPlaylists(
  uid: string,
  onData: (playlists: Playlist[]) => void,
): () => void {
  const path = 'playlists';
  const q = query(collection(db, 'playlists'), where('ownerId', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Playlist);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribePublicPlaylists(onData: (playlists: Playlist[]) => void): () => void {
  const path = 'playlists';
  const q = query(collection(db, 'playlists'), where('isPublic', '==', true), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Playlist);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeJoinedPlaylists(
  uid: string,
  onData: (playlists: Playlist[]) => void,
): () => void {
  const path = `users/${uid}/joinedPlaylists`;
  const q = query(collection(db, 'users', uid, 'joinedPlaylists'), limit(20));
  return onSnapshot(
    q,
    async (snap) => {
      const ids = snap.docs.map((d) => d.id);
      if (ids.length === 0) {
        onData([]);
        return;
      }
      const loaded: Playlist[] = [];
      for (const pid of ids) {
        try {
          const pSnap = await getDoc(doc(db, 'playlists', pid));
          if (pSnap.exists()) {
            loaded.push(pSnap.data() as Playlist);
          }
        } catch {
          // Skip inaccessible playlist
        }
      }
      onData(loaded);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribePlaylistDetail(
  playlistId: string,
  onData: (playlist: Playlist | null) => void,
): () => void {
  const path = `playlists/${playlistId}`;
  return onSnapshot(
    doc(db, 'playlists', playlistId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as Playlist) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path),
  );
}

export function subscribePlaylistTracks(
  playlistId: string,
  onData: (tracks: PlaylistTrackEntry[]) => void,
): () => void {
  const path = `playlists/${playlistId}/tracks`;
  const q = query(collection(db, 'playlists', playlistId, 'tracks'), orderBy('addedAt', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const entries = snap.docs.map((d) => {
        const data = d.data();
        return {
          entryId: d.id,
          trackId: String(data.trackId),
          title: String(data.title),
          artist: String(data.artist),
          album: String(data.album || ''),
          genre: String(data.genre || 'Pop'),
          artworkUrl: String(data.artworkUrl || ''),
          previewUrl: String(data.previewUrl || ''),
          durationMs: Number(data.durationMs || 30000),
          releaseDate: String(data.releaseDate || ''),
          addedByUid: String(data.addedByUid || ''),
          addedByName: String(data.addedByName || 'Member'),
          addedAt: data.addedAt,
        } satisfies PlaylistTrackEntry;
      });
      onData(entries);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribePlaylistCollaborators(
  playlistId: string,
  onData: (collaborators: PlaylistCollaborator[]) => void,
): () => void {
  const path = `playlists/${playlistId}/collaborators`;
  const q = query(collection(db, 'playlists', playlistId, 'collaborators'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as PlaylistCollaborator);
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}
