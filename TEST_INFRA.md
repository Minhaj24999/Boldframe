# E2E Test Infra: BoldFrame Production Store Update (R1–R4)

## Test Philosophy
- Opaque-box, requirement-driven verification derived from `ORIGINAL_REQUEST.md` and `PROJECT.md` public interfaces (`GET /api/*`, `/api/admin/*`, Admin Panel UI, Storefront UI). No dependency on internal implementation state.
- Methodology: Category-Partition + Boundary Value Analysis + Pairwise Combinatorial Testing + Real-World Application Workload Testing.
- Zero data pollution: automatic snapshot and SHA-256-verified restore of all `backend/src/data/*.json` files before and after the run and between individual tests.

## Feature Inventory
| # | Feature | Source (requirement) | Tier 1 | Tier 2 | Tier 3 |
|---|---------|---------------------|:------:|:------:|:------:|
| 1 | R1: Dynamic Category, Sub-Category & Season Dropdowns ("Others / Add New") | `ORIGINAL_REQUEST.md §R1`, `PROJECT.md §1` | ≥5 (6) | ≥5 (6) | ✓ |
| 2 | R2: Per-Product Size Range Selection (`3XL`–`14XL` & `44`–`66` Start/End Size) | `ORIGINAL_REQUEST.md §R2`, `PROJECT.md §2` | ≥5 (6) | ≥5 (6) | ✓ |
| 3 | R3: Admin Hero Slider & Offer/Promotion Management | `ORIGINAL_REQUEST.md §R3`, `PROJECT.md §3` | ≥5 (6) | ≥5 (6) | ✓ |
| 4 | R4: Custom Garment Size Chart Management & Dynamic Size Guide | `ORIGINAL_REQUEST.md §R4`, `PROJECT.md §4` | ≥5 (6) | ≥5 (6) | ✓ |

## Test Architecture
- **Test runner**: `e2e/runner.js` (Node.js)
  - Full live run: `node e2e/runner.js` (or `npm test` in `e2e/`)
  - Tiered live run: `node e2e/runner.js --tier=1|2|3|4`
  - Optional frontend build check: `node e2e/runner.js --build`
  - Harness self-check: `node e2e/runner.js --self-check` (runs Steps `[1/4]`–`[3/4]` static syntax, test count/assertion integrity, and snapshot module verification, followed by Step `[4/4]` live Storefront smoke test via `ServerManager` + `CdpBrowser` with SHA-256 restore verification)
- **Pass/fail semantics**: Exit code `0` iff all executed tests pass AND outer `backend/src/data/*.json` SHA-256 diff count is `0`; non-zero exit code on any assertion failure, uncaught runtime error, or data drift.
- **Runtime isolation**:
  - `e2e/lib/server.js`: Spawns `backend/src/server.js` on ephemeral `127.0.0.1:0` with `NODE_ENV=test`, serving built `frontend/dist/`.
  - `e2e/lib/cdp.js`: Headless Chromium/Edge WebSocket CDP browser driver executing real UI clicks, form inputs, reloads, and DOM assertions.
  - `e2e/lib/snapshot.js` & `e2e/lib/harness.js`: Snapshots all `backend/src/data/*.json` files (`districts.json`, `heroSlides.json`, `orders.json`, `products.json`, `settings.json`, `sizeCharts.json`, `taxonomy.json`), restores state and clears browser storage between tests, and verifies SHA-256 identity on exit.
- **Directory layout**:
  - `e2e/package.json` — E2E scripts (`test`, `self-check`)
  - `e2e/runner.js` — CLI entrypoint, test count & structure validator, outer snapshot guard
  - `e2e/lib/` — `cdp.js`, `harness.js`, `helpers.js`, `server.js`, `snapshot.js`
  - `e2e/tests/` — `tier1.test.js` (24), `tier2.test.js` (24), `tier3.test.js` (6), `tier4.test.js` (5) — **59 tests total**

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | `T4-01`: New Seasonal Line Launch (R1+R2+R3+R4) -> Storefront Express COD Order -> Admin Order Verification | F1, F2, F3, F4 | High |
| 2 | `T4-02`: Numeric Waist Denim Launch, 1-Click Stock Toggle, Edited Chart & Sub-Dhaka COD Order | F2, F4 | High |
| 3 | `T4-03`: Hero Campaign Lifecycle (Create 2 Slides -> Reorder -> Edit -> Deactivate) | F3 | Medium |
| 4 | `T4-04`: Catalog Edit & Custom Taxonomy Cleanup Lifecycle (Create -> Edit Range -> Delete Product & Taxonomy) | F1, F2 | Medium |
| 5 | `T4-05`: Fresh-Session Persistence (Isolated BrowserContext), Bilingual Data & Order Tracking PII Privacy | F1, F2, F3, F4 | High |

## Coverage Thresholds
- **Tier 1 (Feature Coverage)**: ≥5 per feature (24 total across F1–F4)
- **Tier 2 (Boundary & Corner Cases)**: ≥5 per feature (24 total across F1–F4)
- **Tier 3 (Cross-Feature Combinations)**: Pairwise coverage across all 6 feature pairs (`(F1,F2)`, `(F1,F3)`, `(F1,F4)`, `(F2,F3)`, `(F2,F4)`, `(F3,F4)`)
- **Tier 4 (Real-World Application Scenarios)**: ≥5 multi-feature end-to-end application workflows (5 scenarios)
- **Total**: **59 opaque-box E2E tests** (exceeding minimum threshold `11 × 4 + max(5, 4/2) = 49`)
