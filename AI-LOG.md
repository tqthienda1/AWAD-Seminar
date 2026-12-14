# AI use log

## 2026-12-14 · Confirmed use

Long used **OpenAI Codex** for drafting and verification and **Antigravity** for review. The Codex session identifies GPT-6 as its base model. Long confirmed Gemini as the review model family. The exact Gemini variant was not recorded.

| Task | Tool / Model | Contribution | Evidence |
| --- | --- | --- | --- |
| KAN-18 · Source verification | OpenAI Codex / GPT-6 | Checked release records against the lockfile, ran Turbo diagnostics and drafted the source notes. | [Merged PR #2](https://github.com/tqthienda1/AWAD-Seminar/pull/2) |
| KAN-18 · Review | Antigravity / Gemini | Flagged missing stability labels for the documented flags and keys. | Long's review feedback and the [revised classification](docs/sources.md#L43) |
| KAN-19 · AI use log | OpenAI Codex / GPT-6 | Drafted the log, checked attribution and repeated the hash comparison below. | [Snapshot reviewed](https://github.com/tqthienda1/AWAD-Seminar/tree/996e014d6ccef8543a2231f3f2795656abf9e84d) and the session observations below |
| KAN-19 · Review | Antigravity / Gemini | Found that the log described a correction while two sentences in the source notes still referred only to patches. | Long's review feedback and the [source correction](https://github.com/tqthienda1/AWAD-Seminar/commit/850a8d3993c4f56084b7b0ba0c05551df3fd3ba5) |

## Changed

### KAN-18 · Missing feature status in the AI draft

- **AI mistake** — The first Codex draft said, “It enables no experimental flags.” That described the fixture but omitted the status of the documented options.
- **How caught** — During the Antigravity review, Long identified that readers would have to infer which features were stable.
- **How fixed** — Codex checked the versioned CLI and configuration references. The [merged revision](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L43) explains the stable classification and identifies `futureFlags.affectedUsingTaskInputs` as experimental and off by default.

### KAN-19 · Correcting the Node.js version description

- **AI mistake** — Codex described the local runtime as a [“different patch”](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L3) and used [similarly narrow wording for CI](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L101).
- **How caught** — Running `node --version` returned `v22.22.2`. Compared with the [target of `22.13.1`](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L16-L17), both the minor (13 → 22) and patch (1 → 2) changed. The [workflow](.github/workflows/ci.yml#L24) specifies only `node-version: 22`. The Antigravity review caught both phrases still present after the first log draft.
- **How fixed** — Codex updated the [runtime note](https://github.com/tqthienda1/AWAD-Seminar/blob/850a8d3993c4f56084b7b0ba0c05551df3fd3ba5/docs/sources.md#L3) to give both exact versions and the [CI entry](https://github.com/tqthienda1/AWAD-Seminar/blob/850a8d3993c4f56084b7b0ba0c05551df3fd3ba5/docs/sources.md#L101) to explain the `22.x.x` range. Each benchmark run needs its own recorded runtime.

## Rejected

### KAN-18 and KAN-19 · Inferring a stale cache hit from an unchanged hash

The [first seeded-bug scenario](https://github.com/tqthienda1/AWAD-Seminar/blob/6d23b557fa74c6892ac14dca50e7a5f116a66da9/docs/experiment-spec.md#L48-L50) predicts stale reuse when `APP_TAX_RATE` changes. The source of that prediction is unknown. The AI contribution here was testing the prediction.

- **Hash check.** Codex ran `pnpm exec turbo run build lint test --dry=json` with the variable unset and again with `APP_TAX_RATE=0.35`. Turbo 2.11.14 reported strict mode and 21 tasks both times. All 21 task IDs and hashes matched.
- **Runtime check.** In the [earlier cache-disabled probe](https://github.com/tqthienda1/AWAD-Seminar/blob/12002c4b3562f5b14de9aeb87bbaad641b2599a8/docs/sources.md#L72), the task saw no value in strict mode and saw `0.35` in loose mode.
- **Decision.** We rejected the inference that the dry runs demonstrated a stale hit. Verifying stale reuse requires an uncached result that changes with the input and evidence that the same task reuses an older result under the same environment mode.

## Team checklist for KAN-24

| Work | Owner | Tool / Model | Status |
| --- | --- | --- | --- |
| KAN-16 · Monorepo fixture | Thiện | — | Pending team input |
| KAN-17 · Seeded bugs | Thịnh | — | Pending team input |
| KAN-20 · Benchmark and README | Thiện | — | Pending team input |
| KAN-21 · Results analysis | Thịnh | — | Pending team input |
| KAN-22 · Report | Long | — | Pending team input |
| KAN-23 · Slides and talk | Thịnh | — | Pending team input |

Before submission, each owner should confirm whether they used AI. For each confirmed use, record the tool, known model, contribution and supporting evidence. If the owner confirms no AI use, mark the row “No AI used.” A dash means the entry is pending.
