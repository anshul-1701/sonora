# Sonora Firestore Security Specification

## 1. Data Invariants
1. **Owner-Only Profile & History**: A user's `users/{userId}` document, `history` subcollection, and `joinedPlaylists` subcollection may only be read, queried, created, updated, or deleted by `userId` with a verified email (`request.auth.token.email_verified == true`).
2. **No PII Leakage**: User profiles never store emails, phones, or addresses, and `users` cannot be listed globally.
3. **Playlist Ownership & Immutability**: On `playlists/{playlistId}`, `id`, `ownerId`, and `createdAt` are immutable after creation; `ownerId` must equal `request.auth.uid` on creation.
4. **Tiered Collaborative Updates**:
   - Playlist owners (Tier 1) may update `title`, `description`, `coverUrl`, `isPublic`, `isCollaborative`, `inviteCode`, `trackCount`, and `updatedAt`.
   - Verified collaborators in `playlists/{playlistId}/collaborators/{uid}` (Tier 2) may only update `trackCount` and `updatedAt` when `isCollaborative == true`.
5. **Invite-Gated Collaborator Enrollment**: A user may only create `playlists/{playlistId}/collaborators/{uid}` for themselves (`uid == request.auth.uid`) when the parent playlist exists, `isCollaborative == true`, and `incoming().inviteCode` matches the parent playlist's `inviteCode`.
6. **Master Gate on Playlist Tracks**: Tracks inside `playlists/{playlistId}/tracks/{trackEntryId}` verify parent existence and only allow creation/deletion by the playlist owner or an enrolled collaborator (when `isCollaborative == true`), with `addedByUid == request.auth.uid`.
7. **Strict Query Enforcement**: `allow list` on `playlists` explicitly enforces `resource.data.ownerId == request.auth.uid || resource.data.isPublic == true`.
8. **Temporal & Volumetric Integrity**: Every string has explicit `.size()` bounds, every ID matches `^[a-zA-Z0-9_\-]+$`, arrays are bounded `<= 10`, and `createdAt` / `updatedAt` / `playedAt` / `joinedAt` / `addedAt` equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Playlist Create**: Creating `playlists/p1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Shadow Field Injection on Playlist Create**: Creating `playlists/p1` with an extra undocumented field `isVerified: true`.
3. **Unverified Email Write**: Attempting any write with `request.auth.token.email_verified == false`.
4. **Oversized ID Poisoning**: Attempting to create `playlists/<200-char-string>` or invalid characters `playlists/bad$id`.
5. **Immutable Field Hijack on Update**: Updating `playlists/p1` to change `ownerId` or `createdAt`.
6. **Collaborator Privilege Escalation**: A Tier-2 collaborator updating `title`, `isPublic`, or `inviteCode` on a collaborative playlist.
7. **Unauthorized Collaborator Self-Join**: Creating `playlists/p1/collaborators/attacker` with a wrong `inviteCode` or when `isCollaborative == false`.
8. **Impersonating Collaborator Attribution**: Adding a track to `playlists/p1/tracks/t1` with `addedByUid: "another_user"`.
9. **Client Timestamp Forgery**: Creating a history item or playlist with `createdAt` / `playedAt` set to a past client timestamp instead of `request.time`.
10. **Array Exhaustion Attack**: Updating `users/uid` with `topGenres` containing 25 elements (`> 10` limit) or non-string first element `[123]`.
11. **Private Playlist Scrape**: Listing `playlists` without filtering, or reading a private non-collaborative playlist owned by another user.
12. **PII / History Cross-User Read**: Reading `users/victim_uid/history/h1` as `attacker_uid`.
