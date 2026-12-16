import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SEEDED_BUG_SCENARIOS } from "./scenarios.mjs";

const DEFAULT_REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

/**
 * Evaluates raw exit codes from Baseline CI and Change-Based CI into the
 * canonical SeededBugScenarioResult contract defined in docs/experiment-spec.md §5.
 */
export function evaluateScenarioOutcome({
  bugId,
  description,
  baselineExitCode,
  changeExitCode,
  slippedReason,
  caughtReason
}) {
  const baselineCaught = baselineExitCode !== 0;
  const changeCaught = changeExitCode !== 0;
  const slippedThrough = baselineCaught && !changeCaught;

  let reason = caughtReason;
  if (slippedThrough) {
    reason = slippedReason;
  } else if (!baselineCaught && !changeCaught) {
    reason =
      "Neither Baseline CI nor Change-Based CI failed; seeded mutation did not trigger a test/build failure";
  }

  return {
    bugId,
    description,
    baselineCaught,
    changeCaught,
    slippedThrough,
    reason
  };
}

/**
 * Formats the final JSON report strictly matching results/seeded-bugs-runs.json.
 */
export function buildSeededBugsReport(
  scenarioResults,
  generatedAt = new Date().toISOString()
) {
  return {
    generatedAt,
    scenarios: scenarioResults.map((item) => ({
      bugId: item.bugId,
      description: item.description,
      baselineCaught: Boolean(item.baselineCaught),
      changeCaught: Boolean(item.changeCaught),
      slippedThrough: Boolean(item.slippedThrough),
      reason: String(item.reason)
    }))
  };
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
    TURBO_SCM_BASE: "main",
    ...extraEnv
  };

  const res = isWin
    ? spawnSync("cmd.exe", ["/d", "/s", "/c", "pnpm", ...args], {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
        encoding: "utf8",
        timeout: 120_000,
        windowsHide: true,
        maxBuffer: 32 * 1024 * 1024
      })
    : spawnSync("pnpm", args, {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
        encoding: "utf8",
        timeout: 120_000,
        maxBuffer: 32 * 1024 * 1024
      });

  if (res.error) {
    throw res.error;
  }

  return {
    exitCode: res.status ?? 1,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? ""
  };
}

/**
 * Creates a completely isolated temporary git repository containing all tracked
 * files of the monorepo on branch `main`, installs workspace links offline from
 * the local pnpm store, and provides clean per-scenario reset & teardown.
 */
export async function createIsolatedWorkspace(repoRoot = DEFAULT_REPO_ROOT) {
  const worktreeDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "awad-seeded-bugs-")
  );

  try {
    const rawFiles = execFileSync("git", ["ls-files", "-z"], {
      cwd: repoRoot,
      encoding: "utf8"
    });
    const trackedFiles = rawFiles.split("\0").filter(Boolean);

    for (const relPath of trackedFiles) {
      const srcPath = path.join(repoRoot, relPath);
      if (!fs.existsSync(srcPath) || fs.statSync(srcPath).isDirectory()) {
        continue;
      }
      const destPath = path.join(worktreeDir, relPath);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(srcPath, destPath);
    }

    runGit(worktreeDir, ["init"]);
    runGit(worktreeDir, ["checkout", "-B", "main"]);
    runGit(worktreeDir, ["config", "user.name", "AWAD Seeded Bugs Runner"]);
    runGit(worktreeDir, [
      "config",
      "user.email",
      "seeded-bugs@awad-seminar.local"
    ]);
    runGit(worktreeDir, ["config", "commit.gpgsign", "false"]);
    runGit(worktreeDir, ["add", "-A"]);
    runGit(worktreeDir, ["commit", "-m", "chore: baseline monorepo snapshot"]);
    const baseCommit = runGit(worktreeDir, ["rev-parse", "HEAD"]);

    let installRes = runPnpm(worktreeDir, [
      "install",
      "--frozen-lockfile",
      "--prefer-offline"
    ]);
    if (installRes.exitCode !== 0) {
      installRes = runPnpm(worktreeDir, ["install", "--frozen-lockfile"]);
    }
    if (installRes.exitCode !== 0) {
      throw new Error(
        `Failed to install workspace dependencies in isolated workspace:\n${installRes.stdout}\n${installRes.stderr}`
      );
    }

    const resetToBase = async () => {
      runPnpm(worktreeDir, ["run", "clean"]);
      runGit(worktreeDir, ["checkout", "-f", "main"]);
      runGit(worktreeDir, ["reset", "--hard", baseCommit]);
      runGit(worktreeDir, ["clean", "-fd"]);
      try {
        runGit(worktreeDir, ["branch", "-D", "pr-change"]);
      } catch {
        // branch pr-change may not exist yet
      }
    };

    const cleanup = async () => {
      fs.rmSync(worktreeDir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200
      });
    };

    return {
      worktreeDir,
      baseCommit,
      resetToBase,
      cleanup
    };
  } catch (err) {
    fs.rmSync(worktreeDir, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200
    });
    throw err;
  }
}

function createScenarioContext(workspace) {
  const { worktreeDir } = workspace;

  return {
    worktreeDir,
    readFile(relPath) {
      return fs.readFileSync(path.join(worktreeDir, relPath), "utf8");
    },
    writeFile(relPath, content) {
      const fullPath = path.join(worktreeDir, relPath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content, "utf8");
    },
    replaceInFile(relPath, search, replacement) {
      const current = this.readFile(relPath);
      if (!current.includes(search)) {
        throw new Error(
          `Target snippet not found in ${relPath}: ${JSON.stringify(search)}`
        );
      }
      this.writeFile(relPath, current.replace(search, replacement));
    },
    commitOnMain(message) {
      runGit(worktreeDir, ["checkout", "main"]);
      runGit(worktreeDir, ["add", "-A"]);
      runGit(worktreeDir, ["commit", "-m", message]);
    },
    async checkoutChangeBranch(branchName = "pr-change") {
      runGit(worktreeDir, ["checkout", "-B", branchName]);
    },
    runPnpmScript(scriptName, extraEnv = {}) {
      return runPnpm(worktreeDir, ["run", scriptName], extraEnv);
    }
  };
}

/**
 * Executes all (or filtered) seeded bug scenarios in an isolated workspace,
 * optionally writes results/seeded-bugs-runs.json, and guarantees cleanup.
 */
export async function runSeededBugs({
  repoRoot = DEFAULT_REPO_ROOT,
  outputPath,
  scenarioIds,
  scenarios = SEEDED_BUG_SCENARIOS,
  createWorkspace = createIsolatedWorkspace,
  onScenarioComplete
} = {}) {
  const selected =
    Array.isArray(scenarioIds) && scenarioIds.length > 0
      ? scenarios.filter((s) => scenarioIds.includes(s.bugId))
      : scenarios;

  if (selected.length === 0) {
    throw new Error("No matching seeded bug scenarios selected");
  }

  const workspace = await createWorkspace(repoRoot);
  const results = [];

  try {
    const ctx = createScenarioContext(workspace);
    for (const scenario of selected) {
      await workspace.resetToBase();
      const rawOutcome = await scenario.run(ctx);
      const evaluated = evaluateScenarioOutcome({
        bugId: scenario.bugId,
        description: scenario.description,
        ...rawOutcome
      });
      results.push(evaluated);
      if (typeof onScenarioComplete === "function") {
        onScenarioComplete(evaluated, scenario);
      }
    }
  } finally {
    await workspace.cleanup();
  }

  const report = buildSeededBugsReport(results);

  if (outputPath) {
    const resolvedOut = path.resolve(repoRoot, outputPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(
      resolvedOut,
      JSON.stringify(report, null, 2) + "\n",
      "utf8"
    );
  }

  return report;
}
