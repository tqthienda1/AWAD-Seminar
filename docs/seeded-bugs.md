# Seeded Bugs & Control Scenarios (`KAN-17`)

## 1. Purpose in Seminar Topic E5

While local build caching (`.turbo/cache`) and change-based execution (`turbo run build lint test --affected`) reduce Continuous Integration (CI) execution time by skipping unchanged workspace tasks, **soundness depends entirely on how accurately the task graph and input hashes reflect real runtime dependencies**.

This test suite (`scenarios/seeded-bugs/*`) empirically answers the risk/cost side of our research question:
> *Which classes of regressions slip through Change-Based + Cached CI (`ci:change`) as false-green builds while Full Baseline CI (`ci:baseline`) catches them?*

---

## 2. Execution Architecture & Workspace Isolation

To guarantee **100% reproducibility** and **zero working-tree pollution**:

1. `createIsolatedWorkspace()` snapshots all git-tracked files from the repository into an isolated temporary directory (`os.tmpdir()/awad-seeded-bugs-*`), initializes a clean `main` branch commit, and links workspace packages offline from the local `pnpm` store.
2. Before each scenario, `resetToBase()` cleans all `.turbo` caches, `dist/` outputs, and `tsconfig.tsbuildinfo` files, resets `main` hard to the baseline snapshot, and deletes any temporary `pr-change` branch.
3. Each scenario creates a `pr-change` branch (mirroring a pull request against `main` in `.github/workflows/ci.yml`), injects a deterministic fault, and compares:
   - **Baseline CI (`pnpm run ci:baseline`):** `turbo run build lint test --cache=local:` (executes all 21 tasks across all 7 packages with caching disabled).
   - **Change-Based CI (`pnpm run ci:change`):** `turbo run build lint test --affected` (reads/writes `.turbo/cache` and filters execution to packages affected relative to `main`).
4. A `try ... finally` block destroys the temporary workspace even if an error is thrown.

---

## 3. Scenario Catalog (6 Scenarios: 3 Slip-Through Risks + 3 DAG Controls)

| `bugId` | Category | Target Layer / Files | Expected `ci:baseline` | Expected `ci:change` | `slippedThrough` | Root Cause |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| `env-tax-rate-stale-cache` | Slip-Through | Runtime Env (`APP_TAX_RATE`) -> `@monorepo/config` -> `@monorepo/web` | Caught (Red) | **Missed (Green)** | **`true`** | Undeclared env var omitted from `turbo.json` `globalEnv` causes a stale `.turbo/cache` hit. |
| `implicit-root-json-config` | Slip-Through | `shared/discount-rules.json` -> `@monorepo/api` | Caught (Red) | **Missed (Green)** | **`true`** | Shared root JSON file outside workspace packages and omitted from `globalDependencies` yields 0 affected packages. |
| `undeclared-cross-package-dep` | Slip-Through | `apps/api/contract.json` -> `@monorepo/admin` | Caught (Red) | **Missed (Green)** | **`true`** | Missing `@monorepo/api` entry in `apps/admin/package.json` hides `@monorepo/admin` from the `--affected` reverse-dependency traversal. |
| `control-leaf-web-regression` | Control (Leaf) | `apps/web/src/index.ts` (1/7 packages) | Caught (Red) | Caught (Red) | `false` | Direct source edit inside a leaf package invalidates its hash and is selected by `--affected`. |
| `control-mid-ui-regression` | Control (Mid) | `packages/ui/src/index.ts` (3/7 packages) | Caught (Red) | Caught (Red) | `false` | Declared `workspace:*` edges propagate `packages/ui` edits to `ui`, `web`, and `admin`. |
| `control-root-types-regression` | Control (Root) | `packages/types/src/index.ts` (6/7 packages) | Caught (Red) | Caught (Red) | `false` | Declared `workspace:*` edges propagate `packages/types` edits across 6/7 packages. |

---

## 4. Technical Root-Cause Analysis & Mitigations

### 4.1 `env-tax-rate-stale-cache` — Undeclared Environment Variable & Stale Cache Hit
* **Mechanism:** `@monorepo/config` (`packages/config/src/index.ts`) reads `process.env.APP_TAX_RATE` (default `0.1`), which flows through `@monorepo/utils` (`calculateOrderSummary`) into `@monorepo/web` (`apps/web/tests/web.test.ts` expects `$352.00` = `$320.00 + 10% tax`). When a pull request warms `.turbo/cache` under `APP_TAX_RATE=0.1` and CI/staging subsequently runs with `APP_TAX_RATE=0.2` (`$384.00`) under `TURBO_ENV_MODE=loose` without `APP_TAX_RATE` declared in `turbo.json` `globalEnv`, Turborepo computes an identical task hash and replays the cached green test log.
* **Important Empirical Finding on `turbo@2.11.14` (`strict` vs `loose` env mode):** Unlike Turborepo 1.x, Turborepo 2.x (`2.11.14`) defaults to `--env-mode=strict`, which strips undeclared environment variables from child processes altogether unless `TURBO_ENV_MODE=loose` (`--env-mode=loose`) or `globalPassThroughEnv` is used. Teams that enable `loose` mode (or `globalPassThroughEnv`) so runtime tests can read CI variables—without also listing those variables in `globalEnv`—expose their pipeline to silent stale-cache hits.
* **Mitigation in `turbo.json`:**
  ```json
  {
    "globalEnv": ["APP_TAX_RATE", "APP_STRICT_MODE"]
  }
  ```

### 4.2 `implicit-root-json-config` — Out-of-Package File Read (`fs.readFileSync`)
* **Mechanism:** `@monorepo/api` (`apps/api/src/index.ts`) reads `shared/discount-rules.json` from the repository root via `node:fs`. Because `shared/` is not a workspace in `pnpm-workspace.yaml` and is omitted from `turbo.json` `globalDependencies` (and `@monorepo/api` task `inputs`), mutating `bulkThreshold` from `5` to `99` causes `turbo run build lint test --affected` to select **0 packages** and exit `0`, whereas `ci:baseline` runs `@monorepo/api#test` and catches the regression immediately.
* **Mitigation in `turbo.json`:**
  ```json
  {
    "globalDependencies": ["shared/discount-rules.json"]
  }
  ```
  *(Or scope `"inputs": ["$TURBO_DEFAULT$", "../../shared/discount-rules.json"]` on `@monorepo/api`'s package `turbo.json` so unrelated packages are not invalidated.)*

### 4.3 `undeclared-cross-package-dep` — Hidden Cross-Package Contract Outside `package.json`
* **Mechanism:** Turborepo constructs its `--affected` blast radius strictly from `package.json` `dependencies` / `devDependencies`, **not** by scanning arbitrary filesystem reads (`fs.readFileSync`), HTTP calls, or ad-hoc relative paths across sibling apps. When `@monorepo/admin` consumes `apps/api/contract.json` (`orderCsvHeader`) without listing `"@monorepo/api": "workspace:*"` in `apps/admin/package.json`, renaming `total` to `grandTotal` inside `apps/api/contract.json` marks only `@monorepo/api` as affected. `@monorepo/api`'s own unit tests pass, `@monorepo/admin` is skipped, and the breaking contract change merges green.
* **Mitigation:** Extract shared schemas/contracts into a declared shared workspace package (e.g., `@monorepo/types`) or explicitly declare `"@monorepo/api": "workspace:*"` in `apps/admin/package.json` and enforce boundaries via ESLint `import/no-relative-packages`.

---

## 5. Integration Guide for `KAN-20` (`measure`) & `KAN-22` (`REPORT.md`)

### Programmatic API (for `scripts/measure.*` in `KAN-20`)
```js
import { runSeededBugs } from "../scenarios/seeded-bugs/index.mjs";

const seededReport = await runSeededBugs({
  outputPath: "results/seeded-bugs-runs.json"
});
```

### Standalone CLI Usage
```bash
# Run all 6 scenarios and print terminal summary
node scenarios/seeded-bugs/index.mjs

# Run all 6 scenarios and write canonical JSON output
node scenarios/seeded-bugs/index.mjs --out results/seeded-bugs-runs.json

# Run specific scenario(s) during debugging
node scenarios/seeded-bugs/index.mjs --scenario env-tax-rate-stale-cache
```
