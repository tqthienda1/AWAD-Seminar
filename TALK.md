# Seminar E5 Presentation Script & Video Record (`KAN-23`)

- **Topic:** Monorepos: Build Cache & Change-Based CI (Seminar Topic E5)
- **Repository:** `https://github.com/tqthienda1/AWAD-Seminar`
- **Slide Deck:** [`slides.pdf`](slides.pdf) (8 English slides — 100% verified against `results/`)
- **Target Duration:** `07:00` (Hard limit: **≤ 08:00**)
- **Speakers:** Trần Quốc Thiện, Thịnh Nguyễn Đặng Đức, Long Ngô Bảo *(all 3 members present)*
- **Video Link (YouTube Unlisted / Google Drive — Anyone with link can view):** `[PENDING_VIDEO_URL]`

---

## 1. Speaker Allocation & Timestamps

| Segment | Speaker | Target Time | Video Timestamp | Slides | Rubric Pillar |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Part 1:** Research Question, 7-Package DAG, Controlled Setup & Live `pnpm run measure` / Raw Logs | **Trần Quốc Thiện** | `02:30` | `[00:00 – 02:30]` *(update after recording)* | Slides 1–3 | Pillar 1 (Question) + Pillar 2 (Live command / raw log) |
| **Part 2:** Quantitative CI Time Results (Median & Spread) + Seeded Bugs Matrix (`3/6` Slip-Throughs) | **Thịnh Nguyễn Đặng Đức** | `02:30` | `[02:30 – 05:00]` *(update after recording)* | Slides 4–6 | Pillar 3 (Headline number + unit + spread + seeded bugs) |
| **Part 3:** Engineering Trade-offs, Measurement Limits, When NOT to Use & Recommendation | **Long Ngô Bảo** | `02:00` | `[05:00 – 07:00]` *(update after recording)* | Slides 7–8 | Pillar 4 (Recommendation + when NOT to use) |

---

## 2. Detailed Talking Points (Vietnamese Narration + English `slides.pdf`)

### Part 1 — Trần Quốc Thiện (`00:00 – 02:30` · Slides 1–3)
1. **Slide 1 — Open directly with the Research Question:**
   - *"How does switching from full, uncached CI (`ci:baseline`) to cached, affected-only CI (`ci:change`) change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?"*
2. **Slide 2 — 7-Package, 3-Layer DAG Monorepo Fixture (21 tasks total):**
   - Roots: `@monorepo/config`, `@monorepo/types` → Shared: `@monorepo/utils`, `@monorepo/ui` → Leaf Apps: `@monorepo/web`, `@monorepo/admin`, `@monorepo/api` (plus implicit `shared/discount-rules.json`).
   - Every package runs `build` (`tsc`), `lint` (`eslint`), and `test` (`vitest run`) = 21 tasks total.
3. **Slide 3 — Single Controlled Variable, Fixed Factors & Live `pnpm run measure` / Raw Log:**
   - Fixed: same machine (`win32/x64`, Intel i5-13500H, 16 cores), locked versions (`Node v22.13.1`, `pnpm 10.29.2`, `turbo 2.11.14`, `TypeScript 5.9.3`, `Vitest 3.2.7`, `ESLint 9.39.5`), `n = 5` independent runs per scenario inside an isolated temporary git snapshot.
   - Baseline clears `.turbo/` & `dist/` before **every** run (`--cache=local:`, `0/21` cached) to avoid warm-cache contamination; Change warms `main` then commits a unique PR edit and runs `--affected --cache=local:rw`.
   - **Live demo (20–30s):** Show terminal executing `pnpm run measure` (or open `results/raw/leaf-web-change-change-run-3.log` alongside `results/ci-time-runs.csv`) to verify real execution and `4/7` cached tasks.

### Part 2 — Thịnh Nguyễn Đặng Đức (`02:30 – 05:00` · Slides 4–6)
1. **Slide 4 — CI Execution Time Results (`results/ci-time-runs.json`, `n = 5` independent runs):**
   - **Headline (Leaf edit — `leaf-web-change`, 1/7 packages affected, `4/7` cached):** Median dropped from **48.058 s** (min–max `17.781–61.162 s`, IQR `24.300 s`) to **10.066 s** (min–max `3.436–11.585 s`, IQR `6.835 s`) — saving **37.992 s (-79.1%, 4.77× faster)**.
   - **Mid-layer edit (`mid-ui-change`, 3/7 packages affected, `3/12` cached):** Median dropped from **14.005 s** (`13.375–14.191 s`) to **7.042 s** (`6.806–14.040 s`) — saving **6.963 s (-49.7%, 1.99×)**.
   - **Root edit (`root-types-change`, 6/7 packages affected, `1/19` cached):** Median dropped from **13.888 s** (`13.296–17.570 s`) to **12.333 s** (`11.893–12.713 s`) — saving only **1.555 s (-11.2%, 1.13×)**.
   - Transparently note Windows cold-start variance on `leaf-web-change` baseline runs 1–4 (`46.895–61.162 s`) vs steady-state baselines (`~13.9–14.0 s`), retaining all 30 raw runs verbatim.
2. **Slide 5 — Seeded Bugs Detection Matrix (`results/seeded-bugs-runs.json`):**
   - **3/6 baseline-detected defects slipped through Change-Based CI** as false-green builds:
     1. `env-tax-rate-stale-cache`: `APP_TAX_RATE` changed under `TURBO_ENV_MODE=loose` without `globalEnv` → stale `.turbo/cache` hit.
     2. `implicit-root-json-config`: `shared/discount-rules.json` omitted from `globalDependencies` → `--affected` executed `0` packages.
     3. `undeclared-cross-package-dep`: `apps/api/contract.json` broke `@monorepo/admin`, skipped because `@monorepo/api` was missing from `apps/admin/package.json`.
   - **3/3 declared-DAG control regressions** (`apps/web`, `packages/ui`, `packages/types`) were caught by both pipelines.
3. **Slide 6 — Concrete Mitigations:**
   - Declare `globalEnv: ["APP_TAX_RATE", "APP_STRICT_MODE"]` (and prefer Turborepo 2.x default `strict` env mode), declare `globalDependencies` / package `inputs` for `shared/discount-rules.json`, and enforce explicit `package.json` edges for cross-package contracts.

### Part 3 — Long Ngô Bảo (`05:00 – 07:00` · Slides 7–8)
1. **Slide 7 — Costs, Measurement Limits & When NOT to Use:**
   - **Costs:** Ongoing maintenance of `globalEnv`, `globalDependencies`/`inputs`, and workspace boundaries; cache disk storage; shared remote-cache poisoning risk.
   - **Limits:** 7-package local Windows machine excludes GitHub runner cold start, `pnpm install`, and remote cache network transfer; larger graphs amplify both speedup and misconfiguration blast radius.
   - **When NOT to Use:** Small/fast repos where full CI already finishes in seconds; repos dominated by shared/root edits (`-11.2%` barely offsets config complexity); codebases with unmapped runtime/env/filesystem dependencies.
2. **Slide 8 — Actionable Recommendation & Verified Sources:**
   - Enable `--affected` + build cache on **PRs** *only after* auditing `globalEnv`, `globalDependencies`/`inputs`, and dependency boundaries.
   - Keep full uncached `ci:baseline` on **`main` pushes** / release gates as a safety net against implicit-dependency escapes.
   - All tool versions & behaviors verified against official docs/release notes (`Accessed 2026-12-14`, `docs/sources.md`).

---

## 3. Pre-Submission Video Verification Checklist
- [ ] Video length ≤ 08:00 (verified in player; target `06:30–07:30`).
- [ ] All 3 members (Thiện, Thịnh, Long) present their assigned section clearly.
- [ ] [`slides.pdf`](slides.pdf) numbers match `results/ci-time-runs.json`, `results/seeded-bugs-runs.json`, `docs/analysis-summary.md`, and `REPORT.md` 1-to-1.
- [ ] Video link opens in **Incognito / Private Browser** without login.
- [ ] Update `[PENDING_VIDEO_URL]` and actual timestamps in Section 1, then notify Thiện for `SELF_ASSESSMENT_REPORT.md` (`KAN-24`).
