# SimVerse workflow — manual only

No integration API or code changes in SimVerse Creator. User exports/downloads MP4 from SimVerse, then opens SimVerse Studio, chooses the file from device storage and selects destinations. Do not add an automatic transfer button, synchronize libraries, re-record, crop or transcode video in this app.

Current preview: local file selection/playback with object URL; files and metadata stay in browser memory, no upload to server. Future approved publishing may need temporary bytes per batch for retries/scheduling/provider ingest; delete after every chosen destination succeeds (including explicit owner attestation for manual channels). If a channel fails, preserve temporarily and show actionable status. Do not modify or delete the source file on device or remote social posts. User can reuse their own local original manually.
