# Seminar E5 · Slide outline (KAN-23)

[TALK.md](../TALK.md) summarizes the [eight English slides](../slides.pdf). The measurement design, results and recommendation follow the [final report on main](https://github.com/tqthienda1/AWAD-Seminar/blob/a6ad663/REPORT.md).

| Slide | Visual and main point |
| --- | --- |
| 1 · Research question | Compare the median wall-clock time and the seeded defects missed when changing the CI policy. |
| 2 · Workspace | Show direct dependencies from the workspace manifests. Seven packages each run build, lint and test. Upstream builds can enter the affected task plan. |
| 3 · Experiment | Compare full cold CI with a warm local cache and a unique affected edit. Show the raw web Change log for run 3. |
| 4 · Timing | Use a shared seconds axis. Dots show medians and whiskers show min–max. Point to the 37.992 s saving and the unusually wide first scenario. |
| 5 · Defect detection | Show all six cases. Baseline caught six, Change caught three, and both caught all three declared-graph controls. |
| 6 · Failure mechanisms | Explain the stale cache pass and the two skipped tests. Pair each with a mitigation and verify selection and rerun behavior. |
| 7 · Limits and costs | Explain the fixed ordering, one Windows host, short sample, combined intervention, and conditions that favor full CI. |
| 8 · Recommendation | Audit dependencies before affected PR checks. Keep full CI on main and before releases, and run it on PRs with untracked inputs. |

## Numbers used in the slides

| Edit | Baseline median (min–max), s | Change median (min–max), s | Median saved, s | Reduction | Affected packages | Cache hits / scheduled tasks in Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Web | 48.058 (17.781–61.162) | 10.066 (3.436–11.585) | 37.992 | 79.1% | 1/7 | 4/7 |
| UI | 14.005 (13.375–14.191) | 7.042 (6.806–14.040) | 6.963 | 49.7% | 3/7 | 3/12 |
| Types | 13.888 (13.296–17.570) | 12.333 (11.893–12.713) | 1.555 | 11.2% | 6/7 | 1/19 |

Each timing cell contains five runs. Baseline had 0 cache hits in 21 scheduled tasks on every run. [Timing JSON](../results/ci-time-runs.json) · [CSV](../results/ci-time-runs.csv) · [Raw logs](../results/raw/) · [KAN-21 analysis and charts](https://github.com/tqthienda1/AWAD-Seminar/tree/419a853/docs)

| Seeded defect | Baseline | Change | Mechanism |
| --- | --- | --- | --- |
| Undeclared tax rate | Caught | Missed | Cached web test pass under loose mode |
| Root discount rules | Caught | Missed | No affected packages selected |
| API CSV contract | Caught | Missed | API selected, admin test skipped |
| Web checkout heading | Caught | Caught | Web control |
| UI HTML escaping | Caught | Caught | UI control |
| VIP tier validation | Caught | Caught | Types control |

[Seeded-bug JSON](../results/seeded-bugs-runs.json) · [Scenario implementations](../scenarios/seeded-bugs/scenarios.mjs) · [Source notes](sources.md)
