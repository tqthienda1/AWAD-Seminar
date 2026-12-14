import path from "node:path";
import { fileURLToPath } from "node:url";
import { SEEDED_BUG_SCENARIOS } from "./scenarios.mjs";
import {
  buildSeededBugsReport,
  createIsolatedWorkspace,
  evaluateScenarioOutcome,
  runSeededBugs
} from "./runner.mjs";

export {
  SEEDED_BUG_SCENARIOS,
  buildSeededBugsReport,
  createIsolatedWorkspace,
  evaluateScenarioOutcome,
  runSeededBugs
};

function parseCliArgs(argv) {
  let outputPath;
  const scenarioIds = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === "--out" || arg === "-o") && argv[i + 1]) {
      outputPath = argv[i + 1];
      i += 1;
    } else if ((arg === "--scenario" || arg === "-s") && argv[i + 1]) {
      scenarioIds.push(argv[i + 1]);
      i += 1;
    }
  }

  return { outputPath, scenarioIds };
}

function printSummaryTable(report) {
  console.log("\n=== Seeded Bugs Evaluation Summary (Baseline vs Change-Based CI) ===");
  for (const s of report.scenarios) {
    const baselineLabel = s.baselineCaught ? "CAUGHT (RED)" : "MISSED (GREEN)";
    const changeLabel = s.changeCaught ? "CAUGHT (RED)" : "MISSED (GREEN)";
    const statusLabel = s.slippedThrough ? "SLIPPED THROUGH" : "CONTROL OK";
    console.log(
      `- [${statusLabel}] ${s.bugId}\n    Baseline: ${baselineLabel} | Change: ${changeLabel}\n    Reason:   ${s.reason}`
    );
  }

  const totalSlipped = report.scenarios.filter((s) => s.slippedThrough).length;
  console.log(
    `\nTotal scenarios: ${report.scenarios.length} | Slipped through Change-Based CI: ${totalSlipped}/${report.scenarios.length}\n`
  );
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const { outputPath, scenarioIds } = parseCliArgs(process.argv.slice(2));
  runSeededBugs({
    outputPath,
    scenarioIds: scenarioIds.length > 0 ? scenarioIds : undefined,
    onScenarioComplete(result) {
      console.log(
        `[done] ${result.bugId} -> baselineCaught=${result.baselineCaught}, changeCaught=${result.changeCaught}, slippedThrough=${result.slippedThrough}`
      );
    }
  })
    .then((report) => {
      printSummaryTable(report);
      if (outputPath) {
        console.log(`Saved JSON report to ${outputPath}`);
      }
    })
    .catch((err) => {
      console.error("Seeded bugs runner failed:", err);
      process.exitCode = 1;
    });
}
