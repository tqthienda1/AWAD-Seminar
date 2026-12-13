# Experiment Specification — Seminar Topic E5

## 1. Research Question

> How can monorepos use build caching and change-based CI to make development and continuous integration faster and more efficient?

## 2. Monorepo Fixture Architecture (7 Packages, 3-Layer DAG)

- **Layer 1 (Roots):**
  - `@monorepo/config` (`packages/config`) — reads `APP_TAX_RATE` and `APP_STRICT_MODE` from `process.env`
  - `@monorepo/types` (`packages/types`) — shared domain interfaces & runtime type guards
- **Layer 2 (Shared Logic & UI):**
  - `@monorepo/utils` (`packages/utils`) — depends on `@monorepo/config`, `@monorepo/types`
  - `@monorepo/ui` (`packages/ui`) — depends on `@monorepo/types`, `@monorepo/utils`
- **Layer 3 (Applications):**
  - `@monorepo/web` (`apps/web`) — depends on `@monorepo/types`, `@monorepo/ui`, `@monorepo/utils`
  - `@monorepo/admin` (`apps/admin`) — depends on `@monorepo/types`, `@monorepo/ui`, `@monorepo/utils`
  - `@monorepo/api` (`apps/api`) — depends on `@monorepo/config`, `@monorepo/types`, `@monorepo/utils`, plus reads `shared/discount-rules.json` at runtime

## 3. Baseline vs Change (Single Controlled Variable)

Both configurations run on the **same Turborepo scheduler**, same 7 packages, same `build` (`tsc`), `lint` (`eslint`), and `test` (`vitest run`) commands:

- **Baseline (`pnpm run ci:baseline`):**
  - Command: `turbo run build lint test --cache=local:`
  - Behavior: Executes all 21 tasks (7 packages × 3 tasks) from scratch without reading or writing cache.
- **Change (`pnpm run ci:change`):**
  - Command: `turbo run build lint test --affected`
  - Behavior: Uses local build cache (`.turbo/cache`) and restricts execution to packages affected by git changes relative to `main`.

### What Is Held Fixed

| Factor | Fixed Value |
| :--- | :--- |
| Monorepo workspace | 7 TypeScript packages (`4 packages/*`, `3 apps/*`), 21 tasks total |
| Package manager | `pnpm@10.29.2` |
| Node.js runtime | `v22.13.1` |
| Task runner / build cache | `turbo@2.11.14` |
| Compiler / Test / Linter | `typescript@5.9.3`, `vitest@3.2.7`, `eslint@9.39.5` |
| Tasks executed per selected package | `build` (`tsc -p tsconfig.json`), `lint` (`eslint src tests`), `test` (`vitest run`) |
| Concurrency | Default Turborepo concurrency on the same machine |
| Measurement runs | Minimum 5 independent runs per scenario; report median & spread (min–max / IQR) |

*(Long — KAN-18: please verify official docs & release dates for `turbo@2.11.14`, `pnpm@10.29.2`, `typescript@5.9.3`, `vitest@3.2.7`, `eslint@9.39.5`, and `node@22.13.1` with access dates.)*

## 4. Hooks Prepared for Seeded Bugs (Thịnh — KAN-17)

1. **Undeclared Env Var (`APP_TAX_RATE`):**
   - `@monorepo/config` reads `process.env.APP_TAX_RATE` (default `0.1`).
   - `turbo.json` intentionally omits `APP_TAX_RATE` from `globalEnv` by default. Changing `APP_TAX_RATE` across cached runs causes a stale cache hit in downstream tests (`@monorepo/utils`, `@monorepo/web`, `@monorepo/api`).
2. **Implicit Root Config File (`shared/discount-rules.json`):**
   - `@monorepo/api` reads `shared/discount-rules.json` at runtime, outside `apps/api/` and outside `package.json` dependencies.
   - `turbo.json` intentionally omits `shared/discount-rules.json` from `globalDependencies` by default. Editing `shared/discount-rules.json` is ignored by `--affected` and by task input hashes.
3. **Cross-Package Dependency / Control Cases:**
   - Leaf change (`apps/web`) → affects 1/7 packages.
   - Mid-layer change (`packages/ui`) → affects 3/7 packages (`ui`, `web`, `admin`).
   - Root change (`packages/types`) → affects 6/7 packages (`types`, `utils`, `ui`, `web`, `admin`, `api`).

## 5. `results/` JSON Schema Contract (Thiện KAN-20 ↔ Thịnh KAN-21)

### `results/ci-time-runs.json`
```json
{
  "generatedAt": "2026-12-15T12:00:00.000Z",
  "machine": {
    "os": "win32",
    "arch": "x64",
    "cpuModel": "...",
    "cpuCores": 8,
    "nodeVersion": "v22.13.1",
    "pnpmVersion": "10.29.2",
    "turboVersion": "2.11.14"
  },
  "scenarios": [
    {
      "scenarioId": "leaf-web-change",
      "description": "Single-line edit in apps/web/src/index.ts",
      "runs": 5,
      "baselineSeconds": [12.1, 11.8, 12.4, 11.9, 12.0],
      "changeSeconds": [2.3, 2.1, 2.2, 2.4, 2.2],
      "baselineMedianSeconds": 12.0,
      "baselineSpreadSeconds": [11.8, 12.4],
      "changeMedianSeconds": 2.2,
      "changeSpreadSeconds": [2.1, 2.4]
    }
  ]
}
```

### `results/seeded-bugs-runs.json`
```json
{
  "generatedAt": "2026-12-15T12:05:00.000Z",
  "scenarios": [
    {
      "bugId": "env-tax-rate-stale-cache",
      "description": "APP_TAX_RATE changed without turbo.json globalEnv",
      "baselineCaught": true,
      "changeCaught": false,
      "slippedThrough": true,
      "reason": "Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv"
    }
  ]
}
```
