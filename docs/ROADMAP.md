# Roadmap — implementation milestones

Priority P0 safety/functionality, P1 workflow quality, P2 optimization. Versions are planned release labels, not already released. Each milestone: PR + tests + security review + documented limitation; no release if a required acceptance test fails. Keep independent feature flags so one provider cannot block others.

## M0 — Foundation (v0.1)
- [x] P0: product scope and architecture, platform register, UX navigation, pure state/capability rules, migration draft, CI config
- [ ] P0: generate reviewed lockfile; reproducible npm ci, dependency/security checks
- [x] P0: code for verified Access JWT, workspace membership, exact origin mutations, deny-by-default Worker
- [ ] P0: provision isolated staging bindings, configure real Access/owner membership and validate live domain; no direct origin access
- [x] P0: SQLite migration, tenant isolation, signed JWT/auth bypass, expired token and preview media tests
- [ ] P0: real D1/R2 integration and live Access smoke checks; rate limits, audit and lockfile
- [ ] P1: responsive dashboard, real empty/loading/error states, accessibility, device tests iPad/Safari
- Exit: protected staging with no real social credential, migrations validated, checks green, no accidental publish endpoints

## M1 — Media library (v0.2)
- [x] P0 slice: authenticated private R2 MP4 import (16 MiB preview cap), server SHA-256, scoped dedup/list/download and Thai UI; not multipart or release-ready
- [ ] P0: staging validation of this slice; total quota, cleanup/reconciliation, real codec validation and audit
- [ ] P0: R2 private storage, D1 asset metadata, initiate/sign/complete multipart, abort and garbage collection, verified server-side checksum, duplicate handling
- [ ] P0: authenticated upload from SimVerse and local files; one stable transfer ID; resume, progress, retry, quota and validation
- [ ] P1: search, tags, thumbnail/preview, trash/restore, lifecycle budget
- [ ] P1: non-destructive variants, trim/crop, preset 16:9 / 9:16 / 1:1, safe area and cover
- Exit: interrupted/resumed upload yields one asset; corrupt/oversized rejected; original unchanged; no cross-workspace access; large video browser/iPad verified

## M2 — Publish engine + YouTube (v0.3)
- [ ] P0: compose draft + per-account targets, immutable approved snapshot/hash, UTC scheduling, outbox, queue and lease fencing
- [ ] P0: Google OAuth least scopes, encrypted refresh tokens, revoke, account discovery
- [ ] P0: resumable uploads, quota check, privacy and made-for-kids/disclosures; read-only reconciliation; one success per intent
- [ ] P0: status/publishAt, cancellation boundary, bounded retry with jitter, DLQ, operator recovery, notification
- [ ] P1: list own videos and comments, read/reply permission, report Analytics
- Exit: test private/unlisted sandbox clip only with explicit user consent; simulate duplicate queue, timeout after upload, rate limit, expired token, restart; no duplicate or false success; production app review/policy checks

## M3 — Meta (v0.4)
- [ ] P0: Page OAuth/account selection, Page/Reels adapter, verified webhook and polling, account permission gate
- [ ] P0: Instagram Login Professional account, media container/publish/status lifecycle, expired container handling, scheduling
- [ ] P1: comments/moderation, Insights and allowed inbox/reply windows, pagination and rate limits
- [ ] P0: evidence of required app access/review; feature flags for each account capability
- Exit: test with approved role/test assets; independently confirm post IDs; no duplicate after timeout; revoked permission blocks send; signed webhook replay dedup; messages respect windows

## M4 — TikTok (v0.5)
- [ ] P0: default manual export workflow: copy editable text, download original/variant, official publishing instructions, manual submitted vs verified status
- [ ] P0: assess Business Accounts API eligibility and apply for permitted owned-account use; no Direct Post internal integration
- [ ] P0: only if approved, adapter with granted scopes, preflight, status/reconcile, rate limits, rights/disclosures, comments and insights as approved
- Exit: denied/absent grants never trigger automatic publish; manual fallback works regardless of approval; if approved test an authorized account explicitly; no scraping or private-only workaround

## M5 — Inbox and Analytics (v0.6)
- [ ] P1: normalized view with platform provenance, metric definitions/units/currency/time period; distinct snapshots and freshness
- [ ] P0: retention/refresh/deletion and revocation, data minimization, policy-compatible exports and separation (especially YouTube)
- [ ] P1: comment queues, manual response/approval, platform-limited moderation; safe support for Meta conversation rules
- [ ] P1: per-channel insights, best-performing clips within same provider, trend comparisons without prohibited cross-provider composites
- Exit: missing data is unavailable not zero; date/definition shown; provider fixtures verified; delete/revoke policy tests; no spam or automatic sending

## M6 — Creator AI and media (v0.7)
- [ ] P1: separate FFmpeg worker, safe limits, transformation snapshots, retry and cleanup, thumbnails/subtitles
- [ ] P1: AI provider interface and opt-in, caption/hashtag/title variants, suggested crop/keyframes; editable before approval
- [ ] P0: no viewer PII/provider-restricted data sent to AI; rights and cost controls; no auto publishing
- Exit: compare original vs output, no quality degradation beyond preset, cancellation and timeout; AI suggestions never trigger side effects

## M7 — Production (v1.0)
- [ ] P0: staging soak, backup/restore drill, token rotation, audit, monitoring, DLQ runbook, quota/cost alerts, rollback
- [ ] P0: full auth and data-isolation review, API review per capability, privacy/deletion policy, dependency lock
- [ ] P0: real account consent and explicit publishing approval; production deploy with feature flags; test mobile/iPad/desktop, accessibility and locale
- [ ] P1: performance, large file limits, pagination and sync, owner onboarding
- Exit: all required checks green; verified production deployment commit; no unsupported API advertised; operator can recover partial failure safely

## Order and parallel work
M0 -> M1 -> M2 -> M3. Start app review in parallel during M0/M1 because approval may take time; M4 manual fallback can ship before approvals. M5 and M6 can proceed against mocks/local assets while reviews are pending. Never require all 4 platforms approved to ship safe subsets.

## Definition of done
Feature code, tests (unit/integration/e2e as needed), docs, API policy and data handling review, localized errors, accessibility, explicit unavailable state, rollback/migration strategy, verified CI and no secret committed. For production, verify provider real status and deployment, not just CI.
