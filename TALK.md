# Seminar E5 Presentation Script & Video Record (`KAN-23`)

- **Topic:** Monorepos: Build Cache & Change-Based CI
- **Repository:** `https://github.com/tqthienda1/AWAD-Seminar`
- **Target Duration:** ~7:00 (Hard limit: **≤ 8:00**)
- **Speakers:** Trần Quốc Thiện, Thịnh Nguyễn Đặng Đức, Long Ngô Bảo (all 3 members must present)
- **Video Link (YouTube Unlisted / Google Drive — Anyone with link can view):** `[PENDING_VIDEO_URL]`

---

## 1. Speaker Allocation & Timestamps

| Segment | Speaker | Target Time | Video Timestamp | Rubric Pillar |
| :--- | :--- | :---: | :---: | :--- |
| **Part 1:** Research Question, 7-Package DAG, Controlled Setup & Live `measure` Demo | **Trần Quốc Thiện** | `02:30` | `[00:00 – 02:30]` *(update after recording)* | Pillar 1 (Question) + Pillar 2 (Live command / raw log) |
| **Part 2:** Quantitative Results (Median & Spread) + Seeded Bugs Slip-Through | **Thịnh Nguyễn Đặng Đức** | `02:30` | `[02:30 – 05:00]` *(update after recording)* | Pillar 3 (Headline number + unit + spread + seeded bugs) |
| **Part 3:** Engineering Trade-offs, When NOT to Use & Final Recommendation | **Long Ngô Bảo** | `02:00` | `[05:00 – 07:00]` *(update after recording)* | Pillar 4 (Recommendation + when NOT to use) |

---

## 2. Detailed Talking Points (Vietnamese Narration + English Slides)

### Part 1 — Trần Quốc Thiện (~2:30)
1. **Open directly with the Research Question:**
   - *"How does switching from full, uncached CI (`ci:baseline`) to cached, affected-only CI (`ci:change`) change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?"*
2. **Explain the 7-package, 3-layer DAG fixture (`apps/web`, `apps/admin`, `apps/api` + `packages/config`, `types`, `utils`, `ui`):**
   - 21 total tasks (`build`, `lint`, `test` across 7 packages).
   - Single controlled variable: `ci:baseline` (`--cache=local:`) vs `ci:change` (`--affected` + local `.turbo/cache`), keeping machine, Node/pnpm/turbo versions, and test data identical across `>= 5` independent runs.
3. **Show the 1-command `measure` execution / raw log (`results/ci-time-runs.json`):**
   - Show the terminal running `pnpm run measure` (or scrolling the raw log output) so viewers see real execution rather than hardcoded numbers.

### Part 2 — Thịnh Nguyễn Đặng Đức (~2:30)
1. **Present the Headline Number with Unit & Spread (from `docs/analysis-summary.md` & `results/ci-time-runs.json`):**
   - State exact **median** and **min–max / IQR spread** in **seconds (`s`)** and **percentage saved (`%`)** for leaf (`apps/web`), mid-layer (`packages/ui`), and root (`packages/types`) edits.
   - *(Placeholder until `KAN-20` runs: `[HEADLINE_TIME_SAVED_S]` / `[HEADLINE_SPEEDUP_PCT]` — must match `REPORT.md` & `results/ci-time-runs.json` 100%.)*
2. **Present the Seeded Bugs Matrix (`results/seeded-bugs-runs.json`):**
   - **3/3 control cases** (direct edits in `apps/web`, `packages/ui`, `packages/types`) were caught by both `ci:baseline` and `ci:change`.
   - **3/3 implicit-dependency slip-throughs** escaped `ci:change` as false-green builds while `ci:baseline` caught all 3:
     1. `env-tax-rate-stale-cache`: Undeclared `APP_TAX_RATE` under `TURBO_ENV_MODE=loose` caused a stale `.turbo/cache` hit.
     2. `implicit-root-json-config`: Mutating `shared/discount-rules.json` outside `globalDependencies` scheduled `0` affected tasks.
     3. `undeclared-cross-package-dep`: Contract break in `apps/api/contract.json` skipped `@monorepo/admin` because `@monorepo/api` was omitted from `apps/admin/package.json`.

### Part 3 — Long Ngô Bảo (~2:00)
1. **Costs & Trade-offs:**
   - Maintaining `globalEnv`, `globalDependencies`/`inputs`, and `package.json` dependency hygiene requires ongoing discipline.
   - Cache storage overhead and cache-poisoning risks in shared CI caches.
2. **When NOT to Use Change-Based / Cached CI:**
   - Small repositories where full CI already finishes in seconds.
   - Workflows dominated by root/shared edits where `--affected` still triggers most of the graph.
   - Projects with untracked filesystem/runtime/environment dependencies that cannot be reliably declared.
3. **Final Actionable Recommendation:**
   - Adopt `turbo --affected` + caching for leaf/mid-layer PRs **only after** declaring `globalEnv` and `globalDependencies`/`inputs`, and keep full uncached `ci:baseline` on `main` pushes / nightly builds as a safety net.

---

## 3. Pre-Submission Video Verification Checklist
- [ ] Video length ≤ 8:00 (verified in player).
- [ ] All 3 members (Thiện, Thịnh, Long) speak clearly.
- [ ] Slides (`slides.pdf`) are in English, high-contrast, large font, and every number matches `results/` and `REPORT.md` 1-to-1.
- [ ] Link above opens in **Incognito / Private Browser** without login.
- [ ] Timestamps in Section 1 updated and shared with Thiện for `SELF_ASSESSMENT_REPORT.md` (`KAN-24`).
