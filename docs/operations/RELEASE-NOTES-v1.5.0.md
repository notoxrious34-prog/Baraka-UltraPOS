# Release Notes — Baraka UltraPOS v1.5.0

- Version: **v1.5.0**
- Date: 2026-11-30
- Baseline: `5ebb7ce` (REL-1.5.0 version bump) on top of `db8ac69`
  (DOC-053 wave closure) — the full sovereign wave `BRK-134 ← BRK-144`.
- Status: **SIGNED BUILD — G8-OK** (`npm run release:verify`, EXIT:0).
  Owner publish step: `gh release create v1.5.0` (below).

## Verification metrics (on the release baseline)

- Rust workspace: `cargo test --workspace -j 2` → `EXIT:0`, 91 suites,
  0 failed (`cargo fmt --check` + `cargo clippy --all-targets
  --all-features -D warnings` clean).
- Frontend: **128 Vitest files, `exit 0`** (1150 tests),
  `tsc --noEmit` 0 errors, `eslint --max-warnings 0` clean,
  `vite build` ✓ 6.39s.
- Release build: `npx tauri build` (CARGO_BUILD_JOBS=2) compiled
  `ultrapos.exe` v1.5.0 in 4m 38s; NSIS bundling finished.

## Signed-deliverable section (evidence chain)

| Artifact | bytes | SHA-256 |
|---|---|---|
| `Baraka UltraPOS_1.5.0_x64-setup.exe` | 305086467 | `3b4d660637f87fc067be06934a041ab7323ee60d831ba7d9156d43b563d02a5f` |
| `Baraka UltraPOS_1.5.0_x64-setup.exe.sig` | 448 | `b3bc0edd3e90d311fc2114a1dcbad0a71c88ca6ba41e1c1dbbaba466edf3d3fc` |
| `latest.json` | 756 | `40eb18babd7790e7cb0a892284c7e2210928ffe8046b848e4978365ceec88051` |

`npm run release:verify` on this tree: `G8-OK: installer + .sig +
latest.json present` (EXIT:0). Pubkey in `tauri.conf.json` byte-matches
the live `baraka.key.pub`, so shop-PC verification succeeds.

## Highlights — sovereign wave BRK-134..BRK-144

1. **Cash rounding (PROP-06)** — all-cash tenders round to the whole dinar
   (`ROUND_HALF_UP`, `|delta| <= 50` centimes, auditable `cash_rounding`
   field); card/split-tender totals untouched at centime precision.
2. **Cash-clean starter pack** — all 300 TTC prices are whole 5 DZD
   multiples with zero centimes; margin band 15–40% preserved.
3. **Catalog honesty (OBS-05)** — `Chargement du catalogue…` instead of a
   false `0 produits` on the first read.
4. **Zero-float guard (OBS-06)** — opening a session with
   `Fond de caisse == 0` demands an explicit checkbox confirmation.
5. **Pinnable quick chips (OBS-08)** — empty `Alt+1..8` slots show
   `+ Épingler` and open the pin picker focused on that slot.
6. **Supplier picker (BRK-137)** — searchable picker with `+ Nouveau`
   replaces UUID paste on BC/BR/FF/payment; empty-directory guards +
   4-step store setup checklist.
7. **Version injection (BRK-138)** — About screen reads the unified
   `package.json` version (`1.5.0` live via `__APP_VERSION__`).
8. **Instant unification (BRK-139)** — all document surfaces on
   `formatInstant(locale)`; labelled filter dimensions.
9. **AA contrast (BRK-140)** — `slate-500` micro-headers/light+dark,
   verified by screenshots.
10. **Money twins collapsed (BRK-141)** — six `fmtAmount` copies into one
    `formatMoneySafe`.
11. **i18n split (BRK-144)** — `i18n.ts` 3225 → 57-line barrel +
    `i18n/fr.ts` + `i18n/ar.ts` (1446/1446 key parity); thinned
    `CatalogModule` / `PrinterSettingsTab` / `CheckoutModal` by verbatim
    extraction, zero behaviour change.

## Publish commands (executed 2026-11-30)

```powershell
# Signing (executed — password held as transient env only, never stored)
$env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "$env:USERPROFILE\.tauri\baraka.key" -Raw
$env:CARGO_BUILD_JOBS = "2"
npx tauri build                          # EXIT:0, .sig produced
npm run release:verify                   # G8-OK + 3 artifact lines
npm run release:latest -- --tag v1.5.0    # latest.json regenerated, then again with --asset-name dotted + gh release upload --clobber
gh release create v1.5.0 target/release/bundle/nsis/Baraka*1.5.0*.exe* target/release/bundle/latest.json --title "v1.5.0" --notes-file docs/operations/RELEASE-NOTES-v1.5.0.md
gh release view v1.5.0                    # verify: not draft/prerelease
```

Then on the shop PC: Settings → Update Center → Check → Install
(signature verified against the `tauri.conf.json` pubkey).
