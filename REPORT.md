https://github.com/tqthienda1/AWAD-Seminar

# Build caching and change-based CI in a TypeScript monorepo

**Wave 1 draft · 14 December 2026** · The fixture and task plans have been checked. Timing and defect-detection results are pending.

## 1. The Question

How does switching from full, uncached CI to cached, affected-only CI change median wall-clock time in seconds, and how many seeded bugs caught by full CI escape detection?

## 2. Setup and What Was Held Fixed

The [fixture](docs/experiment-spec.md) has three apps (web, admin, API) and four shared packages (config, types, utils, UI). Each package builds with TypeScript, runs ESLint and tests with Vitest. The full graph contains 21 tasks. All three task types depend on upstream builds through [`^build`](turbo.json).

The workload includes [catalog and checkout tests](apps/web/tests/web.test.ts) and [order calculations](packages/utils/tests/utils.test.ts) with fixed inputs. The planned edits cover a leaf app (web), a shared library (UI) and a widely used dependency (types).

The [manifest](package.json) selects pnpm 10.29.2. The [lockfile](pnpm-lock.yaml) resolves Turbo 2.11.14, TypeScript 5.9.3, ESLint 9.39.5 and Vitest 3.2.7. The specification targets Node.js 22.13.1. The [workflow](.github/workflows/ci.yml) selects only the major version, 22.

**Planned controls.** For each edit, use the same machine, Git revisions, dependencies, test data, environment and concurrency limit across configurations. Record the OS, architecture, CPU, core count, exact runtime and initial cache state with each run. These details await the benchmark logs.

## 3. Baseline vs Change

All [three scripts](package.json) invoke `turbo run build lint test`.

| Script | Package selection | Turbo cache policy |
| --- | --- | --- |
| `ci:baseline` | Full workspace | Reads and writes disabled with `--cache=local:` |
| `ci:warm` | Full workspace | Default (`local:rw,remote:rw`) |
| `ci:change` | `--affected` plus prerequisite tasks | Default (`local:rw,remote:rw`) |

The default permits reads and writes to both caches. Without a configured remote connection, Turbo uses only the local cache.

Baseline versus change measures the **combined effect** of caching and selection. To isolate selection, compare `ci:warm` with `ci:change` from identical cache snapshots. To isolate caching, compare the two full-workspace scripts. These are proposed controls. The name `ci:warm` alone does not establish a warm cache.

For a local comparison, keep remote caching disabled throughout. Record the Git base and head for each edit so that `--affected` compares the intended revisions.

## 4. Results

**[Dry runs](docs/sources.md#checks-against-the-fixture).** A web edit scheduled upstream builds for config, types, utils and UI. Changing only the [discount rules](shared/discount-rules.json) scheduled no tasks under `--affected`, although the [API test](apps/api/tests/api.test.ts) checks the threshold. A task plan alone cannot establish a missed defect.

**Timing plan.** Time each command from launch to exit after setup. Use at least five independent runs per configuration and edit. Clear cache and build outputs before cold runs. Report median and min–max in seconds. Savings equal baseline median minus change median. Dashes mean pending.

| Edit | Baseline, s (median and range) | Change, s (median and range) | Saved, s |
| --- | ---: | ---: | ---: |
| Web app | — | — | — |
| Shared UI | — | — | — |
| Shared types | — | — | — |

**Seeded bugs.** Of the defects the baseline catches, count those that pass under the change on the same revision. Distinguish skipped tests from cached passes.

| Seeded defect | Baseline | Change | Escaped? |
| --- | --- | --- | --- |
| Changed threshold in `shared/discount-rules.json` | — | — | — |
| Undeclared `APP_TAX_RATE` | — | — | — |

For the tax-rate case, first verify that changing the value affects the uncached test. [Strict mode](docs/sources.md#checks-against-the-fixture) filtered the variable in the diagnostic.

## 5. Recommendation, Costs and When Not to Use

<!-- Wave 3 checklist
Use results/ci-time-runs.json for run counts, machine details and timings. Match the Node.js version in Section 2 and the release link in Section 7 to the measured runtime.
Fill every seeded case from results/seeded-bugs-runs.json and reconcile both tables with docs/analysis-summary.md.
Open this section with the measured median time change in seconds and percent relative to baseline for the named scenario, alongside escapes out of baseline-detected defects.
Update the KAN-22 report entry in AI-LOG.md with confirmed tool use. Remove the Wave 1 banner and this comment before submission.
-->

Run full checks on shared rule edits until `--affected` selects the API test. Declare files in `inputs` or `globalDependencies` and variables in `env` or `globalEnv`. Verify selection and cache invalidation.

Tracking inputs takes time. Cached artifacts need storage, and untrusted writers can poison a shared cache. Prefer full checks for fast builds, frequent shared edits or runtime inputs the team cannot reliably track.

## 6. Limits of the Measurement

Results may vary with graph size, the mix of leaf and shared edits, and the share of warm runs. The local timing plan excludes GitHub runner startup, installation and remote cache transfers.

## 7. Sources

Official sources accessed 14 December 2026. See [release dates and local checks](docs/sources.md).

- Turborepo [2.11.14 release](https://github.com/vercel/turborepo/releases/tag/v2.11.14), [CLI](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/reference/run.mdx), [configuration](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/reference/configuration.mdx), [environment modes](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/crafting-your-repository/using-environment-variables.mdx) and [caching](https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/crafting-your-repository/caching.mdx).
- [Node.js 22.13.1](https://nodejs.org/en/blog/release/v22.13.1), [pnpm 10.29.2](https://github.com/pnpm/pnpm/releases/tag/v10.29.2), [TypeScript 5.9.3](https://github.com/microsoft/TypeScript/releases/tag/v5.9.3), [ESLint 9.39.5](https://github.com/eslint/eslint/releases/tag/v9.39.5) and [Vitest 3.2.7](https://github.com/vitest-dev/vitest/releases/tag/v3.2.7).
