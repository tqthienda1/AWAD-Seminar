# Seminar E5 · Sources and technical checks

**Accessed 2026-12-14** for every external source below. Repository snapshot `6d23b55` ([experiment specification](experiment-spec.md)). The specification targets Node.js `22.13.1`. Local verification used `22.22.2`, which differs in both minor and patch numbers. Report the exact runtime from each measurement log.

## Versions and release dates

The [root manifest](../package.json) selects pnpm and gives dependency ranges. The [lockfile](../pnpm-lock.yaml) resolves those ranges. After a frozen install, the four project CLIs and pnpm reported the versions below on Windows x64.

| Tool | Version and official release | Release date (UTC) | Status and evidence |
| --- | --- | --- | --- |
| Turborepo | [turbo 2.11.14](https://github.com/vercel/turborepo/releases/tag/v2.11.14) | 2026-12-06 | Stable · [release metadata](https://api.github.com/repos/vercel/turborepo/releases/tags/v2.11.14) |
| pnpm | [10.29.2](https://github.com/pnpm/pnpm/releases/tag/v10.29.2) | 2026-02-09 | Stable · [release metadata](https://api.github.com/repos/pnpm/pnpm/releases/tags/v10.29.2) |
| TypeScript | [5.9.3](https://github.com/microsoft/TypeScript/releases/tag/v5.9.3) | 2025-10-01 | Stable · [release metadata](https://api.github.com/repos/microsoft/TypeScript/releases/tags/v5.9.3) |
| Vitest | [3.2.7](https://github.com/vitest-dev/vitest/releases/tag/v3.2.7) | 2026-07-06 | Stable · [release metadata](https://api.github.com/repos/vitest-dev/vitest/releases/tags/v3.2.7) |
| ESLint | [9.39.5](https://github.com/eslint/eslint/releases/tag/v9.39.5) | 2026-07-10 | Stable · [release metadata](https://api.github.com/repos/eslint/eslint/releases/tags/v9.39.5). [ESLint v9 reached end of life on 2026-08-06](https://eslint.org/docs/v9.x/use/command-line-interface). |
| Node.js (specification) | [22.13.1](https://nodejs.org/en/blog/release/v22.13.1) | 2025-01-21 | Jod LTS · target in the specification |
| Node.js (local check) | [22.22.2](https://nodejs.org/en/blog/release/v22.22.2) | 2026-03-24 | Jod LTS · observed with `node --version` |

For GitHub releases, dates use [`published_at`](https://docs.github.com/en/rest/releases/releases#get-a-release-by-tag-name). “Stable” means the published release has `draft: false` and `prerelease: false`. Feature maturity and ongoing support are separate questions. Node.js dates and LTS labels come from its release announcements.

**For REPORT.md (KAN-22)**, cite the release pages in the second column with the access date. Keep the GitHub API links here for internal verification.

**TypeScript date discrepancy.** The [npm package metadata](https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md) for [TypeScript](https://registry.npmjs.org/typescript) records `time["5.9.3"]` as 2025-09-30 21:19 UTC. Microsoft published the GitHub release on 2025-10-01 at 19:06 UTC. Cite the date for the event being described. [Turbo](https://registry.npmjs.org/turbo), [pnpm](https://registry.npmjs.org/pnpm), [Vitest](https://registry.npmjs.org/vitest) and [ESLint](https://registry.npmjs.org/eslint) have matching UTC publication dates across both sources.

The [lint configuration](../eslint.config.mjs) also uses [typescript-eslint 8.75.0](https://github.com/typescript-eslint/typescript-eslint/releases/tag/v8.75.0) (stable, 2026-12-07) and [@eslint/js 9.39.5](https://registry.npmjs.org/@eslint/js) (published 2026-07-10). [@types/node 22.20.8](https://registry.npmjs.org/@types/node) (published 2026-12-10) supplies type declarations. Its version cannot identify the Node.js runtime.

## What the three scripts measure

All three [scripts](../package.json) run `turbo run build lint test`. The [2.11.14 CLI reference][run] documents the flags and a default concurrency limit of 10. The repository sets no explicit limit.

| Command | Extra flags | Package selection and cache behavior |
| --- | --- | --- |
| `pnpm run ci:baseline` | `--cache=local:` | All seven packages. Empty local permissions and no remote entry disable Turbo cache reads and writes. Existing build files remain on disk. |
| `pnpm run ci:warm` | None | All seven packages. Default cache policy. A successful first run can populate the cache. |
| `pnpm run ci:change` | `--affected` | Git-based package selection with dependency tasks and the default cache policy. A selected task can still hit cache. |

**Interpretation.** Baseline versus change measures the combined effect of caching and package selection. The two scripts alone cannot attribute a speedup to either mechanism individually. For a local-only cache comparison, explicitly use `--cache=local:rw` for the cached runs and record the initial cache state.

### Turborepo 2.11.14 reference

The current [turbo.json](../turbo.json) uses only `tasks`, `dependsOn` and `outputs` apart from its schema link. The fixture uses the documented defaults for task inputs, environment mode and concurrency.

We classify all Turbo flags and keys in the script and reference tables as **stable** in v2.11.14 because the [CLI][run] and [configuration][config] docs list them without experimental labels or feature gates. The separate [`futureFlags.affectedUsingTaskInputs`][config] option is **experimental** and defaults to `false`. Enabling it switches `--affected` from package-level selection to matching each task's inputs.

| Flag or key | Verified behavior |
| --- | --- |
| [`--affected`, `--filter`][run] | The documented default comparison is `--filter=...[main...HEAD]`, including dependents. Set `TURBO_SCM_BASE` and `TURBO_SCM_HEAD` to make the revisions explicit. Insufficient history can select every package. Adding `--filter` narrows the selection to the intersection. |
| [`tasks`, `dependsOn`, `outputs`][config] | Each task waits for `^build` in its package dependencies. Only `build` declares file outputs (`dist/**`). Turbo can still cache logs for `lint` and `test`. |
| [`inputs`, `globalDependencies`][config] | Default inputs cover version-controlled package files. A custom list replaces the default selection. Retain it with `$TURBO_DEFAULT$` and add a root file with `$TURBO_ROOT$/shared/discount-rules.json`. Alternatively, root-level `globalDependencies` includes the file in all task hashes. |
| [`--env-mode`][run], [`globalEnv`, `env`, `passThroughEnv`][env] | `globalEnv` hashes values for all tasks. `env` scopes them to a task. `passThroughEnv` exposes values without hashing them. The default `--env-mode=strict` filters undeclared application variables. |
| [`remoteCache`][config] and [cache storage][cache] | `remoteCache` configures the remote provider. The CLI default allows `local:rw,remote:rw`. Local artifacts normally live in `.turbo/cache`. A remote hit requires a configured connection. The workflow supplies no Turbo remote credentials. |
| [`--dry=json`][run] | Reports the task plan and hashes without executing tasks. Compare `packages`, `tasks[].taskId` and `tasks[].hash` separately. |

[run]: https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/reference/run.mdx
[config]: https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/reference/configuration.mdx
[env]: https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/crafting-your-repository/using-environment-variables.mdx
[cache]: https://github.com/vercel/turborepo/blob/v2.11.14/apps/docs/content/docs/crafting-your-repository/caching.mdx

## Checks against the fixture

These are local planning checks, independent of the timed experiment. In a disposable copy of the tracked files, each case started from the same `main` snapshot. Each change was committed separately with `TURBO_SCM_BASE=main` and `TURBO_SCM_HEAD=HEAD`. Source edits appended a newline to the indicated package's `src/index.ts`.

| Change | Selected workspace packages | Planned tasks with `--affected` | Hashes changed in the full plan (of 21) |
| --- | ---: | ---: | ---: |
| `apps/web` | 1 | 7 | 3 |
| `packages/ui` | 3 | 12 | 9 |
| `packages/types` | 6 | 19 | 18 |
| [Shared rules](../shared/discount-rules.json), `bulkThreshold` from 5 to 6 | 0 | 0 | 0 |

- **Task counts.** The full baseline plan contains 21 tasks. The web-only plan includes three web tasks plus four prerequisite builds for config, types, utils and ui. Report actual executions and cache hits from run logs.
- **Shared rules.** Turbo listed only the root marker `//` for this change. The [API](../apps/api/src/index.ts) reads the file at runtime and the [test](../apps/api/tests/api.test.ts) expects 5. Check selection and hash invalidation separately. A skipped test alone provides no evidence of a cache hit.
- **Tax rate.** Setting `APP_TAX_RATE=0.35` changed zero hashes. In a separate diagnostic, a temporary config test printed the variable with caching disabled. It was absent under `--env-mode=strict` and visible under `--env-mode=loose`. The [config code](../packages/config/src/index.ts) defaults to 0.1 when absent. To demonstrate stale reuse, first show that an uncached task sees the changed value and changes its result. Then verify a hit for that same task under the same environment mode.

### Repeat the checks

Run from the repository root. [pnpm exec](https://pnpm.io/10.x/cli/exec) puts project binaries on the command path. For a specific change, compare a committed branch against the intended base. Run the full plan on both revisions to compare task hashes.

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec turbo --version
pnpm exec tsc --version
pnpm exec vitest --version
pnpm exec eslint --version
pnpm exec turbo run build lint test --cache=local: --dry=json
pnpm exec turbo run build lint test --affected --dry=json
```

## Workspace and CI references

- [pnpm workspace file](https://pnpm.io/10.x/pnpm-workspace_yaml) and [workspace protocol](https://pnpm.io/10.x/workspaces) cover the [two globs](../pnpm-workspace.yaml) and local `workspace:*` dependencies. [Frozen installs](https://pnpm.io/10.x/cli/install) fail if the lockfile needs an update. [pnpm run](https://pnpm.io/10.x/cli/run) dispatches the root scripts.
- Each [package script set](../apps/web/package.json) uses [`tsc -p tsconfig.json`](https://www.typescriptlang.org/docs/handbook/tsconfig-json.html) to compile the selected project, [`eslint src tests`](https://eslint.org/docs/v9.x/use/command-line-interface) to lint both directories with [flat configuration](https://eslint.org/docs/v9.x/use/configure/configuration-files), and [`vitest run`](https://v3.vitest.dev/guide/cli) for a single test run.

The [workflow](../.github/workflows/ci.yml) runs change-based CI on pull requests targeting `main` and the full baseline on pushes to `main`. [`ubuntu-latest`](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) and the three `@v4` references can move. Each row records the stable release matching the action's resolved commit on the access date. For any specific CI run, use its setup logs to identify the actual revisions.

| Workflow reference | Observed release and UTC date | Official input documentation |
| --- | --- | --- |
| `actions/checkout@v4` | [v4.4.0](https://github.com/actions/checkout/releases/tag/v4.4.0) · 2026-07-20 | [`fetch-depth: 0`](https://github.com/actions/checkout/blob/11d5960a326750d5838078e36cf38b85af677262/README.md) fetches full history for the Git comparison. |
| `pnpm/action-setup@v4` | [v4.3.0](https://github.com/pnpm/action-setup/releases/tag/v4.3.0) · 2026-03-11 | [Omitting `version`](https://github.com/pnpm/action-setup/blob/b906affcce14559ad1aafd4ab0e942779e9f58b1/README.md) selects the root `packageManager` version. |
| `actions/setup-node@v4` | [v4.4.0](https://github.com/actions/setup-node/releases/tag/v4.4.0) · 2025-04-14 | [`node-version: 22`](https://github.com/actions/setup-node/blob/49933ea5288caeca8642d1e84afbd3f7d6820020/README.md) selects the [`22.x.x` range](https://github.com/npm/node-semver#x-ranges-12x-1x-12-), leaving both minor and patch versions open. `cache: pnpm` caches pnpm package data. Turbo task artifacts require separate storage. |
