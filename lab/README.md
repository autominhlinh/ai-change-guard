# Recovery benchmark 1

Can your recovery tool keep a later human edit? Compare it with 120 deterministic synthetic cases. There are ten scenarios, six layouts and two line endings. The scenarios cover full undo, independent later edits, a single selected reversal, an already restored draft, same-line edits, touching insertions, duplicate lines, creation, deletion and recreation. The inputs are short by design. [Large files and session safety](../BENCHMARK.md) have separate checks.

## Run locally

Use Node.js 22+ from a trusted checkout. No install, token or network required.

```sh
node lab/benchmark.mjs run
node --test lab/benchmark.test.mjs lab/task.test.mjs
```

## Bring your own adapter

Use an empty scratch directory for output and unused file names. The shell redirects below create files and overwrite existing ones. Use a UTF-8 shell. On Windows use PowerShell 7.4 or later.

```sh
node lab/benchmark.mjs inputs > inputs.json
node lab/benchmark.mjs example inputs.json > results.json
node lab/benchmark.mjs score results.json
```

Replace the middle command with your own program. The scorer reads data only. Never give a third-party adapter access to repository credentials or real sessions.

Each input has a stable `id`, the text `before` capture, `after` the task and `current` after any later edits. Null denotes an absent file. If `selectLine` is present and non-null, reverse just the change at that one-based current line. Preserve other edits and line endings.

Return one JSON array of objects. Each has the input ID and an action. Include `text` with the exact resulting string for `restore`, `merge`, `keep` and `recover`. Use `text: null` for `omit`. Return only ID and action for `conflict` or `unsupported`. See [the example adapter](adapter.mjs).

Exit 0 requires every answer to match. Exit 1 includes unsupported, missing, unsafe and incorrect results. Exit 2 indicates malformed input or invocation. Unknown and duplicate IDs invalidate the run. The scorer reports case IDs and verdicts, never your proposed text. The answer generator is public. This is a regression suite, not a blind ranking.

## What surprised us

The first run scored 118/120. Both failures were in the test data. A duplicated last line looked identical in the editor, but only one copy ended with a newline. Moving the ambiguous pair one line earlier made it a genuine duplicate. A separate test now checks both outcomes under LF and CRLF.

The corrected reference adapter scored 120/120. Anyone comparing tools should publish the commit, adapter, supported cases and all failures. Do not infer performance on arbitrary repositories from this result.

## Continuous integration

Run `node lab/benchmark.mjs run` as a normal read-only step after checkout and Node setup. Pin a reviewed revision of the suite and run external adapters separately without secrets. This repository also runs the case checks in `npm test` on Linux, Windows and macOS.
