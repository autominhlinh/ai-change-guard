# Can I keep a later edit when I undo just one agent change?

In a maintainer-run trial, all five files matched the expected result. One stylesheet had previously required manual recovery after a later edit. Version 0.8.0 recovered the requested part and preserved both the other agent edit and the later edit.

| Check | 0.7.0 | 0.8.0 |
| --- | --- | --- |
| Undo both changes | 5 exact | 5 exact |
| Undo one change | 4 exact, 1 whole file only | 5 exact |
| Undo one after a later independent edit | 4 exact, 1 refused | 5 exact |
| Overlapping or adjacent edits | 10 refused | 10 refused |
| Replay an outdated plan | 3 refused, 1 unavailable | 4 refused |
| Already restored | 5 unchanged | 5 unchanged |

## Method

Four maintained projects supplied four stylesheets and one JavaScript file. A script introduced a draft before capture, changed two separate values, sealed the edit and simulated a later writer. Expected text was constructed independently. One case ran entirely in memory. The other four used disposable workspaces with the portable CLI, a trusted foreground process, the timeline and explicit export. We also syntax-checked the exported JavaScript. Original file hashes and modification times stayed unchanged.

These observations cover scripted edits, with several checks per file. They provide no measure of independent adoption or success on arbitrary changes. The fixtures below use synthetic data. Private files, paths and checkpoint material are excluded.

## Reproduce the boundary tests

From a reviewed source checkout with Node.js 22 or newer, run

```sh
node --test recovery/independent-test.mjs
```

The suite exercises 1,599 through 50,000 lines at selected boundaries, CRLF without a final newline, distance limits, duplicate lines, a mixed two-file checkpoint and a stale plan. It also checks that automatic protection can stop before launching the child and that an ordinary failed exit still gets sealed.

Above 1,600 lines the comparison uses a diagonal band. It accepts at most 64 insertions plus deletions per pair of versions. One replacement costs two. Up to 50,000 lines fit in a single alignment table of at most 50,001 × 129 unsigned 16-bit entries (about 12.3 MiB, excluding strings and runtime overhead). Wider edits or ambiguous matches can still require manual review. Exact whole-file recovery remains possible when the sealed text has no later edits.

A separate file can still depend on the conflicted one. Review the combined behavior in a disposable copy before using any proposal.
