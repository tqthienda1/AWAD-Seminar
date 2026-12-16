https://github.com/tqthienda1/AWAD-Seminar

# Build caching and change-based CI in a monorepo

## 1. The question

How does switching from full, uncached CI to cached, affected-only CI change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?

**The web edit saved 37.992 seconds (79.1%) at the median.** Savings fell to 1.555 seconds (11.2%) for a change to shared types. The faster policy missed three of six seeded defects, each involving an input or dependency the build system could not track.

## 2. Setup and what we held fixed

The [TypeScript fixture](docs/experiment-spec.md) contains three apps (web, admin and API) and four shared packages (config, types, utils and UI). Each package builds, lints and runs tests, giving 21 tasks. We kept the [task graph](turbo.json), lockfile, test data, default concurrency and host fixed across timing runs.

- **Host** — Windows x64 (10.0.26300), Intel Core i5-13500H, 16 logical processors.
- **Tools** — Node.js 22.13.1, pnpm 10.29.2, Turborepo 2.11.14, TypeScript 5.9.3, ESLint 9.39.5 and Vitest 3.2.7.

Run `pnpm install --frozen-lockfile` followed by `pnpm run measure` in a fresh clone. The [runner](scripts/measure.mjs) uses a disposable Git workspace. For each edit it appends a unique one-line marker to the same target file in each configuration. It times the command from launch to exit, excluding setup, cleaning and cache preparation.

## 3. Baseline vs change

Both policies run `pnpm exec turbo run build lint test`. The experiment compares the **combined policy** of package selection and cache reuse. It cannot separate their individual effects.

| Policy | Preparation and timed flags |
| --- | --- |
| Baseline | Clean outputs and caches. Run all 21 tasks with `--cache=local:` (no reads or writes). |
| Change | Clean, warm the local cache on `main`, then apply the edit. Run `--affected --cache=local:rw` against `main` and `HEAD`, including prerequisite builds. |

## 4. Results

**Timing.** Baseline and Change show the median and min–max in seconds for five runs per policy and edit. Savings equal the difference in medians, expressed in seconds and as a percentage of baseline.

| Edit | Baseline (s) | Change (s) | Saved (s) | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Web app | 48.058 (17.781–61.162) | 10.066 (3.436–11.585) | 37.992 | 79.1% |
| Shared UI | 14.005 (13.375–14.191) | 7.042 (6.806–14.040) | 6.963 | 49.7% |
| Shared types | 13.888 (13.296–17.570) | 12.333 (11.893–12.713) | 1.555 | 11.2% |

The [web edit](results/raw/leaf-web-change-change-run-3.log) reused 4 of 7 scheduled tasks, leaving only 3 to execute. UI reused 3 of 12 and types reused 1 of 19. [Baseline](results/raw/leaf-web-change-baseline-run-3.log) reused 0 of 21 throughout. The [timing data](results/ci-time-runs.json) record the starting revision `3a1c360`. The [analysis](docs/analysis-summary.md) links the medians and extremes to the [30 raw logs](results/raw/).

### Seeded defects

In a separate [six-case experiment](scenarios/seeded-bugs/scenarios.mjs), an escape means that full CI failed and change-based CI passed on the same defect. [Full results](results/seeded-bugs-runs.json) show **3 escapes out of 6**. Both policies caught every regression in the declared dependency graph.

| Seeded defect | Baseline | Change | What happened under Change |
| --- | --- | --- | --- |
| Undeclared `APP_TAX_RATE` | Caught | Missed | Web reused a cached pass after the rate changed. |
| Root discount rules | Caught | Missed | The JSON edit selected no packages. |
| API CSV header | Caught | Missed | Admin read the contract without declaring its dependency on API. Its test never ran. |
| Web checkout heading | Caught | Caught | The web test ran again. |
| UI HTML escaping | Caught | Caught | The UI edit selected UI, web and admin. |
| VIP tier validation | Caught | Caught | The types edit affected six packages. |

The tax test used loose environment mode in both policies so the task could read the rate. The cache was warm at 0.1 when the rate changed to 0.2. The other two escapes arose from test selection. Clearing the cache alone would still leave those tests out.

## 5. Recommendation, costs and when not to use it

Use affected-only CI for pull requests after auditing dependencies. Keep full uncached checks on `main` and before releases. Re-run the three missed cases after these fixes to verify that each relevant test runs and rejects the defect.

- Declare variables in `env` or `globalEnv` and keep strict mode enabled.
- Track shared files through `inputs` or `globalDependencies`. Check package selection separately.
- Declare the admin-to-API dependency or move the contract into a shared package.

These rules need maintenance. Artifacts consume storage, and untrusted writers can poison a shared cache. Prefer full checks for small, fast builds, frequent root edits or dependencies the team cannot reliably describe.

## 6. Limits of the measurement

Web ran first. Its first four baselines took 46.895–61.162 seconds, then the fifth took 17.781. Fixed run order and startup effects may inflate the apparent web benefit. We retained every run. Larger graphs, fewer warm caches, GitHub Actions startup and remote transfer latency could change the savings. Six deliberately chosen defects cannot estimate a production escape rate.

## 7. Sources

The team accessed these official references on 14 December 2026. [Source notes](docs/sources.md) document the version checks.

- Turborepo [2.11.14 release](https://github.com/vercel/turborepo/releases/tag/v2.11.14), [CLI](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/reference/run.mdx), [configuration](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/reference/configuration.mdx), [environment modes](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/crafting-your-repository/using-environment-variables.mdx) and [caching](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/crafting-your-repository/caching.mdx).
- [Node.js 22.13.1](https://nodejs.org/en/blog/release/v22.13.1), [pnpm 10.29.2](https://github.com/pnpm/pnpm/releases/tag/v10.29.2), [TypeScript 5.9.3](https://github.com/microsoft/TypeScript/releases/tag/v5.9.3), [ESLint 9.39.5](https://github.com/eslint/eslint/releases/tag/v9.39.5) and [Vitest 3.2.7](https://github.com/vitest-dev/vitest/releases/tag/v3.2.7).
