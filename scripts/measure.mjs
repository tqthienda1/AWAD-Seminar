import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  createIsolatedWorkspace,
  runSeededBugs
} from "../scenarios/seeded-bugs/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "..");

const TIMING_SCENARIOS = [
  {
    scenarioId: "leaf-web-change",
    description:
      "Single-line edit in apps/web/src/index.ts (leaf app, 1/7 packages affected)",
    targetFile: "apps/web/src/index.ts"
  },
  {
    scenarioId: "mid-ui-change",
    description:
      "Single-line edit in packages/ui/src/index.ts (mid-layer package, 3/7 packages affected)",
    targetFile: "packages/ui/src/index.ts"
  },
  {
    scenarioId: "root-types-change",
    description:
      "Single-line edit in packages/types/src/index.ts (root package, 6/7 packages affected)",
    targetFile: "packages/types/src/index.ts"
  }
];

function round3(value) {
  return Number(value.toFixed(3));
}

function stripAnsi(text) {
  return text.replace(/\x1B\[[0-9;]*[A-Za-z]/g, "");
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

  const median = round3(medianOfSorted(sorted));
  const q1 = round3(lowerHalf.length > 0 ? medianOfSorted(lowerHalf) : sorted[0]);
  const q3 = round3(
    upperHalf.length > 0 ? medianOfSorted(upperHalf) : sorted[n - 1]
  );

  return {
    count: n,
    min: round3(sorted[0]),
    max: round3(sorted[n - 1]),
    median,
    q1,
    q3,
    iqr: round3(q3 - q1)
  };
}

function parseCliArgs(argv) {
  let runs = 5;
  let outDir = "results";
  let skipSeededBugs = false;
  const scenarioIds = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      continue;
    }
    if ((arg === "--runs" || arg === "-n") && argv[i + 1] !== undefined) {
      const parsed = Number(argv[i + 1]);
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Invalid --runs value: ${argv[i + 1]} (must be integer >= 1)`);
      }
      runs = parsed;
      i += 1;
    } else if ((arg === "--out-dir" || arg === "-o") && argv[i + 1]) {
      outDir = argv[i + 1];
      i += 1;
    } else if ((arg === "--scenario" || arg === "-s") && argv[i + 1]) {
      scenarioIds.push(argv[i + 1]);
      i += 1;
    } else if (arg === "--skip-seeded-bugs") {
      skipSeededBugs = true;
    } else {
      throw new Error(`Unknown or incomplete CLI argument: ${arg}`);
    }
  }

  if (runs < 5) {
    console.warn(
      `[warn] Running with --runs ${runs}. Rubric requires >= 5 independent runs per scenario.`
    );
  }

  return { runs, outDir, skipSeededBugs, scenarioIds };
}

function runGit(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  }).trim();
}

function runPnpm(cwd, args, extraEnv = {}) {
  const isWin = process.platform === "win32";
  const env = {
    ...process.env,
    CI: "1",
    TURBO_TELEMETRY_DISABLED: "1",
    DO_NOT_TRACK: "1",
    ...extraEnv
  };

  const startNs = process.hrtime.bigint();
  const res = isWin
    ? spawnSync("cmd.exe", ["/d", "/s", "/c", "pnpm", ...args], {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
        encoding: "utf8",
        timeout: 180_000,
        windowsHide: true,
        maxBuffer: 32 * 1024 * 1024
      })
    : spawnSync("pnpm", args, {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
        encoding: "utf8",
        timeout: 180_000,
        maxBuffer: 32 * 1024 * 1024
      });
  const endNs = process.hrtime.bigint();

  if (res.error) {
    throw res.error;
  }

  const durationSeconds = round3(Number(endNs - startNs) / 1e9);

  return {
    exitCode: res.status ?? 1,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
    durationSeconds
  };
}

function parseTurboSummary(stdout, stderr) {
  const clean = stripAnsi(`${stdout}\n${stderr}`);
  const tasksMatch = clean.match(/Tasks:\s+(\d+)\s+successful,\s+(\d+)\s+total/);
  const cachedMatch = clean.match(/Cached:\s+(\d+)\s+cached,\s+(\d+)\s+total/);

  return {
    tasksSuccessful: tasksMatch ? Number(tasksMatch[1]) : null,
    tasksTotal: tasksMatch
      ? Number(tasksMatch[2])
      : cachedMatch
        ? Number(cachedMatch[2])
        : null,
    tasksCached: cachedMatch ? Number(cachedMatch[1]) : 0
  };
}

function collectMachineInfo(repoRoot) {
  const pnpmRes = runPnpm(repoRoot, ["--version"]);
  const turboRes = runPnpm(repoRoot, ["exec", "turbo", "--version"]);
  let gitCommit = "unknown";
  try {
    gitCommit = runGit(repoRoot, ["rev-parse", "HEAD"]);
  } catch {
    // ignore if outside git repo
  }

  return {
    os: process.platform,
    osRelease: os.release(),
    arch: process.arch,
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    cpuCores: os.cpus().length,
    nodeVersion: process.version,
    pnpmVersion: pnpmRes.stdout.trim(),
    turboVersion: turboRes.stdout.trim(),
    gitCommit
  };
}

function applyMarkerAndCommit(worktreeDir, targetFile, markerValue, commitMessage) {
  runGit(worktreeDir, ["checkout", "-B", "pr-change"]);
  const fullPath = path.join(worktreeDir, targetFile);
  const current = fs.readFileSync(fullPath, "utf8");
  const suffix = current.endsWith("\n") ? "" : "\n";
  const updated = `${current}${suffix}export const MEASURE_RUN_MARKER = "${markerValue}";\n`;
  fs.writeFileSync(fullPath, updated, "utf8");
  runGit(worktreeDir, ["add", targetFile]);
  runGit(worktreeDir, ["commit", "-m", commitMessage]);
  return runGit(worktreeDir, ["rev-parse", "HEAD"]);
}

function writeRawLog({
  rawDir,
  relativeOutDirPosix,
  scenarioId,
  config,
  runIndex,
  command,
  gitBase,
  gitHead,
  cacheState,
  execResult,
  parsed
}) {
  const fileName = `${scenarioId}-${config}-run-${runIndex}.log`;
  const fullPath = path.join(rawDir, fileName);
  const relLogPath = `${relativeOutDirPosix}/raw/${fileName}`;

  const header = [
    `timestamp: ${new Date().toISOString()}`,
    `scenarioId: ${scenarioId}`,
    `config: ${config}`,
    `run: ${runIndex}`,
    `command: ${command}`,
    `gitBase: ${gitBase}`,
    `gitHead: ${gitHead}`,
    `cacheState: ${cacheState}`,
    `durationSeconds: ${execResult.durationSeconds}`,
    `exitCode: ${execResult.exitCode}`,
    `tasksSuccessful: ${parsed.tasksSuccessful ?? "unknown"}`,
    `tasksCached: ${parsed.tasksCached ?? "unknown"}`,
    `tasksTotal: ${parsed.tasksTotal ?? "unknown"}`,
    "=== STDOUT ===",
    execResult.stdout.trimEnd(),
    "=== STDERR ===",
    execResult.stderr.trimEnd(),
    ""
  ].join("\n");

  fs.writeFileSync(fullPath, header, "utf8");
  return relLogPath;
}

function formatTable(headers, rows) {
  const widths = headers.map((h, idx) =>
    Math.max(h.length, ...rows.map((r) => String(r[idx]).length))
  );
  const sep = `+-${widths.map((w) => "-".repeat(w)).join("-+-")}-+`;
  const formatRow = (cols) =>
    `| ${cols.map((c, idx) => String(c).padEnd(widths[idx])).join(" | ")} |`;

  return [sep, formatRow(headers), sep, ...rows.map(formatRow), sep].join("\n");
}

function printSummary(ciReport, seededReport) {
  console.log("\n=== CI Execution Time Summary (Baseline vs Change-Based + Cache) ===");
  const timingHeaders = [
    "Scenario",
    "Runs",
    "Base Med (s)",
    "Base Min-Max (s)",
    "Base IQR (s)",
    "Chg Med (s)",
    "Chg Min-Max (s)",
    "Chg IQR (s)",
    "Saved (s)",
    "Speedup (%)"
  ];
  const timingRows = ciReport.scenarios.map((s) => [
    s.scenarioId,
    s.runs,
    s.baselineMedianSeconds.toFixed(3),
    `${s.baselineSpreadSeconds[0].toFixed(3)}-${s.baselineSpreadSeconds[1].toFixed(3)}`,
    s.baselineIqrSeconds.toFixed(3),
    s.changeMedianSeconds.toFixed(3),
    `${s.changeSpreadSeconds[0].toFixed(3)}-${s.changeSpreadSeconds[1].toFixed(3)}`,
    s.changeIqrSeconds.toFixed(3),
    s.savedSeconds.toFixed(3),
    `${s.speedupPercent.toFixed(1)}%`
  ]);
  console.log(formatTable(timingHeaders, timingRows));

  if (seededReport) {
    console.log("\n=== Seeded Bugs Evaluation Summary ===");
    const bugHeaders = ["Bug ID", "Baseline", "Change", "Outcome"];
    const bugRows = seededReport.scenarios.map((s) => [
      s.bugId,
      s.baselineCaught ? "CAUGHT (RED)" : "MISSED (GREEN)",
      s.changeCaught ? "CAUGHT (RED)" : "MISSED (GREEN)",
      s.slippedThrough ? "SLIPPED THROUGH" : "CONTROL OK"
    ]);
    console.log(formatTable(bugHeaders, bugRows));
    const slippedCount = seededReport.scenarios.filter((s) => s.slippedThrough).length;
    console.log(
      `Slipped through Change-Based CI: ${slippedCount}/${seededReport.scenarios.length} scenarios`
    );
  }
}

async function main() {
  const { runs, outDir, skipSeededBugs, scenarioIds } = parseCliArgs(
    process.argv.slice(2)
  );
  const repoRoot = DEFAULT_REPO_ROOT;
  const resolvedOutDir = path.resolve(repoRoot, outDir);
  const rawDir = path.join(resolvedOutDir, "raw");
  const relativeOutDirPosix =
    path.relative(repoRoot, resolvedOutDir).split(path.sep).join("/") || "results";

  const selectedScenarios =
    scenarioIds.length > 0
      ? TIMING_SCENARIOS.filter((s) => scenarioIds.includes(s.scenarioId))
      : TIMING_SCENARIOS;

  if (selectedScenarios.length === 0) {
    throw new Error(`No matching scenarios for: ${scenarioIds.join(", ")}`);
  }

  fs.rmSync(rawDir, { recursive: true, force: true });
  fs.mkdirSync(rawDir, { recursive: true });

  console.log("Collecting machine and tool versions...");
  const machine = collectMachineInfo(repoRoot);
  console.log(
    `Machine: ${machine.os}/${machine.arch} (${machine.cpuCores} cores) | Node ${machine.nodeVersion} | pnpm ${machine.pnpmVersion} | turbo ${machine.turboVersion}`
  );
  console.log(
    `Creating isolated workspace for ${selectedScenarios.length} scenarios x ${runs} independent runs...`
  );

  const workspace = await createIsolatedWorkspace(repoRoot);
  const scenarioReports = [];
  const csvRows = [
    "scenarioId,config,run,durationSeconds,exitCode,tasksCached,tasksTotal,logFile"
  ];

  try {
    for (const scenario of selectedScenarios) {
      console.log(`\n--- Scenario: ${scenario.scenarioId} ---`);
      const baselineRuns = [];
      const changeRuns = [];

      for (let runIndex = 1; runIndex <= runs; runIndex += 1) {
        // 1. Baseline (cold, uncached, full 21 tasks)
        await workspace.resetToBase();
        const baselineHead = applyMarkerAndCommit(
          workspace.worktreeDir,
          scenario.targetFile,
          `baseline-run-${runIndex}`,
          `test(measure): ${scenario.scenarioId} baseline run ${runIndex}`
        );
        const cleanRes = runPnpm(workspace.worktreeDir, ["run", "clean"]);
        if (cleanRes.exitCode !== 0) {
          throw new Error(
            `Clean failed before baseline run ${runIndex}:\n${cleanRes.stdout}\n${cleanRes.stderr}`
          );
        }

        const baselineArgs = ["exec", "turbo", "run", "build", "lint", "test", "--cache=local:"];
        const baselineRes = runPnpm(workspace.worktreeDir, baselineArgs);
        if (baselineRes.exitCode !== 0) {
          throw new Error(
            `Baseline run ${runIndex} failed for ${scenario.scenarioId}:\n${baselineRes.stdout}\n${baselineRes.stderr}`
          );
        }
        const baselineParsed = parseTurboSummary(baselineRes.stdout, baselineRes.stderr);
        const baselineLogFile = writeRawLog({
          rawDir,
          relativeOutDirPosix,
          scenarioId: scenario.scenarioId,
          config: "baseline",
          runIndex,
          command: `pnpm ${baselineArgs.join(" ")}`,
          gitBase: workspace.baseCommit,
          gitHead: baselineHead,
          cacheState: "cold-clean",
          execResult: baselineRes,
          parsed: baselineParsed
        });
        baselineRuns.push({
          run: runIndex,
          durationSeconds: baselineRes.durationSeconds,
          exitCode: baselineRes.exitCode,
          tasksSuccessful: baselineParsed.tasksSuccessful,
          tasksTotal: baselineParsed.tasksTotal,
          tasksCached: baselineParsed.tasksCached,
          logFile: baselineLogFile
        });
        csvRows.push(
          [
            scenario.scenarioId,
            "baseline",
            runIndex,
            baselineRes.durationSeconds,
            baselineRes.exitCode,
            baselineParsed.tasksCached ?? "",
            baselineParsed.tasksTotal ?? "",
            baselineLogFile
          ].join(",")
        );
        console.log(
          `  [${scenario.scenarioId}] run ${runIndex}/${runs} baseline: ${baselineRes.durationSeconds.toFixed(3)}s (cached ${baselineParsed.tasksCached}/${baselineParsed.tasksTotal})`
        );

        // 2. Change-Based + Cache (warm cache on main -> unique PR edit -> --affected)
        await workspace.resetToBase();
        const warmRes = runPnpm(workspace.worktreeDir, [
          "exec",
          "turbo",
          "run",
          "build",
          "lint",
          "test",
          "--cache=local:rw"
        ]);
        if (warmRes.exitCode !== 0) {
          throw new Error(
            `Warm-base cache step failed for ${scenario.scenarioId} run ${runIndex}:\n${warmRes.stdout}\n${warmRes.stderr}`
          );
        }

        const changeHead = applyMarkerAndCommit(
          workspace.worktreeDir,
          scenario.targetFile,
          `change-run-${runIndex}`,
          `test(measure): ${scenario.scenarioId} change run ${runIndex}`
        );
        const changeArgs = [
          "exec",
          "turbo",
          "run",
          "build",
          "lint",
          "test",
          "--affected",
          "--cache=local:rw"
        ];
        const changeRes = runPnpm(workspace.worktreeDir, changeArgs, {
          TURBO_SCM_BASE: "main",
          TURBO_SCM_HEAD: "HEAD"
        });
        if (changeRes.exitCode !== 0) {
          throw new Error(
            `Change run ${runIndex} failed for ${scenario.scenarioId}:\n${changeRes.stdout}\n${changeRes.stderr}`
          );
        }
        const changeParsed = parseTurboSummary(changeRes.stdout, changeRes.stderr);
        const changeLogFile = writeRawLog({
          rawDir,
          relativeOutDirPosix,
          scenarioId: scenario.scenarioId,
          config: "change",
          runIndex,
          command: `pnpm ${changeArgs.join(" ")}`,
          gitBase: workspace.baseCommit,
          gitHead: changeHead,
          cacheState: "warm-base-main",
          execResult: changeRes,
          parsed: changeParsed
        });
        changeRuns.push({
          run: runIndex,
          durationSeconds: changeRes.durationSeconds,
          exitCode: changeRes.exitCode,
          tasksSuccessful: changeParsed.tasksSuccessful,
          tasksTotal: changeParsed.tasksTotal,
          tasksCached: changeParsed.tasksCached,
          logFile: changeLogFile
        });
        csvRows.push(
          [
            scenario.scenarioId,
            "change",
            runIndex,
            changeRes.durationSeconds,
            changeRes.exitCode,
            changeParsed.tasksCached ?? "",
            changeParsed.tasksTotal ?? "",
            changeLogFile
          ].join(",")
        );
        console.log(
          `  [${scenario.scenarioId}] run ${runIndex}/${runs} change:   ${changeRes.durationSeconds.toFixed(3)}s (cached ${changeParsed.tasksCached}/${changeParsed.tasksTotal})`
        );
      }

      const baselineSeconds = baselineRuns.map((r) => r.durationSeconds);
      const changeSeconds = changeRuns.map((r) => r.durationSeconds);
      const baselineStats = computeStats(baselineSeconds);
      const changeStats = computeStats(changeSeconds);
      const savedSeconds = round3(baselineStats.median - changeStats.median);
      const speedupPercent =
        baselineStats.median > 0
          ? round3((savedSeconds / baselineStats.median) * 100)
          : 0;

      scenarioReports.push({
        scenarioId: scenario.scenarioId,
        description: scenario.description,
        targetFile: scenario.targetFile,
        runs,
        baselineSeconds,
        changeSeconds,
        baselineMedianSeconds: baselineStats.median,
        baselineSpreadSeconds: [baselineStats.min, baselineStats.max],
        baselineIqrSeconds: baselineStats.iqr,
        changeMedianSeconds: changeStats.median,
        changeSpreadSeconds: [changeStats.min, changeStats.max],
        changeIqrSeconds: changeStats.iqr,
        savedSeconds,
        speedupPercent,
        baselineRuns,
        changeRuns
      });
    }
  } finally {
    try {
      await workspace.cleanup();
    } catch (cleanupErr) {
      console.warn(
        `[warn] Failed to remove isolated workspace ${workspace.worktreeDir}: ${cleanupErr.message}`
      );
    }
  }

  const ciReport = {
    generatedAt: new Date().toISOString(),
    machine,
    protocol: {
      baselineCommand: "pnpm exec turbo run build lint test --cache=local:",
      baselineCacheState: "cold-clean (pnpm run clean before every run)",
      changeCommand:
        "pnpm exec turbo run build lint test --affected --cache=local:rw",
      changeCacheState:
        "warm-base-main (clean -> warm cache on main -> unique PR edit -> timed affected run)"
    },
    scenarios: scenarioReports
  };

  const ciJsonPath = path.join(resolvedOutDir, "ci-time-runs.json");
  const ciCsvPath = path.join(resolvedOutDir, "ci-time-runs.csv");
  fs.writeFileSync(ciJsonPath, JSON.stringify(ciReport, null, 2) + "\n", "utf8");
  fs.writeFileSync(ciCsvPath, csvRows.join("\n") + "\n", "utf8");

  let seededReport = null;
  const seededJsonPath = path.join(resolvedOutDir, "seeded-bugs-runs.json");
  if (!skipSeededBugs) {
    console.log("\n--- Running Seeded Bugs Evaluation Suite ---");
    seededReport = await runSeededBugs({
      repoRoot,
      outputPath: seededJsonPath,
      onScenarioComplete(result) {
        console.log(
          `  [seeded-bug] ${result.bugId} -> baselineCaught=${result.baselineCaught}, changeCaught=${result.changeCaught}, slippedThrough=${result.slippedThrough}`
        );
      }
    });
  }

  printSummary(ciReport, seededReport);

  console.log("\nSaved measurement artifacts:");
  console.log(`- ${path.relative(repoRoot, ciJsonPath).split(path.sep).join("/")}`);
  console.log(`- ${path.relative(repoRoot, ciCsvPath).split(path.sep).join("/")}`);
  if (seededReport) {
    console.log(
      `- ${path.relative(repoRoot, seededJsonPath).split(path.sep).join("/")}`
    );
  }
  console.log(`- ${relativeOutDirPosix}/raw/ (${scenarioReports.length * runs * 2} log files)`);
}

main().catch((err) => {
  console.error("Measurement runner failed:", err);
  process.exitCode = 1;
});
