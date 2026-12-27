# One checkout, seven ways to get a recovery wrong

The most useful result was a refusal. A second edit arrived after we had sealed a change to a watched file. Restoring the original would have erased that later work. The tool left the file alone and refused to export a replacement.

That example was deliberate. Here is what happened during maintenance and what we could reproduce in a temporary shop.

## Five maintenance tasks

We used an early version of the workflow in one AI-assisted development session on Windows. We added regression tests, built the rehearsal, improved the explanations for holds, wrote the operator guide and linked it from the README files. We selected two to four files per task before editing and watched at least one file outside each edit scope.

All five tasks resumed from the saved pause in another process. All five closed after review. There were no recorded scope alerts and no recovery attempts. We cannot estimate how often real warnings are wrong or how often real recoveries succeed from this sample. A process restart within one session tells us little about returning days later.

Forty recorded operations took **1,913 ms** inside Guard. The median operation took 26 ms. The median sum per closed task was 389 ms. The timer excludes process startup, the final journal write, coding, reading diffs and project tests. These are measurements of small selections on one machine. We did not measure time saved.

This covers the five selected jobs. Initial implementation, package configuration and report writing were outside the sample. We improved the wording of holds during the session. This is an early field note, not an independent evaluation.

## Seven paired rehearsals

We changed only a button in each control. In a second copy of the scenario we also changed watched files after pausing. The trial compares the result with the known edit. It checks the output against the initial contents and reads the working files again.

| Scenario | Watched change | Outcome |
| --- | --- | --- |
| Replacement | Edited a rule | Original contents in a separate copy |
| Removal | Deleted a file | Original file recovered |
| Addition | Created a file | Manifest records the original absence |
| Two files | Changed both watched rules | Both originals recovered |
| Unicode | Replaced text containing an accent | Original bytes recovered |
| Windows line endings | Replaced two CRLF lines | Line endings preserved |
| Another writer | Edited the watched file again after sealing | Copy blocked, task left open |

All seven injected changes triggered a scope alert. None of the seven controls did. Six of seven attempted exports matched the intended state. The seventh was correctly blocked. No working file was restored in place.

One control still got a hold. It watched a file that was absent from the start. The checker needed a file to inspect. It now reports `missing-file` separately from `watched-change`. A hold alone does not tell you who changed what.

## Repeat the experiment

From the repository root with Node.js 22 or later, run the following commands.

```sh
node --test desktop/daily-test.mjs
node desktop/daily-trial.mjs
```

The trial runs entirely on generated files. Its work group should be empty. It cannot recreate the maintenance session. For your own work, [start with a private checkpoint](DAILY.md) and keep the original selection small enough to review. If the agent changes a file outside that selection, this workflow cannot detect it. Check the whole diff separately.
