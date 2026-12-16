import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { SEEDED_BUG_SCENARIOS } from "./scenarios.mjs";
import {
  buildSeededBugsReport,
  evaluateScenarioOutcome,
  runSeededBugs
} from "./runner.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "../..");

describe("KAN-17 seeded bugs scenario definitions", () => {
  it("defines 6 scenarios covering 3 slip-through risks and 3 DAG control layers", () => {
    expect(SEEDED_BUG_SCENARIOS).toHaveLength(6);

    const ids = SEEDED_BUG_SCENARIOS.map((s) => s.bugId);
    expect(ids).toEqual([
      "env-tax-rate-stale-cache",
      "implicit-root-json-config",
      "undeclared-cross-package-dep",
      "control-leaf-web-regression",
      "control-mid-ui-regression",
      "control-root-types-regression"
    ]);

    const slipThroughCount = SEEDED_BUG_SCENARIOS.filter(
      (s) => s.expectedSlippedThrough
    ).length;
    const controlCount = SEEDED_BUG_SCENARIOS.filter(
      (s) => !s.expectedSlippedThrough
    ).length;
    expect(slipThroughCount).toBe(3);
    expect(controlCount).toBe(3);
  });
});

describe("KAN-17 outcome evaluation and JSON contract", () => {
  it("marks slippedThrough true only when baseline catches a bug that change-based CI misses", () => {
    const slipped = evaluateScenarioOutcome({
      bugId: "env-tax-rate-stale-cache",
      description: "APP_TAX_RATE changed without turbo.json globalEnv",
      baselineExitCode: 1,
      changeExitCode: 0,
      slippedReason:
        "Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv",
      caughtReason: "Both pipelines caught the regression"
    });

    expect(slipped).toEqual({
      bugId: "env-tax-rate-stale-cache",
      description: "APP_TAX_RATE changed without turbo.json globalEnv",
      baselineCaught: true,
      changeCaught: false,
      slippedThrough: true,
      reason:
        "Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv"
    });

    const caught = evaluateScenarioOutcome({
      bugId: "control-leaf-web-regression",
      description: "Direct regression in apps/web/src/index.ts",
      baselineExitCode: 1,
      changeExitCode: 1,
      slippedReason: "Unexpected slip-through",
      caughtReason:
        "turbo --affected detected apps/web git diff, invalidated cache, and failed @monorepo/web#test"
    });

    expect(caught).toEqual({
      bugId: "control-leaf-web-regression",
      description: "Direct regression in apps/web/src/index.ts",
      baselineCaught: true,
      changeCaught: true,
      slippedThrough: false,
      reason:
        "turbo --affected detected apps/web git diff, invalidated cache, and failed @monorepo/web#test"
    });
  });

  it("serializes report conforming strictly to docs/experiment-spec.md results/seeded-bugs-runs.json schema", () => {
    const report = buildSeededBugsReport(
      [
        {
          bugId: "env-tax-rate-stale-cache",
          description: "APP_TAX_RATE changed without turbo.json globalEnv",
          baselineCaught: true,
          changeCaught: false,
          slippedThrough: true,
          reason:
            "Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv"
        }
      ],
      "2026-12-15T12:05:00.000Z"
    );

    expect(report).toEqual({
      generatedAt: "2026-12-15T12:05:00.000Z",
      scenarios: [
        {
          bugId: "env-tax-rate-stale-cache",
          description: "APP_TAX_RATE changed without turbo.json globalEnv",
          baselineCaught: true,
          changeCaught: false,
          slippedThrough: true,
          reason:
            "Cache hit reused stale test output because APP_TAX_RATE was not in globalEnv"
        }
      ]
    });
  });
});

describe("KAN-17 runner isolation, file output, and end-to-end execution", () => {
  it("writes JSON output when outputPath is supplied and cleans up even on custom scenarios", async () => {
    const tempOutDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "seeded-bugs-out-")
    );
    const outputPath = path.join(tempOutDir, "seeded-bugs-runs.json");
    let cleanedUp = false;

    try {
      const report = await runSeededBugs({
        outputPath,
        createWorkspace: async () => ({
          worktreeDir: tempOutDir,
          baseCommit: "deadbeef",
          resetToBase: async () => {},
          cleanup: async () => {
            cleanedUp = true;
          }
        }),
        scenarios: [
          {
            bugId: "mock-slip",
            description: "Mock slip scenario",
            expectedBaselineCaught: true,
            expectedChangeCaught: false,
            expectedSlippedThrough: true,
            run: async () => ({
              baselineExitCode: 1,
              changeExitCode: 0,
              slippedReason: "Mock cache slip",
              caughtReason: "Mock caught"
            })
          }
        ]
      });

      expect(cleanedUp).toBe(true);
      expect(fs.existsSync(outputPath)).toBe(true);
      const onDisk = JSON.parse(fs.readFileSync(outputPath, "utf8"));
      expect(onDisk).toEqual(report);
      expect(onDisk.scenarios[0].slippedThrough).toBe(true);
    } finally {
      fs.rmSync(tempOutDir, { recursive: true, force: true });
    }
  });

  it(
    "executes real Turborepo baseline vs change across slip-through and control scenarios without dirtying the git working tree",
    async () => {
      const statusBefore = execFileSync(
        "git",
        ["status", "--porcelain", "--untracked-files=no"],
        { cwd: REPO_ROOT, encoding: "utf8" }
      );

      const report = await runSeededBugs({
        repoRoot: REPO_ROOT,
        scenarioIds: [
          "env-tax-rate-stale-cache",
          "implicit-root-json-config",
          "undeclared-cross-package-dep",
          "control-leaf-web-regression"
        ]
      });

      const statusAfter = execFileSync(
        "git",
        ["status", "--porcelain", "--untracked-files=no"],
        { cwd: REPO_ROOT, encoding: "utf8" }
      );
      expect(statusAfter).toBe(statusBefore);

      const byId = Object.fromEntries(
        report.scenarios.map((s) => [s.bugId, s])
      );

      expect(byId["env-tax-rate-stale-cache"].baselineCaught).toBe(true);
      expect(byId["env-tax-rate-stale-cache"].changeCaught).toBe(false);
      expect(byId["env-tax-rate-stale-cache"].slippedThrough).toBe(true);

      expect(byId["implicit-root-json-config"].baselineCaught).toBe(true);
      expect(byId["implicit-root-json-config"].changeCaught).toBe(false);
      expect(byId["implicit-root-json-config"].slippedThrough).toBe(true);

      expect(byId["undeclared-cross-package-dep"].baselineCaught).toBe(true);
      expect(byId["undeclared-cross-package-dep"].changeCaught).toBe(false);
      expect(byId["undeclared-cross-package-dep"].slippedThrough).toBe(true);

      expect(byId["control-leaf-web-regression"].baselineCaught).toBe(true);
      expect(byId["control-leaf-web-regression"].changeCaught).toBe(true);
      expect(byId["control-leaf-web-regression"].slippedThrough).toBe(false);
    },
    240_000
  );
});
