# Draft assistant and manual handoff (v0.1.9)

A useful local step while real publishing remains disabled. No external AI, no video/audio analysis, no automatic translation, no trends/reach claims. Creator enters topic, actual moment, optional series/question and up to five relevant hashtags. Deterministic per-platform drafts respect the short-content validator, preserve factual input, prefer fewer tags, keep keyword tags separate on YouTube; optional series omitted from title if too long but retained in description. Default apply fills only empty fields of selected destinations; explicit overwrite control is available. Always editable and reviewable before saving.

- Composer: open the helper after selecting destinations; title can be taken from the plan. Standalone "ผู้ช่วยข้อความ" opens a new composer for four destinations with draft text. This intentionally replaces the placeholder AI navigation label until actual AI integration exists.
- Calendar: open exact posting text and copy title/caption/keywords separately (clipboard requires secure browser context, selectable fallback). This is a manual handoff, not a publish action or a manual completion record.
- Reuse a plan as a new clip: copy format, selected destinations and editable text only; clear identity, revision, label, source filename, source metadata, both local and UTC schedule, approval. No automatic duplicate publish and no copy of video. Review/update text for each new clip.
- No changes to D1 schemas or private auth boundary. Demo metadata remains in tab. No source bytes, API tokens, network AI or publishing effects. Future AI opt-in must be separate, require consent, use minimal input, and validate suggestions before applying; no use of unapproved viewer data.

Tests cover deterministic facts, Thai/Unicode tag handling, platform fields, preserving edits, source-free reuse, manual text assembly and end-to-end Chrome flows on all viewport sizes. This is not an implementation of actual scheduling, remote confirmation, or storage.

The standalone helper requests confirmation before replacing an unsaved composer draft; it never changes persisted plans. For the in-composer helper, the overwrite control is explicit and defaults off.
