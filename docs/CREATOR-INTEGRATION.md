# SimVerse Creator integration

Keep existing game/recording UI and release independent. No code changes to the existing Creator repository in this foundation. Build integration after M1 auth/library works.

1. Default: local MP4 export continues working without Studio. Studio uploads user-owned local video with progress.
2. Later add "ส่งไปยัง SimVerse Studio" after finalized clip or export, never during active recording. Client sends stable transfer ID, original filename, byte length, format, duration, width/height and optional project label. Never export unrelated game data or credentials.
3. Studio issues authenticated, scoped short-lived upload session; verify signed origin/session and workspace. Use explicit allowed Creator origin and one-time transfer credential, no wildcard CORS or token in URL. User confirms clip transfer. If auth unavailable, open Studio and use file picker.
4. Multipart chunk upload can resume, verify server-side checksum on completion, use workspace-scoped dedup, show existing asset on repeated transfer. Distinguish duplicate content vs different variant; do not re-record or create duplicate clips.
5. Preserve original quality and orientation. Creator can continue landscape; vertical variants generated post-recording (crop/letterbox/smart focus/manual keyframes). Preview captions and UI safe zones.
6. On failure keep local clip, retry transfer only, never delete original. Use persistent transfer journal, cancel/abort and cleanup incomplete sessions; UI remains responsive while game plays.
7. Tests: recording stop/export unaffected; duplicate-click idempotency; offline/reconnect; tab reload; iPad Safari; oversized/invalid clip; unauthorized transfer; interrupted multipart; orientation flicker regression.

No dependency on private Creator repo contents or credentials in this public repository. Document API version and transfer protocol before rollout.
