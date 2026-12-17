# Seminar E5: Slide Summary

- **Video** [Seminar E5 recording](https://youtu.be/qvLc-hX7fI4)
- **Repository** [AWAD-Seminar on GitHub](https://github.com/tqthienda1/AWAD-Seminar)
- **Slide deck** [slides.pdf](slides.pdf)

1. **Research question** — Introduce the topic and ask how many seconds the new CI policy saves at the median and how many defects caught by full CI it misses.
2. **Workspace** — The monorepo has seven packages and 21 CI tasks. The dependency graph shows why a UI edit affects both web and admin.
3. **Experiment** — Compare full, uncached CI with affected-only CI using a local cache warmed on `main`. The [raw log for web run 3](results/raw/leaf-web-change-change-run-3.log) shows 10.066 seconds, exit code 0, and four of seven tasks served from cache.
4. **Timing results** — The chart shows the median and min–max range. Median time fell by 79.1% for web, 49.7% for UI, and 11.2% for types. The web baseline ranged from 17.781 to 61.162 seconds.
5. **Correctness results** — The baseline caught all six seeded defects. Affected-only CI missed three and caught all three controls.
6. **Failure mechanisms** — CI reused a passing test after the tax rate changed, omitted the API when the root discount rules changed, and skipped the admin test when the API's CSV contract changed.
7. **Limits and costs** — Discuss the limits of a benchmark on one Windows machine, the wide web baseline range, and the cost of tracking inputs, maintaining the cache, and diagnosing skipped tests.
8. **Recommendation** — Use affected-only CI and caching on pull requests after reviewing inputs and dependencies. Run full CI on pull requests with untracked inputs, on `main`, and before releases.
