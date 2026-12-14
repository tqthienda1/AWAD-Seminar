import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function medianOfSorted(sorted) {
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Computes median, min, max, Q1, Q3, and IQR from a numeric array.
 */
export function computeStats(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("Cannot compute stats for an empty array");
  }
  const sorted = [...values].map(Number).sort((a, b) => a - b);
  if (sorted.some((v) => !Number.isFinite(v))) {
    throw new Error("All measurement values must be finite numbers");
  }

  const n = sorted.length;
  const mid = Math.floor(n / 2);
  const lowerHalf = sorted.slice(0, mid);
  const upperHalf = n % 2 === 0 ? sorted.slice(mid) : sorted.slice(mid + 1);

  const median = medianOfSorted(sorted);
  const q1 = lowerHalf.length > 0 ? medianOfSorted(lowerHalf) : sorted[0];
  const q3 = upperHalf.length > 0 ? medianOfSorted(upperHalf) : sorted[n - 1];

  return {
    count: n,
    min: sorted[0],
    max: sorted[n - 1],
    median,
    q1,
    q3,
    iqr: q3 - q1
  };
}

/**
 * Validates and analyzes raw JSON results from KAN-20 (`results/ci-time-runs.json`)
 * and KAN-17 (`results/seeded-bugs-runs.json`).
 */
export function analyzeResults({
  ciRuns,
  seededBugs,
  ciPath = "results/ci-time-runs.json",
  bugsPath = "results/seeded-bugs-runs.json"
}) {
  if (!ciRuns || !Array.isArray(ciRuns.scenarios) || ciRuns.scenarios.length === 0) {
    throw new Error(`Invalid or empty scenarios in ${ciPath}`);
  }
  if (
    !seededBugs ||
    !Array.isArray(seededBugs.scenarios) ||
    seededBugs.scenarios.length === 0
  ) {
    throw new Error(`Invalid or empty scenarios in ${bugsPath}`);
  }

  const ciScenarios = ciRuns.scenarios.map((scenario, index) => {
    const baseline = scenario.baselineSeconds;
    const change = scenario.changeSeconds;
    if (!Array.isArray(baseline) || !Array.isArray(change)) {
      throw new Error(`Scenario ${scenario.scenarioId} missing timing arrays`);
    }
    if (baseline.length < 5 || change.length < 5 || Number(scenario.runs) < 5) {
      throw new Error(
        `Scenario ${scenario.scenarioId} must have at least 5 independent runs (got baseline=${baseline.length}, change=${change.length}, runs=${scenario.runs})`
      );
    }

    const baselineStats = computeStats(baseline);
    const changeStats = computeStats(change);
    const savedSeconds = baselineStats.median - changeStats.median;
    const speedupPercent =
      baselineStats.median > 0 ? (savedSeconds / baselineStats.median) * 100 : 0;
    const speedupRatio =
      changeStats.median > 0 ? baselineStats.median / changeStats.median : 0;

    return {
      index,
      scenarioId: scenario.scenarioId,
      description: scenario.description,
      runs: baseline.length,
      baselineStats,
      changeStats,
      savedSeconds,
      speedupPercent,
      speedupRatio,
      baselineTraceRef: `${ciPath}#scenarios[${index}].baselineSeconds`,
      changeTraceRef: `${ciPath}#scenarios[${index}].changeSeconds`
    };
  });

  const seededScenarios = seededBugs.scenarios.map((scenario, index) => ({
    index,
    bugId: scenario.bugId,
    description: scenario.description,
    baselineCaught: Boolean(scenario.baselineCaught),
    changeCaught: Boolean(scenario.changeCaught),
    slippedThrough: Boolean(scenario.slippedThrough),
    reason: String(scenario.reason),
    traceRef: `${bugsPath}#scenarios[${index}]`
  }));

  const seededSummary = {
    total: seededScenarios.length,
    baselineCaught: seededScenarios.filter((s) => s.baselineCaught).length,
    changeCaught: seededScenarios.filter((s) => s.changeCaught).length,
    slippedThrough: seededScenarios.filter((s) => s.slippedThrough).length
  };

  return {
    ciPath,
    bugsPath,
    ciGeneratedAt: ciRuns.generatedAt,
    bugsGeneratedAt: seededBugs.generatedAt,
    machine: ciRuns.machine ?? {},
    ciScenarios,
    seededScenarios,
    seededSummary
  };
}

/**
 * Renders docs/analysis-summary.md with median, min-max, IQR, and 1-to-1 raw log traceability.
 */
export function renderAnalysisMarkdown(analysis) {
  const m = analysis.machine;
  const lines = [
    "# Seminar E5 — Quantitative Analysis Summary (`KAN-21`)",
    "",
    `- **CI Timing Source:** \`${analysis.ciPath}\` (generated \`${analysis.ciGeneratedAt ?? "unknown"}\`)`,
    `- **Seeded Bugs Source:** \`${analysis.bugsPath}\` (generated \`${analysis.bugsGeneratedAt ?? "unknown"}\`)`,
    `- **Machine & Versions:** \`${m.os ?? "?"}/${m.arch ?? "?"}\`, ${m.cpuCores ?? "?"} cores (${m.cpuModel ?? "unknown"}), Node \`${m.nodeVersion ?? "?"}\`, pnpm \`${m.pnpmVersion ?? "?"}\`, turbo \`${m.turboVersion ?? "?"}\``,
    "",
    "## 1. CI Execution Time Comparison (Baseline vs Change-Based CI)",
    "",
    "| Scenario | Runs | Baseline Median (s) | Baseline Min–Max (s) | Baseline IQR (s) | Change Median (s) | Change Min–Max (s) | Change IQR (s) | Saved (s) | Speedup |",
    "| :--- | ---: | ---: | :---: | ---: | ---: | :---: | ---: | ---: | ---: |"
  ];

  for (const s of analysis.ciScenarios) {
    lines.push(
      `| \`${s.scenarioId}\` | ${s.runs} | ${s.baselineStats.median.toFixed(2)} s | ${s.baselineStats.min.toFixed(2)}–${s.baselineStats.max.toFixed(2)} s | ${s.baselineStats.iqr.toFixed(2)} s | ${s.changeStats.median.toFixed(2)} s | ${s.changeStats.min.toFixed(2)}–${s.changeStats.max.toFixed(2)} s | ${s.changeStats.iqr.toFixed(2)} s | ${s.savedSeconds.toFixed(2)} s | ${s.speedupPercent.toFixed(1)}% (${s.speedupRatio.toFixed(2)}x) |`
    );
  }

  lines.push(
    "",
    "## 2. Seeded Bugs Detection Matrix",
    "",
    `Summary: **${analysis.seededSummary.slippedThrough}/${analysis.seededSummary.baselineCaught}** baseline-detected defects slipped through Change-Based CI.`,
    "",
    "| Bug ID | Description | Baseline | Change | Slipped Through? | Technical Root Cause |",
    "| :--- | :--- | :---: | :---: | :---: | :--- |"
  );

  for (const b of analysis.seededScenarios) {
    lines.push(
      `| \`${b.bugId}\` | ${b.description} | ${b.baselineCaught ? "Caught" : "Missed"} | ${b.changeCaught ? "Caught" : "Missed"} | ${b.slippedThrough ? "**Yes**" : "No"} | ${b.reason} |`
    );
  }

  lines.push(
    "",
    "## 3. 1-to-1 Raw Log Traceability Table",
    "",
    "| Reported Metric / Row | Exact Value | Raw Log Reference |",
    "| :--- | :--- | :--- |"
  );

  for (const s of analysis.ciScenarios) {
    lines.push(
      `| \`${s.scenarioId}\` Baseline Median (Range) | ${s.baselineStats.median.toFixed(2)} s (${s.baselineStats.min.toFixed(2)}–${s.baselineStats.max.toFixed(2)} s) | \`${s.baselineTraceRef}\` |`
    );
    lines.push(
      `| \`${s.scenarioId}\` Change Median (Range) | ${s.changeStats.median.toFixed(2)} s (${s.changeStats.min.toFixed(2)}–${s.changeStats.max.toFixed(2)} s) | \`${s.changeTraceRef}\` |`
    );
  }

  for (const b of analysis.seededScenarios) {
    lines.push(
      `| \`${b.bugId}\` Outcome | baselineCaught=${b.baselineCaught}, changeCaught=${b.changeCaught}, slippedThrough=${b.slippedThrough} | \`${b.traceRef}\` |`
    );
  }

  lines.push(
    "",
    "## 4. Generated Charts",
    "",
    "- `docs/charts/ci-time-comparison.svg` — Median CI time (s) with min–max range bars.",
    "- `docs/charts/seeded-bugs-matrix.svg` — Baseline vs Change-Based CI defect detection matrix.",
    ""
  );

  return lines.join("\n");
}

/**
 * Generates a high-contrast, large-font SVG bar chart comparing Baseline vs Change CI times
 * with min-max spread whiskers.
 */
export function renderCiTimeChartSvg(analysis) {
  const width = 920;
  const rowHeight = 110;
  const topPad = 95;
  const bottomPad = 55;
  const leftPad = 230;
  const rightPad = 140;
  const height = topPad + analysis.ciScenarios.length * rowHeight + bottomPad;
  const plotWidth = width - leftPad - rightPad;

  const maxVal = Math.max(
    1,
    ...analysis.ciScenarios.flatMap((s) => [s.baselineStats.max, s.changeStats.max])
  );
  const scaleX = (v) => leftPad + (v / (maxVal * 1.15)) * plotWidth;

  const rows = analysis.ciScenarios
    .map((s, i) => {
      const y = topPad + i * rowHeight;
      const baseW = scaleX(s.baselineStats.median) - leftPad;
      const chgW = scaleX(s.changeStats.median) - leftPad;
      const baseMinX = scaleX(s.baselineStats.min);
      const baseMaxX = scaleX(s.baselineStats.max);
      const chgMinX = scaleX(s.changeStats.min);
      const chgMaxX = scaleX(s.changeStats.max);

      return [
        `<text x="${leftPad - 16}" y="${y + 38}" text-anchor="end" font-size="16" font-weight="700" fill="#1e293b">${escapeXml(s.scenarioId)}</text>`,
        `<text x="${leftPad - 16}" y="${y + 58}" text-anchor="end" font-size="13" fill="#475569">-${s.speedupPercent.toFixed(1)}% (${s.speedupRatio.toFixed(2)}x)</text>`,
        `<rect x="${leftPad}" y="${y + 10}" width="${Math.max(2, baseW).toFixed(1)}" height="26" rx="4" fill="#334155" />`,
        `<line x1="${baseMinX.toFixed(1)}" y1="${y + 23}" x2="${baseMaxX.toFixed(1)}" y2="${y + 23}" stroke="#0f172a" stroke-width="2.5" />`,
        `<text x="${(Math.max(scaleX(s.baselineStats.median), baseMaxX) + 10).toFixed(1)}" y="${y + 29}" font-size="14" font-weight="600" fill="#0f172a">${s.baselineStats.median.toFixed(2)}s (${s.baselineStats.min.toFixed(1)}–${s.baselineStats.max.toFixed(1)}s)</text>`,
        `<rect x="${leftPad}" y="${y + 44}" width="${Math.max(2, chgW).toFixed(1)}" height="26" rx="4" fill="#0284c7" />`,
        `<line x1="${chgMinX.toFixed(1)}" y1="${y + 57}" x2="${chgMaxX.toFixed(1)}" y2="${y + 57}" stroke="#0369a1" stroke-width="2.5" />`,
        `<text x="${(Math.max(scaleX(s.changeStats.median), chgMaxX) + 10).toFixed(1)}" y="${y + 63}" font-size="14" font-weight="600" fill="#0369a1">${s.changeStats.median.toFixed(2)}s (${s.changeStats.min.toFixed(1)}–${s.changeStats.max.toFixed(1)}s)</text>`
      ].join("\n  ");
    })
    .join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Segoe UI, Arial, sans-serif">`,
    `  <rect width="100%" height="100%" fill="#ffffff" />`,
    `  <text x="32" y="38" font-size="22" font-weight="700" fill="#0f172a">CI Execution Time: Baseline vs Change-Based (--affected)</text>`,
    `  <text x="32" y="64" font-size="14" fill="#475569">Bars show median wall-clock seconds; whiskers show min–max spread (n >= 5 runs)</text>`,
    `  <rect x="${width - 310}" y="22" width="16" height="16" rx="3" fill="#334155" />`,
    `  <text x="${width - 288}" y="35" font-size="14" fill="#1e293b">Baseline (uncached)</text>`,
    `  <rect x="${width - 310}" y="46" width="16" height="16" rx="3" fill="#0284c7" />`,
    `  <text x="${width - 288}" y="59" font-size="14" fill="#1e293b">Change (--affected + cache)</text>`,
    `  <line x1="${leftPad}" y1="${topPad - 8}" x2="${leftPad}" y2="${height - bottomPad}" stroke="#cbd5e1" stroke-width="1.5" />`,
    `  ${rows}`,
    `</svg>`,
    ""
  ].join("\n");
}

/**
 * Generates an SVG visual matrix summarizing Seeded Bugs detection vs slip-through.
 */
export function renderSeededBugsChartSvg(analysis) {
  const width = 920;
  const rowHeight = 52;
  const topPad = 105;
  const bottomPad = 35;
  const height = topPad + analysis.seededScenarios.length * rowHeight + bottomPad;

  const rows = analysis.seededScenarios
    .map((b, i) => {
      const y = topPad + i * rowHeight;
      const bg = i % 2 === 0 ? "#f8fafc" : "#ffffff";
      const baseColor = b.baselineCaught ? "#16a34a" : "#dc2626";
      const chgColor = b.changeCaught ? "#16a34a" : "#dc2626";
      const slipColor = b.slippedThrough ? "#dc2626" : "#0284c7";

      return [
        `<rect x="24" y="${y}" width="${width - 48}" height="${rowHeight - 4}" rx="6" fill="${bg}" />`,
        `<text x="40" y="${y + 30}" font-size="15" font-weight="700" fill="#0f172a">${escapeXml(b.bugId)}</text>`,
        `<rect x="400" y="${y + 10}" width="120" height="28" rx="14" fill="${baseColor}" />`,
        `<text x="460" y="${y + 29}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">${b.baselineCaught ? "CAUGHT" : "MISSED"}</text>`,
        `<rect x="550" y="${y + 10}" width="120" height="28" rx="14" fill="${chgColor}" />`,
        `<text x="610" y="${y + 29}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">${b.changeCaught ? "CAUGHT" : "MISSED"}</text>`,
        `<rect x="700" y="${y + 10}" width="170" height="28" rx="14" fill="${slipColor}" />`,
        `<text x="785" y="${y + 29}" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">${b.slippedThrough ? "SLIPPED THROUGH" : "CONTROL OK"}</text>`
      ].join("\n  ");
    })
    .join("\n  ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Segoe UI, Arial, sans-serif">`,
    `  <rect width="100%" height="100%" fill="#ffffff" />`,
    `  <text x="32" y="38" font-size="22" font-weight="700" fill="#0f172a">Seeded Bugs Detection Matrix (Baseline vs Change-Based CI)</text>`,
    `  <text x="32" y="62" font-size="14" fill="#475569">Slipped through Change-Based CI: ${analysis.seededSummary.slippedThrough}/${analysis.seededSummary.baselineCaught} baseline-caught defects</text>`,
    `  <text x="40" y="92" font-size="14" font-weight="700" fill="#334155">Scenario ID</text>`,
    `  <text x="460" y="92" text-anchor="middle" font-size="14" font-weight="700" fill="#334155">Baseline CI</text>`,
    `  <text x="610" y="92" text-anchor="middle" font-size="14" font-weight="700" fill="#334155">Change CI</text>`,
    `  <text x="785" y="92" text-anchor="middle" font-size="14" font-weight="700" fill="#334155">Outcome</text>`,
    `  ${rows}`,
    `</svg>`,
    ""
  ].join("\n");
}

export function runAnalysisCli({
  repoRoot = DEFAULT_REPO_ROOT,
  ciRelPath = "results/ci-time-runs.json",
  bugsRelPath = "results/seeded-bugs-runs.json",
  summaryRelPath = "docs/analysis-summary.md",
  chartsRelDir = "docs/charts"
} = {}) {
  const ciFullPath = path.resolve(repoRoot, ciRelPath);
  const bugsFullPath = path.resolve(repoRoot, bugsRelPath);

  if (!fs.existsSync(ciFullPath)) {
    throw new Error(
      `Missing ${ciRelPath}. Run KAN-20 (measure) first to generate raw CI timing logs.`
    );
  }
  if (!fs.existsSync(bugsFullPath)) {
    throw new Error(
      `Missing ${bugsRelPath}. Run KAN-17 (seeded-bugs) or KAN-20 (measure) first.`
    );
  }

  const ciRuns = JSON.parse(fs.readFileSync(ciFullPath, "utf8"));
  const seededBugs = JSON.parse(fs.readFileSync(bugsFullPath, "utf8"));
  const analysis = analyzeResults({
    ciRuns,
    seededBugs,
    ciPath: ciRelPath,
    bugsPath: bugsRelPath
  });

  const summaryPath = path.resolve(repoRoot, summaryRelPath);
  const chartsDir = path.resolve(repoRoot, chartsRelDir);
  fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
  fs.mkdirSync(chartsDir, { recursive: true });

  fs.writeFileSync(summaryPath, renderAnalysisMarkdown(analysis), "utf8");
  fs.writeFileSync(
    path.join(chartsDir, "ci-time-comparison.svg"),
    renderCiTimeChartSvg(analysis),
    "utf8"
  );
  fs.writeFileSync(
    path.join(chartsDir, "seeded-bugs-matrix.svg"),
    renderSeededBugsChartSvg(analysis),
    "utf8"
  );

  return analysis;
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  try {
    const analysis = runAnalysisCli();
    console.log(
      `Analysis complete: ${analysis.ciScenarios.length} CI timing scenario(s), ${analysis.seededScenarios.length} seeded bug scenario(s).`
    );
    console.log("Generated docs/analysis-summary.md and docs/charts/*.svg");
  } catch (err) {
    console.error("Analysis failed:", err.message);
    process.exitCode = 1;
  }
}
