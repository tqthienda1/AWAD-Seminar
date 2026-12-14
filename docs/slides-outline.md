# Seminar E5 — English Slide Deck Blueprint (`slides.pdf` for `KAN-23`)

> **Rule:** Export final deck as `slides.pdf` at repository root **only after** plugging in verified numbers from `results/ci-time-runs.json`, `results/seeded-bugs-runs.json`, and `docs/analysis-summary.md` (`KAN-20` + `KAN-21`), and reconciling wording with `REPORT.md` (`KAN-22`).

---

## Slide 1 — Title & Research Question
- **Title:** Build Caching & Change-Based CI in a TypeScript Monorepo
- **Subtitle:** Seminar Topic E5 · `https://github.com/tqthienda1/AWAD-Seminar`
- **Team:** Trần Quốc Thiện · Thịnh Nguyễn Đặng Đức · Long Ngô Bảo
- **Research Question:**
  > *How does switching from full, uncached CI to cached, affected-only CI change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?*

## Slide 2 — Monorepo Fixture (7 Packages, 3-Layer DAG)
- **Layer 1 (Roots):** `@monorepo/config`, `@monorepo/types`
- **Layer 2 (Shared):** `@monorepo/utils`, `@monorepo/ui`
- **Layer 3 (Apps):** `@monorepo/web`, `@monorepo/admin`, `@monorepo/api` (+ runtime `shared/discount-rules.json`)
- **21 Tasks Total:** `build` (`tsc`), `lint` (`eslint`), `test` (`vitest run`) across 7 packages.

## Slide 3 — Baseline vs Change & Controlled Variables
- **Single Controlled Variable:**
  - **Baseline (`ci:baseline`):** `turbo run build lint test --cache=local:` (21 tasks, no cache read/write).
  - **Change (`ci:change`):** `turbo run build lint test --affected` (local `.turbo/cache` + git diff selection).
- **Held Fixed:** Same machine, Node/pnpm/Turbo versions (`turbo@2.11.14`, `pnpm@10.29.2`, `ts@5.9.3`, `vitest@3.2.7`, `eslint@9.39.5`), default concurrency, `>= 5` independent runs per scenario.

## Slide 4 — CI Time Results (Median & Spread)
- **Visual:** Embed `docs/charts/ci-time-comparison.svg` (exported PNG/SVG).
- **Headline Metric:** `[PENDING: Leaf/Mid/Root median (s), min–max spread (s), and % saved from results/ci-time-runs.json]`

## Slide 5 — Seeded Bugs: What Slips Through Change-Based CI?
- **Visual:** Embed `docs/charts/seeded-bugs-matrix.svg` (exported PNG/SVG).
- **3 Slip-Throughs (Baseline Caught / Change Missed):**
  1. Undeclared `APP_TAX_RATE` (`loose` env mode) → stale `.turbo/cache` hit.
  2. `shared/discount-rules.json` omitted from `globalDependencies` → `0` affected packages.
  3. Undeclared `@monorepo/api` edge in `apps/admin/package.json` → `@monorepo/admin` skipped.
- **3/3 Control Cases Caught:** Direct edits in `apps/web` (1/7), `packages/ui` (3/7), `packages/types` (6/7).

## Slide 6 — Trade-offs & When NOT to Use
- **Costs:** Maintenance of `globalEnv` / `globalDependencies` / `inputs`, cache disk usage, cache poisoning risk.
- **When NOT to Use:** Small/fast repos, frequent root edits, or untracked runtime/env/filesystem dependencies.

## Slide 7 — Recommendation
- Use `--affected` + build cache on PRs **with** explicit `globalEnv` & `globalDependencies` declarations.
- Retain full uncached `ci:baseline` on `main` pushes as a release safety gate.
