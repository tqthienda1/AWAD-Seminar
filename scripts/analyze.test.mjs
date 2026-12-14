import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  analyzeResults,
  computeStats,
  renderAnalysisMarkdown,
  renderCiTimeChartSvg,
  renderSeededBugsChartSvg
} from "./analyze.mjs";

const SAMPLE_CI_RUNS = {
  generatedAt: "2026-12-15T12:00:00.000Z",
  machine: {
    os: "win32",
    arch: "x64",
    cpuModel: "Test CPU",
    cpuCores: 8,
    nodeVersion: "v22.13.1",
    pnpmVersion: "10.29.2",
    turboVersion: "2.11.14"
  },
  scenarios: [
    {
      scenarioId: "leaf-web-change",
      description: "Single-line edit in apps/web/src/index.ts",
      runs: 5,
      baselineSeconds: [12.1, 11.8, 12.4, 11.9, 12.0],
      changeSeconds: [2.3, 2.1, 2.2, 2.4, 2.2],
      baselineMedianSeconds: 12.0,
      baselineSpreadSeconds: [11.8, 12.4],
      changeMedianSeconds: 2.2,
      changeSpreadSeconds: [2.1, 2.4]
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

describe("KAN-21 markdown summary, 1-1 traceability, and SVG chart generation", () => {
  it("computes savings, speedup, and renders traceability markdown + SVG charts to disk", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kan21-analyze-"));

    try {
      const ciPath = path.join(tempDir, "results/ci-time-runs.json");
      const bugsPath = path.join(tempDir, "results/seeded-bugs-runs.json");
      const summaryPath = path.join(tempDir, "docs/analysis-summary.md");
      const chartsDir = path.join(tempDir, "docs/charts");

      fs.mkdirSync(path.dirname(ciPath), { recursive: true });
      fs.writeFileSync(ciPath, JSON.stringify(SAMPLE_CI_RUNS, null, 2));
      fs.writeFileSync(bugsPath, JSON.stringify(SAMPLE_SEEDED_BUGS, null, 2));

      const analysis = analyzeResults({
        ciRuns: SAMPLE_CI_RUNS,
        seededBugs: SAMPLE_SEEDED_BUGS,
        ciPath: "results/ci-time-runs.json",
        bugsPath: "results/seeded-bugs-runs.json"
      });

      expect(analysis.ciScenarios[0].savedSeconds).toBeCloseTo(9.8, 5);
      expect(analysis.ciScenarios[0].speedupPercent).toBeCloseTo(81.67, 1);
      expect(analysis.seededSummary.total).toBe(2);
      expect(analysis.seededSummary.baselineCaught).toBe(2);
      expect(analysis.seededSummary.changeCaught).toBe(1);
      expect(analysis.seededSummary.slippedThrough).toBe(1);

      const md = renderAnalysisMarkdown(analysis);
      expect(md).toContain("12.00 s");
      expect(md).toContain("2.20 s");
      expect(md).toContain("results/ci-time-runs.json#scenarios[0].baselineSeconds");
      expect(md).toContain("results/seeded-bugs-runs.json#scenarios[0]");
      expect(md).toContain("env-tax-rate-stale-cache");

      const ciSvg = renderCiTimeChartSvg(analysis);
      const bugsSvg = renderSeededBugsChartSvg(analysis);
      expect(ciSvg).toContain("<svg");
      expect(ciSvg).toContain("leaf-web-change");
      expect(bugsSvg).toContain("<svg");
      expect(bugsSvg).toContain("env-tax-rate-stale-cache");

      fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
      fs.mkdirSync(chartsDir, { recursive: true });
      fs.writeFileSync(summaryPath, md, "utf8");
      fs.writeFileSync(path.join(chartsDir, "ci-time-comparison.svg"), ciSvg, "utf8");
      fs.writeFileSync(path.join(chartsDir, "seeded-bugs-matrix.svg"), bugsSvg, "utf8");

      expect(fs.existsSync(summaryPath)).toBe(true);
      expect(fs.existsSync(path.join(chartsDir, "ci-time-comparison.svg"))).toBe(true);
      expect(fs.existsSync(path.join(chartsDir, "seeded-bugs-matrix.svg"))).toBe(true);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
