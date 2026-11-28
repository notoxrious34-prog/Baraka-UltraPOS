# Readiness open items — decision briefing (updated 2026-11-28, TASK-DOC-049)

Two of three items below are **RESOLVED by owner decision 2026-11-24** (implemented
`73495ae` + `c46bf81`); the companion item stays OPEN. This file is kept as the
resolution record — the blocking questions no longer apply to items 1–2.

## 1. Idle fiscal seam (`XS`) — RESOLVED (`73495ae`, owner decision 2026-11-24)

**Resolution:** fiscal year is pinned to the cart-opening moment
(`crates/commands/src/ipc/sales.rs:37` — "Parse the cart-opened moment (XS fiscal-year pin)";
`crates/application/src/use_cases/sales.rs` + `sqlite_checkout_repository.rs` carry the
cart-opened year into the atomic checkout).

**In the repo:** `timbre_centimes` is a first-class money field on finalized
documents (`crates/domain/src/sales/document.rs:239`); `timbre_enabled` and
fiscal keys live behind `FiscalSettingsPort`
(`crates/application/src/ports.rs:1822`); checkout computes the stamp through
the atomic path. Nothing named "idle" or "seam" exists anywhere.
**Candidate reading:** the stamp behavior when the till sits idle across a
fiscal boundary (midnight / year rollover with an open cart or open cash
session): which `fiscal_year` and which stamp table apply — the cart's
creation moment or the finalization moment?
**Question for owner:** on New Year's night with an open cart, does the
finalized ticket take the new year's sequence + stamp (finalization
moment), or the old year's (cart creation)?

## 2. `BRK-124` counter sync — RESOLVED (`c46bf81`, owner decision 2026-11-24)

**In the repo:** gapless per-type-per-year sequences in
`document_sequences` via `allocate_in_tx`
(`sqlite_document_sequence_repository.rs`), overflow at 999_999, allocated
inside the atomic checkout transaction. Matrix/série flows create no
documents and consume no sequence numbers.
**Candidate readings:** (a) after a backup restore or external import,
`last_sequence` must resync to `MAX(existing numbers)` to avoid
collision/gap; (b) a repair/admin screen showing per-type counters with a
resync action.
**Question for owner:** is BRK-124 the post-restore resync (automatic,
inside the restore path) or an admin repair screen — or something else
entirely?

**Resolution:** shipped as two-till USB sync v1 (`c46bf81`): `BARAKA-SYNC-1`
JSONL package + `sync_outbox` (migration `0026`) + `sync_export_package` /
`sync_import_package` + `SyncSection` in the backups tab (FR/AR, v1 scope
notice); atomic fail-closed import, importer-wins stock with radar warnings.

## 3. Owner reading companion (dual-mode, LAN-only)

**In the repo:** no companion app, no LAN server, no sync protocol. The
desktop is offline-first with a single SQLite file; the updater endpoint
is the only network surface.
**Candidate reading:** a read-only phone/tablet view (today's sales, cash
position, alerts) served over the shop LAN by an opt-in read-only HTTP
endpoint on the till, plus a static-export mode (generic catalog export exists;
`DSN-117` WhatsApp/PDF assortment itself is NOT implemented — see ROADMAP Wave 5).
**Question for owner:** phone app on the same Wi-Fi (needs a new LAN
surface + auth story), or static PDF/WhatsApp exports only (no new
surface)? The first is a project of its own; the second is days.

## 4. Already-owner-side (no question, awaiting action)

- `.sig` key ceremony + trial install → runbook
  `docs/operations/local-signing.md` ready; key stays outside the repo.
- `PRT-06` field session → needs the physical printer on the counter.
