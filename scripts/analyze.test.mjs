import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeResults,
  computeStats,
  renderAnalysisMarkdown,
  renderCiTimeChartSvg,
  renderSeededBugsChartSvg,
  verifyRawLogsConsistency
} from "./analyze.mjs";

const SAMPLE_CI_RUNS = {
  generatedAt: "2026-12-15T12:00:00.000Z",
  machine: {
    os: "win32",
    osRelease: "10.0.26300",
    arch: "x64",
    cpuModel: "Test CPU",
    cpuCores: 8,
    nodeVersion: "v22.13.1",
    pnpmVersion: "10.29.2",
    turboVersion: "2.11.14",
    gitCommit: "3a1c360be469274f1f4615be66c6fd4a76c47909"
  },
  protocol: {
    baselineCommand: "pnpm exec turbo run build lint test --cache=local:",
    baselineCacheState: "cold-clean",
    changeCommand: "pnpm exec turbo run build lint test --affected --cache=local:rw",
    changeCacheState: "warm-base-main"
  },
  scenarios: [
    {
      scenarioId: "leaf-web-change",
      description: "Single-line edit in apps/web/src/index.ts",
      targetFile: "apps/web/src/index.ts",
      runs: 5,
      baselineSeconds: [12.1, 11.8, 12.4, 11.9, 12.0],
      changeSeconds: [2.3, 2.1, 2.2, 2.4, 2.2],
      baselineMedianSeconds: 12.0,
      baselineSpreadSeconds: [11.8, 12.4],
      baselineIqrSeconds: 0.4,
      changeMedianSeconds: 2.2,
      changeSpreadSeconds: [2.1, 2.4],
      changeIqrSeconds: 0.2,
      baselineRuns: [
        { run: 1, durationSeconds: 12.1, exitCode: 0, tasksSuccessful: 21, tasksTotal: 21, tasksCached: 0, logFile: "results/raw/leaf-web-change-baseline-run-1.log" },
        { run: 2, durationSeconds: 11.8, exitCode: 0, tasksSuccessful: 21, tasksTotal: 21, tasksCached: 0, logFile: "results/raw/leaf-web-change-baseline-run-2.log" },
        { run: 3, durationSeconds: 12.4, exitCode: 0, tasksSuccessful: 21, tasksTotal: 21, tasksCached: 0, logFile: "results/raw/leaf-web-change-baseline-run-3.log" },
        { run: 4, durationSeconds: 11.9, exitCode: 0, tasksSuccessful: 21, tasksTotal: 21, tasksCached: 0, logFile: "results/raw/leaf-web-change-baseline-run-4.log" },
        { run: 5, durationSeconds: 12.0, exitCode: 0, tasksSuccessful: 21, tasksTotal: 21, tasksCached: 0, logFile: "results/raw/leaf-web-change-baseline-run-5.log" }
      ],
      changeRuns: [
        { run: 1, durationSeconds: 2.3, exitCode: 0, tasksSuccessful: 7, tasksTotal: 7, tasksCached: 4, logFile: "results/raw/leaf-web-change-change-run-1.log" },
        { run: 2, durationSeconds: 2.1, exitCode: 0, tasksSuccessful: 7, tasksTotal: 7, tasksCached: 4, logFile: "results/raw/leaf-web-change-change-run-2.log" },
        { run: 3, durationSeconds: 2.2, exitCode: 0, tasksSuccessful: 7, tasksTotal: 7, tasksCached: 4, logFile: "results/raw/leaf-web-change-change-run-3.log" },
        { run: 4, durationSeconds: 2.4, exitCode: 0, tasksSuccessful: 7, tasksTotal: 7, tasksCached: 4, logFile: "results/raw/leaf-web-change-change-run-4.log" },
        { run: 5, durationSeconds: 2.2, exitCode: 0, tasksSuccessful: 7, tasksTotal: 7, tasksCached: 4, logFile: "results/raw/leaf-web-change-change-run-5.log" }
      ]
    }
  ]
};

const SAMPLE_SEEDED_BUGS = {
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
    },
    {
      bugId: "control-leaf-web-regression",
      description: "Direct regression in apps/web/src/index.ts",
      baselineCaught: true,
      changeCaught: true,
      slippedThrough: false,
      reason: "turbo --affected detected apps/web edit and failed @monorepo/web#test"
    }
  ]
};

describe("KAN-21 statistical helpers", () => {
  it("computes median, min, max, and IQR for odd and even sample sizes", () => {
    const stats5 = computeStats([12.1, 11.8, 12.4, 11.9, 12.0]);
    expect(stats5.median).toBe(12.0);
    expect(stats5.min).toBe(11.8);
    expect(stats5.max).toBe(12.4);
    expect(stats5.q1).toBeCloseTo(11.85, 5);
    expect(stats5.q3).toBeCloseTo(12.25, 5);
    expect(stats5.iqr).toBeCloseTo(0.4, 5);

    const stats4 = computeStats([10, 20, 30, 40]);
    expect(stats4.median).toBe(25);
    expect(stats4.q1).toBe(15);
    expect(stats4.q3).toBe(35);
    expect(stats4.iqr).toBe(20);
  });

  it("rejects datasets with fewer than 5 runs per rubric requirement", () => {
    const invalidCi = {
      ...SAMPLE_CI_RUNS,
      scenarios: [
        {
          ...SAMPLE_CI_RUNS.scenarios[0],
          runs: 4,
          baselineSeconds: [12.1, 11.8, 12.4, 11.9],
          changeSeconds: [2.3, 2.1, 2.2, 2.4]
        }
      ]
    };

    expect(() =>
      analyzeResults({
        ciRuns: invalidCi,
        seededBugs: SAMPLE_SEEDED_BUGS
      })
    ).toThrow(/at least 5/i);
  });
});

describe("KAN-21 raw log consistency verification", () => {
  it("verifies real committed results/ci-time-runs.json against results/raw/*.log and results/ci-time-runs.csv", () => {
    const repoRoot = path.resolve(import.meta.dirname, "..");
    const ciRuns = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "results/ci-time-runs.json"), "utf8")
    );
    const check = verifyRawLogsConsistency(ciRuns, repoRoot);
    expect(check.verifiedLogCount).toBe(30);
    expect(check.verifiedCsvRowCount).toBe(30);
    expect(check.mismatches).toEqual([]);
  });
});

describe("KAN-21 markdown summary, 1-1 traceability, and chart generation", () => {
  it("computes savings, speedup, and renders 3-decimal traceability markdown + SVG charts", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kan21-analyze-"));

    try {
      const analysis = analyzeResults({
        ciRuns: SAMPLE_CI_RUNS,
        seededBugs: SAMPLE_SEEDED_BUGS,
        ciPath: "results/ci-time-runs.json",
        bugsPath: "results/seeded-bugs-runs.json"
      });

      expect(analysis.ciScenarios[0].savedSeconds).toBeCloseTo(9.8, 5);
      expect(analysis.ciScenarios[0].speedupPercent).toBeCloseTo(81.667, 2);
      expect(analysis.ciScenarios[0].baselineTaskProfile).toEqual({ cached: 0, total: 21 });
      expect(analysis.ciScenarios[0].changeTaskProfile).toEqual({ cached: 4, total: 7 });
      expect(analysis.ciScenarios[0].baselineMedianLogFile).toBe(
        "results/raw/leaf-web-change-baseline-run-5.log"
      );

      const md = renderAnalysisMarkdown(analysis);
      expect(md).toContain("12.000 s");
      expect(md).toContain("2.200 s");
      expect(md).toContain("results/ci-time-runs.json#scenarios[0].baselineSeconds");
      expect(md).toContain("results/raw/leaf-web-change-baseline-run-5.log");
      expect(md).toContain("results/seeded-bugs-runs.json#scenarios[0]");
      expect(md).toContain("docs/charts/ci-time-comparison.png");
      expect(md).toContain("docs/charts/seeded-bugs-matrix.png");

      const ciSvg = renderCiTimeChartSvg(analysis);
      const bugsSvg = renderSeededBugsChartSvg(analysis);
      expect(ciSvg).toContain("<svg");
      expect(ciSvg).toContain("leaf-web-change");
      expect(bugsSvg).toContain("<svg");
      expect(bugsSvg).toContain("env-tax-rate-stale-cache");
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
