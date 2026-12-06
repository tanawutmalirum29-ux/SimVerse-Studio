# Product requirements — SimVerse Studio

Private owner-first social dashboard, Thai-first, desktop/iPad/mobile. Goal: manual file selection from SimVerse, one publish workflow to chosen channels, no permanent media library. Owner connects accounts/approves publication/manual completion; editor prepares; viewer reads. No real publication in preview.

| Menu | Scope / acceptance |
|---|---|
| ภาพรวม | สถานะบัญชี งานครบกำหนด งานค้าง สถิติแยกช่อง; missing != zero |
| สร้างโพสต์ | เลือก MP4 จากเครื่องเอง, local preview, เลือกปลายทาง, title/caption/hashtags, disclosure/privacy, validation; confirm target snapshot before send |
| ปฏิทิน | เวลาไทย, UTC schedule, provider native scheduling when valid, server queue only when needed; no browser dependency after durable scheduling |
| ประวัติการโพสต์ | per destination status, external ID/link, confirmed time, safe error, manual confirmation vs API-confirmed; media deletion status |
| คอมเมนต์/ข้อความ | ตามสิทธิ์ provider และเงื่อนไข reply window; no unsolicited automation |
| สถิติ/รายได้ | authorized provider-specific data, definitions, freshness; no invented/unsupported metrics |
| ผู้ช่วย AI | title/caption/hashtag draft; user approves; no separate video-processing service |
| แจ้งเตือน | failed/reconcile/permissions/cleanup retry; avoid duplicates |
| บัญชีและความปลอดภัย | Access owner membership, OAuth connect/revoke, audit and data deletion policy |

## File lifecycle
A file is chosen by the user, not imported from a game API. Preview uses local object URL only and revokes it. No bytes uploaded before explicit approved publication. Future connector should prefer provider-native upload sessions where suitable. If reusable bytes are necessary for multiple channels, retries, provider fetch or scheduling, stage a private object per batch, not searchable assets. Confirm ALL selected destinations; API-confirmed means actual remote post ID and confirmed status; manual completion is owner-attested and labeled separately. Cleanup deletes only temporary server object and preserves history. Partial failure, unknown status, cancellation, scheduled/processing retain bytes; notify owner and allow retry. Explicit abandon workflow and orphan/expiry policy require implementation before staging uploads are enabled. Never silently delete active/failed pending files; owner must explicitly confirm abandonment. No local/remote social post deletion.

## UX
Clear loading/error/empty/disconnected; no mock stats or misleading disabled buttons; accessible touch/keyboard; local draft is not persisted in preview, warn on leaving/reload. Device testing pending.

## Out of scope
No central video library, persistent clips, automatic Creator transfer, FFmpeg, editor/crop/trim/subtitle/variants, permanent R2 storage, public SaaS, scraping, automated engagement.

## v0.1.4 calendar preview
Save multiple metadata plans with shared or separate publish dates in Thailand time, per-platform format/title/caption, edit/delete and calendar by loaded date. Clearly label draft only and missing source. No posting while browser closed until durable activation is implemented; no fake scheduled or published status.
