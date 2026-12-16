# AWAD Seminar — Topic E5: Monorepos, Build Cache & Change-Based CI

Reproducible empirical benchmark comparing **Full Uncached CI** (`ci:baseline`) against **Cached + Change-Based CI** (`ci:change`) in a 7-package TypeScript monorepo powered by Turborepo (`turbo@2.11.14`) and `pnpm@10.29.2`.

- **Repository:** https://github.com/tqthienda1/AWAD-Seminar
- **Research Question:** *How does switching from full, uncached CI to cached, affected-only CI change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?*

---

## 1. Prerequisites & Verified Tool Versions

| Tool | Verified Version | Notes |
| :--- | :--- | :--- |
| **Node.js** | `v22.13.1` | Target LTS runtime (`node --version`) |
| **pnpm** | `10.29.2` | Declared in `packageManager` (`pnpm --version`) |
| **Git** | `2.x+` | Required for isolated repo snapshots and `--affected` diffing |
| **Turborepo** | `2.11.14` | Installed via `pnpm-lock.yaml` (`pnpm exec turbo --version`) |
| **TypeScript / Vitest / ESLint** | `5.9.3` / `3.2.7` / `9.39.5` | Installed via `pnpm-lock.yaml` |

---

## 2. Quick Start — Fresh Clone to Measurement (1 Command)

Run the following commands from a completely fresh clone:

```bash
git clone https://github.com/tqthienda1/AWAD-Seminar.git
cd AWAD-Seminar
pnpm install --frozen-lockfile
pnpm run measure
```

> **Note:** On Windows, `pnpm run measure` executes inside a temporary directory (`%TEMP%\awad-seeded-bugs-*`) without modifying tracked files in your working copy. A full 5-run benchmark plus 6 seeded-bug scenarios typically takes **10–20 minutes** depending on CPU and disk speed.

---

## 3. Measurement Protocol

To prevent warm-cache contamination and working-tree pollution, `scripts/measure.mjs` clones all git-tracked files into an isolated temporary repository before running:

1. **Baseline (`ci:baseline` — Cold, Uncached, Full Workspace):**
   - Before **every** timed run, all `.turbo/`, `**/dist/`, and `*.tsbuildinfo` artifacts are deleted via `pnpm run clean`.
   - Executes `pnpm exec turbo run build lint test --cache=local:` across all **21 tasks** (7 packages × `build`, `lint`, `test`) with cache reads and writes disabled (`0/21` cached).
2. **Change-Based + Cache (`ci:change` — Warm-Base Cache + PR Diff):**
   - Resets the isolated repo to `main` and warms `.turbo/cache` on `main` (`pnpm exec turbo run build lint test --cache=local:rw`, untimed).
   - Creates branch `pr-change`, commits a unique non-breaking export marker (`export const MEASURE_RUN_MARKER = "change-run-<n>";`) to the scenario's target file, and times `pnpm exec turbo run build lint test --affected --cache=local:rw` with `TURBO_SCM_BASE=main` and `TURBO_SCM_HEAD=HEAD`.
   - Because each run introduces a distinct commit, the affected package(s) always rebuild, lint, and test while unchanged upstream `^build` dependencies hit the base-branch cache.
3. **Timing Scenarios (5 independent runs each by default):**
   - `leaf-web-change`: edits `apps/web/src/index.ts` (1/7 packages affected; 7 planned tasks, 4 upstream cached).
   - `mid-ui-change`: edits `packages/ui/src/index.ts` (3/7 packages affected: `ui`, `web`, `admin`; 12 planned tasks, 3 upstream cached).
   - `root-types-change`: edits `packages/types/src/index.ts` (6/7 packages affected; 19 planned tasks, 1 upstream cached).
4. **Seeded Bugs Suite (6 scenarios):**
   - Runs `runSeededBugs()` from `scenarios/seeded-bugs/index.mjs` across 3 slip-through fault classes (`env-tax-rate-stale-cache`, `implicit-root-json-config`, `undeclared-cross-package-dep`) and 3 DAG control regressions (`leaf`, `mid`, `root`).

---

## 4. `results/` Output Files

Running `pnpm run measure` writes all raw and aggregated outputs into `results/`:

| Path | Description |
| :--- | :--- |
| `results/ci-time-runs.json` | Canonical timing dataset (machine info, protocol, per-run timings, median, min–max spread, IQR, cache counts, raw log paths) |
| `results/ci-time-runs.csv` | Flat per-run table (`scenarioId,config,run,durationSeconds,exitCode,tasksCached,tasksTotal,logFile`) |
| `results/seeded-bugs-runs.json` | Canonical seeded-bug evaluation matrix (`baselineCaught`, `changeCaught`, `slippedThrough`, `reason`) |
| `results/raw/*.log` | Complete raw Turbo stdout/stderr logs with metadata headers for all 30 timed runs |

---

## 5. Committed Reference Results

Recorded on `win32/x64` (`10.0.26300`), `13th Gen Intel(R) Core(TM) i5-13500H` (16 cores), Node `v22.13.1`, pnpm `10.29.2`, turbo `2.11.14` (`results/ci-time-runs.json` & `results/seeded-bugs-runs.json`):

### CI Execution Time (`n = 5` independent runs per scenario)

| Scenario | Baseline Median (Min–Max) | Baseline IQR | Change Median (Min–Max) | Change IQR | Saved (Median) | Speedup |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `leaf-web-change` | **48.058 s** (17.781–61.162 s) | 24.300 s | **10.066 s** (3.436–11.585 s) | 6.836 s | 37.992 s | **79.1%** |
| `mid-ui-change` | **14.005 s** (13.375–14.191 s) | 0.664 s | **7.042 s** (6.806–14.040 s) | 3.873 s | 6.963 s | **49.7%** |
| `root-types-change` | **13.888 s** (13.296–17.570 s) | 2.472 s | **12.333 s** (11.893–12.713 s) | 0.620 s | 1.555 s | **11.2%** |

> Absolute wall-clock durations vary across hardware and OS process scheduling (for example, cold startup and antivirus scanning on Windows cause wider spread on initial runs), while task counts (`0/21` baseline vs `4/7`, `3/12`, `1/19` cached under `--affected`) and relative speedup ordering (`leaf > mid > root`) remain consistent.

### Seeded Bugs Detection Matrix (`3/6` slipped through Change-Based CI)

| Bug ID | Baseline (`ci:baseline`) | Change (`ci:change`) | Slipped Through? |
| :--- | :---: | :---: | :---: |
| `env-tax-rate-stale-cache` | Caught (Red) | Missed (Green) | **Yes** |
| `implicit-root-json-config` | Caught (Red) | Missed (Green) | **Yes** |
| `undeclared-cross-package-dep` | Caught (Red) | Missed (Green) | **Yes** |
| `control-leaf-web-regression` | Caught (Red) | Caught (Red) | No |
| `control-mid-ui-regression` | Caught (Red) | Caught (Red) | No |
| `control-root-types-regression` | Caught (Red) | Caught (Red) | No |

---

## 6. CLI Options & Related Commands

```bash
# Custom run count or output directory (use >= 5 for rubric compliance)
node scripts/measure.mjs --runs 5 --out-dir results

# Filter timing scenarios or skip seeded bugs during quick checks
node scripts/measure.mjs --runs 1 --scenario leaf-web-change --skip-seeded-bugs

# Run seeded bugs suite standalone
node scenarios/seeded-bugs/index.mjs --out results/seeded-bugs-runs.json

# Run seeded-bugs unit & integration tests
pnpm exec vitest run scenarios/seeded-bugs/seeded-bugs.test.mjs

# Clean local .turbo caches, dist/ outputs, and tsbuildinfo files
pnpm run clean
```

---

## 7. Further Documentation

- [Experiment Specification](docs/experiment-spec.md)
- [Seeded Bugs & Control Scenarios](docs/seeded-bugs.md)
- [Official Sources & Tool Checks](docs/sources.md)
- [Technical Report](REPORT.md)
