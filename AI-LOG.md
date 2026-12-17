# AI use log

## 14 December 2026 · Long

Long used **OpenAI Codex** for drafting and verification and **Antigravity** for review. The Codex session identifies GPT-6 as its base model. Long confirmed Gemini as the review model family. The exact Gemini variant was not recorded.

| Task | Tool / Model | Contribution | Evidence |
| --- | --- | --- | --- |
| KAN-18 · Source verification | OpenAI Codex / GPT-6 | Checked release records against the lockfile, ran Turbo diagnostics and drafted the source notes. | [Merged PR #2](https://github.com/tqthienda1/AWAD-Seminar/pull/2) |
| KAN-18 · Review | Antigravity / Gemini | Flagged missing stability labels for the documented flags and keys. | Long's review feedback and the [revised classification](docs/sources.md#L43) |
| KAN-19 · AI use log | OpenAI Codex / GPT-6 | Drafted the log, checked attribution and repeated the hash comparison below. | [Snapshot reviewed](https://github.com/tqthienda1/AWAD-Seminar/tree/996e014d6ccef8543a2231f3f2795656abf9e84d) and the session observations below |
| KAN-19 · Review | Antigravity / Gemini | Found that the log described a correction while two sentences in the source notes still referred only to patches. | Long's review feedback and the [source correction](https://github.com/tqthienda1/AWAD-Seminar/commit/850a8d3993c4f56084b7b0ba0c05551df3fd3ba5) |

## 13–16 December 2026 · Thịnh

Thịnh reported using **Google Antigravity CLI (`agy`) with the Gemini 4 model family** for all three tasks. The dates and model names here and below come from the contributors. The linked changes show the work they delivered.

| Task | Tool / Model | Contribution | Evidence |
| --- | --- | --- | --- |
| KAN-17 · Seeded bugs | Antigravity CLI / Gemini 4 | Designed six defect scenarios, built the disposable Git runner, wrote Vitest tests and documented the causes of missed defects. | [Merged PR #5](https://github.com/tqthienda1/AWAD-Seminar/pull/5), [scenario notes](docs/seeded-bugs.md) and [outcomes recorded in KAN-20](results/seeded-bugs-runs.json) |
| KAN-21 · Analysis | Antigravity CLI / Gemini 4 | Implemented the analysis script and tests, matched 30 log headers and 30 CSV rows to the per-run JSON, and generated the summary and charts. | [Merged PR #7](https://github.com/tqthienda1/AWAD-Seminar/pull/7), [analysis](docs/analysis-summary.md) and [charts](docs/charts/) |
| KAN-23 · Slides and talk | Antigravity CLI / Gemini 4 | Drafted a seven-minute script for three speakers, outlined the deck and laid out eight English slides with the measured results. | [Merged PR #8](https://github.com/tqthienda1/AWAD-Seminar/pull/8), [script](TALK.md), [outline](docs/slides-outline.md) and [slides](slides.pdf) |

## 16 December 2026 · Thiện

| Task | Tool / Model | Contribution | Evidence |
| --- | --- | --- | --- |
| KAN-16 · Monorepo fixture | Antigravity / Gemini | Scaffolded the seven TypeScript packages and apps, Turborepo commands, CI workflow and experiment specification. | [Merged PR #1](https://github.com/tqthienda1/AWAD-Seminar/pull/1), [fixture](docs/experiment-spec.md) and [workflow](.github/workflows/ci.yml) |
| KAN-20 · Benchmark and README | Antigravity / Gemini | Built the isolated measurement script, collected five timings per edit and policy, ran the seeded cases and documented how to reproduce the study from a fresh clone. | [Merged PR #6](https://github.com/tqthienda1/AWAD-Seminar/pull/6), [runner](scripts/measure.mjs), [results](results/) and [README](README.md) |

## 17 December 2026 · Long

| Task | Tool / Model | Contribution | Evidence |
| --- | --- | --- | --- |
| KAN-19 · Team log | OpenAI Codex / GPT-6 | Consolidated the contributors' accounts, checked the merged implementations and linked each correction to evidence. | [Initial log in PR #3](https://github.com/tqthienda1/AWAD-Seminar/pull/3) and the entries below |
| KAN-22 · Report | OpenAI Codex / GPT-6 | Completed the English report, recalculated medians and ranges, compared the results with the slides and checked the printed page count. | [Initial draft in PR #4](https://github.com/tqthienda1/AWAD-Seminar/pull/4), [report](REPORT.md), [timings](results/ci-time-runs.json) and [seeded cases](results/seeded-bugs-runs.json) |

## 17 December 2026 · Thiện

| Task | Tool / Model | Contribution | Evidence |
| --- | --- | --- | --- |
| KAN-24 · Self-assessment & packaging | Antigravity / Gemini | Cross-checked deliverables and raw-log consistency, drafted `SELF_ASSESSMENT_REPORT.md`, and packaged the submission archive. | [Self-assessment](SELF_ASSESSMENT_REPORT.md) |

## Changed

### KAN-18 · Missing feature status in the AI draft

- **AI mistake** — The first Codex draft said, “It enables no experimental flags.” That described the fixture but omitted the status of the documented options.
- **How caught** — During the Antigravity review, Long identified that readers would have to infer which features were stable.
- **How fixed** — Codex checked the versioned CLI and configuration references. The [merged revision](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L43) explains the stable classification and identifies `futureFlags.affectedUsingTaskInputs` as experimental and off by default.

### KAN-19 · Correcting the Node.js version description

- **AI mistake** — Codex described the local runtime as a [“different patch”](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L3) and used [similarly narrow wording for CI](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L101).
- **How caught** — Running `node --version` returned `v22.22.2`. Compared with the [target of `22.13.1`](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L16-L17), both the minor (13 → 22) and patch (1 → 2) changed. The [workflow](.github/workflows/ci.yml#L24) specifies only `node-version: 22`. The Antigravity review caught both phrases still present after the first log draft.
- **How fixed** — Codex updated the [runtime note](https://github.com/tqthienda1/AWAD-Seminar/blob/850a8d3993c4f56084b7b0ba0c05551df3fd3ba5/docs/sources.md#L3) to give both exact versions and the [CI entry](https://github.com/tqthienda1/AWAD-Seminar/blob/850a8d3993c4f56084b7b0ba0c05551df3fd3ba5/docs/sources.md#L101) to explain the `22.x.x` range. Each benchmark run needs its own recorded runtime.

### KAN-17 · A missing Git base and a Windows timeout

- **AI mistake** — The first runner piped standard input into `cmd.exe` and left the comparison base implicit. Its disposable repository had no `origin`.
- **How caught** — Thịnh saw “Unable to resolve base branch” during the root JSON case. A 120-second timeout and a separate eight-second probe reproduced the problem.
- **How fixed** — The [runner](scenarios/seeded-bugs/runner.mjs#L76-L103) sets `TURBO_SCM_BASE=main`, ignores standard input, captures output and errors, hides the Windows console and limits each subprocess to 120 seconds. Thịnh then completed all six cases. The three declared controls failed under both policies as intended.

### KAN-20 · Cleanup hid the benchmark failure

- **AI mistake** — The first draft awaited cleanup directly in `finally`. A locked directory could replace the original exception with a cleanup error.
- **How caught** — Thiện reported that the first Windows measurement stopped during `mid-ui-change`. Removing the temporary workspace raised `EBUSY`, hiding the earlier error.
- **How fixed** — The [cleanup handler](scripts/measure.mjs#L544-L552) catches the cleanup exception and prints a warning. Thiện reported exit code 0 for the full five-run benchmark and the fresh-clone check.

### KAN-20 · The verification command used the wrong test runner

- **AI mistake** — The initial plan and README used `node --test scenarios/seeded-bugs/seeded-bugs.test.mjs`.
- **How caught** — Thiện saw a Vitest internal-state error. The [test module](scenarios/seeded-bugs/seeded-bugs.test.mjs#L5) imports its test functions from Vitest.
- **How fixed** — Thiện used [the documented command](README.md#L110), `pnpm exec vitest run scenarios/seeded-bugs/seeded-bugs.test.mjs`, and reported five passing tests.

**Independent check on 17 December.** Long repeated the command on a clean Windows clone of [`afcc049`](https://github.com/tqthienda1/AWAD-Seminar/commit/afcc049) with Node.js 22.22.2. Four tests passed. The integration test exceeded its [240-second limit](scenarios/seeded-bugs/seeded-bugs.test.mjs#L162-L209) and Vitest reported a worker timeout. This run could not confirm Thiện's five passes. The six recorded defect outcomes come from the separate measurement run.

### KAN-21 · Quartile expectations and chart precision

- **AI mistake** — For `[11.8, 11.9, 12.0, 12.1, 12.4]`, the generated test expected quartiles of 11.9 and 12.1 and an interquartile range (IQR) of 0.2. The first chart used 14-second ticks and the analysis displayed only two decimal places.
- **How caught** — Thịnh ran `pnpm exec vitest run scripts/analyze.test.mjs`, compared the output with the recorded seconds and inspected the chart. Excluding the middle observation leaves two pairs whose means are 11.85 and 12.25.
- **How fixed** — The [test](scripts/analyze.test.mjs) now expects an IQR of 0.400. The [analysis script](scripts/analyze.mjs) prints seconds to three decimals, checks per-run data against logs and CSV, and uses 10-second ticks in the [timing chart](docs/charts/ci-time-comparison.png).
- **Verification** — All four analysis tests passed. The verifier matched 30 log files and 30 CSV rows against the per-run JSON with zero mismatches.

### KAN-23 · Charts overlapped the slide footers

- **AI mistake** — A flexible chart container with a 4.15-inch maximum height pushed the variance note on slide 4 and the takeaway on slide 5 into the footer.
- **How caught** — Thịnh inspected all eight rendered pages and found the collisions.
- **How fixed** — Thịnh reduced the chart height to 3.5 inches, tightened the spacing around the figures and reserved 0.68 inches at the bottom. A second visual check of [the deck](slides.pdf) confirmed that both lines clear the footers.

## Rejected

### KAN-18 and KAN-19 · Inferring a stale cache hit from an unchanged hash

The [first seeded-bug scenario](https://github.com/tqthienda1/AWAD-Seminar/blob/6d23b557fa74c6892ac14dca50e7a5f116a66da9/docs/experiment-spec.md#L48-L50) predicts stale reuse when `APP_TAX_RATE` changes. The source of that prediction is unknown. The AI contribution here was testing the prediction.

- **Hash check.** Codex ran `pnpm exec turbo run build lint test --dry=json` with the variable unset and again with `APP_TAX_RATE=0.35`. Turbo 2.11.14 reported strict mode and 21 tasks both times. All 21 task IDs and hashes matched.
- **Runtime check.** In the [earlier cache-disabled probe](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L72), the task saw no value in strict mode and saw `0.35` in loose mode.
- **Decision.** We rejected the inference that the dry runs demonstrated a stale hit. Verifying stale reuse requires an uncached result that changes with the input and evidence that the same task reuses an older result under the same environment mode.

### KAN-17 · Assuming strict mode would expose the tax rate

Thịnh's uncached web test still passed with `APP_TAX_RATE=0.2` because strict mode filtered the undeclared variable. The [revised case](scenarios/seeded-bugs/scenarios.mjs#L24-L52) uses loose mode throughout. It warms the cache at 0.1 and compares both policies at 0.2. Full CI caught the changed total ($384.00 against $352.00 expected), while the cached run passed. This supplies the runtime comparison missing from the earlier dry run.

### KAN-17 · Editing the working tree and importing generated files

Thịnh rejected in-place mutations because interruptions could leave tracked files changed. The [runner](scenarios/seeded-bugs/runner.mjs) works in a temporary Git snapshot. Importing the API's `dist/index.js` from admin would also have made the test depend on parallel build order. The [contract case](scenarios/seeded-bugs/scenarios.mjs#L105-L164) creates and commits `apps/api/contract.json` inside the snapshot before changing its CSV header.

### KAN-21 and KAN-23 · Inventing results or discarding slow runs

Thịnh deferred the final summary and deck until KAN-20 supplied measured data. The first four web baselines took 46.895–61.162 seconds and the fifth took 17.781. Thịnh kept all 30 runs and documented the variation in the [analysis](docs/analysis-summary.md) and on slide 4. The measurements do not establish a specific cause for the slowdown.

### KAN-22 · Using two different rounding rules for the same statistic

Long used Codex to compare [the measurement script](scripts/measure.mjs#L55-L83) with [the analysis](scripts/analyze.mjs). For the web change, rounding each quartile before subtraction gives 6.836 seconds in the JSON. Subtracting first gives 6.835 seconds in the analysis. The 30 per-run values agree. We chose median and min–max for all three edits in [the report](REPORT.md) and left the raw data intact.

## Team checklist for KAN-24

“Confirmed” records each contributor's AI disclosure. Video recording and publication are tracked separately in [TALK.md](TALK.md).

| Work | Owner | Tool / Model | Status |
| --- | --- | --- | --- |
| KAN-16 · Monorepo fixture | Thiện | Antigravity / Gemini | Confirmed |
| KAN-17 · Seeded bugs | Thịnh | Antigravity CLI / Gemini 4 | Confirmed |
| KAN-18 · Sources | Long | OpenAI Codex / GPT-6 and Antigravity / Gemini | Confirmed |
| KAN-19 · AI use log | Long | OpenAI Codex / GPT-6 and Antigravity / Gemini | Confirmed |
| KAN-20 · Benchmark and README | Thiện | Antigravity / Gemini | Confirmed |
| KAN-21 · Results analysis | Thịnh | Antigravity CLI / Gemini 4 | Confirmed |
| KAN-22 · Report | Long | OpenAI Codex / GPT-6 | Confirmed |
| KAN-23 · Slides and talk | Thịnh | Antigravity CLI / Gemini 4 | Confirmed |
| KAN-24 · Self-assessment & packaging | Thiện | Antigravity / Gemini | Confirmed |
