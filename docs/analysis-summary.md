# Seminar E5 — Quantitative Analysis Summary (`KAN-21`)

- **CI Timing Source:** `results/ci-time-runs.json` (generated `2026-12-16T16:08:37.411Z`)
- **Flat Per-Run CSV:** `results/ci-time-runs.csv`
- **Seeded Bugs Source:** `results/seeded-bugs-runs.json` (generated `2026-12-16T16:11:38.818Z`)
- **Machine & Versions:** `win32/x64` (`10.0.26300`), 16 cores (13th Gen Intel(R) Core(TM) i5-13500H), Node `v22.13.1`, pnpm `10.29.2`, turbo `2.11.14`, measured at git commit `3a1c360`

- **Automated Traceability Verification:** Verified **30** individual `results/raw/*.log` files and **30** `results/ci-time-runs.csv` rows against `results/ci-time-runs.json` with **0 mismatches**.

## 1. Headline Findings

- **Best-case leaf PR speedup (`leaf-web-change`):** Median wall-clock CI time dropped from **48.058 s** (range 17.781–61.162 s, IQR 24.300 s) to **10.066 s** (range 3.436–11.585 s, IQR 6.835 s) — saving **37.992 s (-79.1%, 4.77×)** across `n = 5` independent runs.
- **Diminishing returns with blast radius:** Savings shrink from **-79.1%** on a leaf edit (1/7 packages affected, `4/7` tasks cached) to **-49.7%** on a mid-layer edit (`mid-ui-change`: 14.005 s → 7.042 s, 3/7 packages affected, `3/12` cached) and **-11.2%** on a root edit (`root-types-change`: 13.888 s → 12.333 s, 6/7 packages affected, `1/19` cached).
- **Correctness cost (Seeded Bugs):** **3/6** baseline-detected defects slipped through Change-Based CI as false-green builds (all 3 implicit-dependency/undeclared-env bugs escaped, while all 3 declared-DAG control regressions were caught).

## 2. CI Execution Time Comparison (Baseline vs Change-Based CI)

| Scenario | Runs | Tasks Executed (Cached/Total) | Baseline Median (s) | Baseline Min–Max (s) | Baseline IQR (s) | Change Median (s) | Change Min–Max (s) | Change IQR (s) | Saved (s) | Speedup |
| :--- | ---: | :---: | ---: | :---: | ---: | ---: | :---: | ---: | ---: | ---: |
| `leaf-web-change` | 5 | Base 0/21 · Chg 4/7 | 48.058 s | 17.781–61.162 s | 24.300 s | 10.066 s | 3.436–11.585 s | 6.835 s | 37.992 s | 79.1% (4.77×) |
| `mid-ui-change` | 5 | Base 0/21 · Chg 3/12 | 14.005 s | 13.375–14.191 s | 0.664 s | 7.042 s | 6.806–14.040 s | 3.873 s | 6.963 s | 49.7% (1.99×) |
| `root-types-change` | 5 | Base 0/21 · Chg 1/19 | 13.888 s | 13.296–17.570 s | 2.472 s | 12.333 s | 11.893–12.713 s | 0.620 s | 1.555 s | 11.2% (1.13×) |

### Observation on Initial Windows Cold-Run Variance

In `leaf-web-change`, Baseline runs 1–4 took `46.895–61.162 s` before dropping to `17.781 s` on run 5 (IQR `24.300 s`), whereas subsequent `mid-ui-change` and `root-types-change` full-workspace baselines stabilized at medians `14.005 s` and `13.888 s`. Similarly, `mid-ui-change` Change run 3 spiked to `14.040 s` versus `6.806–7.495 s` on the other four runs. All 30 raw runs are retained verbatim without outlier removal so that every reported median and spread remains 100% reproducible from `results/raw/*.log`.

## 3. Seeded Bugs Detection Matrix

Summary: **3/6** baseline-detected defects slipped through Change-Based CI (`3/6` caught by Change-Based CI).

| Bug ID | Description | Baseline (`ci:baseline`) | Change (`ci:change`) | Slipped Through? | Technical Root Cause |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `env-tax-rate-stale-cache` | APP_TAX_RATE changed without turbo.json globalEnv | Caught (Red) | Missed (Green) | **Yes** | Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv |
| `implicit-root-json-config` | shared/discount-rules.json mutated without turbo.json globalDependencies | Caught (Red) | Missed (Green) | **Yes** | turbo --affected executed 0 packages because shared/discount-rules.json lies outside workspace packages and globalDependencies |
| `undeclared-cross-package-dep` | Implicit runtime contract from @monorepo/admin to @monorepo/api omitted from apps/admin/package.json | Caught (Red) | Missed (Green) | **Yes** | turbo --affected tested only @monorepo/api and skipped @monorepo/admin because @monorepo/api was missing from apps/admin/package.json dependencies |
| `control-leaf-web-regression` | Control (Leaf 1/7 packages): Checkout heading regression in apps/web/src/index.ts | Caught (Red) | Caught (Red) | No | Declared leaf package diff in apps/web invalidated cache and failed @monorepo/web#test under --affected (1/7 packages) |
| `control-mid-ui-regression` | Control (Mid-layer 3/7 packages): HTML escaping regression in packages/ui/src/index.ts | Caught (Red) | Caught (Red) | No | Declared workspace DAG propagated packages/ui change across 3/7 affected packages (ui, web, admin) and failed tests |
| `control-root-types-regression` | Control (Root 6/7 packages): VIP tier validation regression in packages/types/src/index.ts | Caught (Red) | Caught (Red) | No | Declared workspace DAG propagated packages/types change across 6/7 affected packages and failed @monorepo/types#test |

## 4. 1-to-1 Raw Log Traceability Table

Every reported metric maps directly to raw files committed under `results/`:

| Reported Metric / Row | Exact Value | JSON Path & Individual Raw Log Proof |
| :--- | :--- | :--- |
| `leaf-web-change` Baseline Median (Range; IQR) | 48.058 s (17.781–61.162 s; IQR 24.300 s) | `results/ci-time-runs.json#scenarios[0].baselineSeconds` (median: `results/raw/leaf-web-change-baseline-run-3.log`, min: `results/raw/leaf-web-change-baseline-run-5.log`, max: `results/raw/leaf-web-change-baseline-run-1.log`) |
| `leaf-web-change` Change Median (Range; IQR) | 10.066 s (3.436–11.585 s; IQR 6.835 s) | `results/ci-time-runs.json#scenarios[0].changeSeconds` (median: `results/raw/leaf-web-change-change-run-3.log`, min: `results/raw/leaf-web-change-change-run-5.log`, max: `results/raw/leaf-web-change-change-run-1.log`) |
| `mid-ui-change` Baseline Median (Range; IQR) | 14.005 s (13.375–14.191 s; IQR 0.664 s) | `results/ci-time-runs.json#scenarios[1].baselineSeconds` (median: `results/raw/mid-ui-change-baseline-run-2.log`, min: `results/raw/mid-ui-change-baseline-run-3.log`, max: `results/raw/mid-ui-change-baseline-run-4.log`) |
| `mid-ui-change` Change Median (Range; IQR) | 7.042 s (6.806–14.040 s; IQR 3.873 s) | `results/ci-time-runs.json#scenarios[1].changeSeconds` (median: `results/raw/mid-ui-change-change-run-2.log`, min: `results/raw/mid-ui-change-change-run-4.log`, max: `results/raw/mid-ui-change-change-run-3.log`) |
| `root-types-change` Baseline Median (Range; IQR) | 13.888 s (13.296–17.570 s; IQR 2.472 s) | `results/ci-time-runs.json#scenarios[2].baselineSeconds` (median: `results/raw/root-types-change-baseline-run-5.log`, min: `results/raw/root-types-change-baseline-run-1.log`, max: `results/raw/root-types-change-baseline-run-3.log`) |
| `root-types-change` Change Median (Range; IQR) | 12.333 s (11.893–12.713 s; IQR 0.620 s) | `results/ci-time-runs.json#scenarios[2].changeSeconds` (median: `results/raw/root-types-change-change-run-4.log`, min: `results/raw/root-types-change-change-run-1.log`, max: `results/raw/root-types-change-change-run-3.log`) |
| `env-tax-rate-stale-cache` Outcome | baselineCaught=true, changeCaught=false, slippedThrough=true | `results/seeded-bugs-runs.json#scenarios[0]` |
| `implicit-root-json-config` Outcome | baselineCaught=true, changeCaught=false, slippedThrough=true | `results/seeded-bugs-runs.json#scenarios[1]` |
| `undeclared-cross-package-dep` Outcome | baselineCaught=true, changeCaught=false, slippedThrough=true | `results/seeded-bugs-runs.json#scenarios[2]` |
| `control-leaf-web-regression` Outcome | baselineCaught=true, changeCaught=true, slippedThrough=false | `results/seeded-bugs-runs.json#scenarios[3]` |
| `control-mid-ui-regression` Outcome | baselineCaught=true, changeCaught=true, slippedThrough=false | `results/seeded-bugs-runs.json#scenarios[4]` |
| `control-root-types-regression` Outcome | baselineCaught=true, changeCaught=true, slippedThrough=false | `results/seeded-bugs-runs.json#scenarios[5]` |

## 5. Generated High-Resolution Charts

- `docs/charts/ci-time-comparison.png` (vector source: `docs/charts/ci-time-comparison.svg`) — Median CI wall-clock time (s) with min–max spread whiskers and task cache counts.
- `docs/charts/seeded-bugs-matrix.png` (vector source: `docs/charts/seeded-bugs-matrix.svg`) — Baseline vs Change-Based CI defect detection matrix (`3/6` slip-throughs vs `3/3` controls caught).
