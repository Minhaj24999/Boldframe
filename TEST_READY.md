# E2E Test Suite Ready

## Test Runner
- Command: `node e2e/runner.js` (run from `d:\Antigravity\BoldFrame`, or `npm test` from `d:\Antigravity\BoldFrame\e2e`; `--tier=1|2|3|4` for tiered execution; `--self-check` for harness self-check)
- Expected: all 59 tests pass (`total=59, passed=59, failed=0`) with exit code `0` and `backend/src/data/*.json` byte-for-byte restored (`HASH DIFF COUNT: 0`).

## Coverage Summary
| Tier | Count | Description |
|------|------:|-------------|
| 1. Feature Coverage | 24 | 6 isolated happy-path UI + API tests per feature (F1–F4) |
| 2. Boundary & Corner | 24 | 6 boundary, edge & negative validation tests per feature (F1–F4) |
| 3. Cross-Feature | 6 | All 6 pairwise feature combinations (`R1xR2`, `R1xR3`, `R2xR4`, `R2xR3`, `R1xR4`, `R3xR4`) |
| 4. Real-World Application | 5 | 5 multi-feature end-to-end Admin + Storefront workflows (`T4-01`–`T4-05`) |
| **Total** | **59** | |

## Feature Checklist
| Feature | Tier 1 | Tier 2 | Tier 3 | Tier 4 |
|---------|:------:|:------:|:------:|:------:|
| F1: R1 Dynamic Category, Sub-Category & Season Dropdowns ("Others / Add New") | 6 | 6 | ✓ | ✓ |
| F2: R2 Per-Product Size Range Selection (`3XL`–`14XL` & `44`–`66` Start/End Size) | 6 | 6 | ✓ | ✓ |
| F3: R3 Admin Hero Slider & Offer/Promotion Management | 6 | 6 | ✓ | ✓ |
| F4: R4 Custom Garment Size Chart Management & Dynamic Size Guide | 6 | 6 | ✓ | ✓ |
