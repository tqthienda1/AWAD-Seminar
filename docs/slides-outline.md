# Seminar E5 — English Slide Deck Blueprint (`slides.pdf` for `KAN-23`)

Generated from verified committed measurements in `results/ci-time-runs.json` (`2026-12-16T16:08:37.411Z`), `results/seeded-bugs-runs.json` (`2026-12-16T16:11:38.818Z`), and `docs/analysis-summary.md` (`KAN-21`).

---

## Slide 1 — Title & Research Question
- **Title:** Monorepos: Build Caching & Change-Based CI
- **Subtitle:** Seminar Topic E5 · `https://github.com/tqthienda1/AWAD-Seminar` · CSC13114 · 23KTPM1
- **Team:** Trần Quốc Thiện · Thịnh Nguyễn Đặng Đức · Long Ngô Bảo
- **Research Question:** *How does switching from full, uncached CI to cached, affected-only CI change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?*

## Slide 2 — Monorepo Fixture Architecture (7 Packages, 3-Layer DAG)
- **Layer 1 (Roots):** `@monorepo/config`, `@monorepo/types`
- **Layer 2 (Shared):** `@monorepo/utils`, `@monorepo/ui`
- **Layer 3 (Apps):** `@monorepo/web`, `@monorepo/admin`, `@monorepo/api` (+ implicit `shared/discount-rules.json`)
- **21 Tasks Total:** `build` (`tsc`), `lint` (`eslint`), `test` (`vitest run`) across 7 workspace packages.

## Slide 3 — Controlled Experimental Setup & 1-Command Reproducibility
- **Baseline (`ci:baseline`):** `turbo run build lint test --cache=local:` (cold-clean before every run, `0/21` cached).
- **Change (`ci:change`):** `turbo run build lint test --affected --cache=local:rw` (warm `main` base + unique PR commit).
- **Fixed Environment:** `win32/x64` (`10.0.26300`), Intel Core i5-13500H (16 cores), Node `v22.13.1`, pnpm `10.29.2`, turbo `2.11.14`, TypeScript `5.9.3`, Vitest `3.2.7`, ESLint `9.39.5`, `n = 5` independent runs per scenario via `pnpm run measure`.

## Slide 4 — CI Execution Time Results (Median & Spread)
- Embedded chart: `docs/charts/ci-time-comparison.svg` / `.png`.
- `leaf-web-change` (`4/7` cached): **48.058 s** (`17.781–61.162 s`, IQR `24.300 s`) → **10.066 s** (`3.436–11.585 s`, IQR `6.835 s`), **-37.992 s (-79.1%, 4.77×)**.
- `mid-ui-change` (`3/12` cached): **14.005 s** (`13.375–14.191 s`) → **7.042 s** (`6.806–14.040 s`), **-6.963 s (-49.7%, 1.99×)**.
- `root-types-change` (`1/19` cached): **13.888 s** (`13.296–17.570 s`) → **12.333 s** (`11.893–12.713 s`), **-1.555 s (-11.2%, 1.13×)**.

## Slide 5 — Seeded Bugs: 3/6 Escaped Change-Based CI
- Embedded chart: `docs/charts/seeded-bugs-matrix.svg` / `.png`.
- **3 Slip-Throughs:** `env-tax-rate-stale-cache`, `implicit-root-json-config`, `undeclared-cross-package-dep`.
- **3/3 Controls Caught:** `control-leaf-web-regression`, `control-mid-ui-regression`, `control-root-types-regression`.

## Slide 6 — Root Causes & Turborepo Mitigations
- `globalEnv: ["APP_TAX_RATE", "APP_STRICT_MODE"]` + Turborepo 2.11.14 default `strict` env mode.
- `globalDependencies: ["shared/discount-rules.json"]` (or package-scoped `inputs`).
- Explicit `package.json` `workspace:*` dependency or shared `@monorepo/types` contract package.

## Slide 7 — Costs, Measurement Limits & When NOT to Use
- **Costs:** Input/env config maintenance, cache storage, shared cache poisoning risk.
- **Limits:** Local Windows runner excludes GitHub Actions runner startup, dependency install, and remote cache network transfer; initial Windows cold runs widen baseline spread on `leaf-web-change`.
- **When NOT to Use:** Small/fast repos, frequent root-layer edits (`-11.2%`), or untrackable implicit runtime/filesystem dependencies.

## Slide 8 — Actionable Recommendation & Official Sources
- Adopt `--affected` + build cache on PRs **after** declaring `globalEnv` / `globalDependencies` / `inputs`.
- Retain full uncached `ci:baseline` on `main` pushes / release gates.
- Official release notes & docs (`Accessed 2026-12-14`, `docs/sources.md`).
