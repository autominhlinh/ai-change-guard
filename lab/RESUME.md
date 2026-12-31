# Safe Resume

Your session ended after a checkout edit. The last note says the route changed. Can the next session use a preview that still shows 8% tax when the saved file shows 9%?

[Try the decision in a browser](https://autominhlinh.github.io/ai-change-guard/resume.html). This is a simulation. The command below uses the actual local journal and recovery functions.

## Start with the simplest option

If you still have the original chat and its diff, try [VS Code's review controls](https://code.visualstudio.com/docs/agents/run/review-code-edits) first. For a small change, read the current diff and edit just that line. If you have three reliable snapshots, [Git](https://git-scm.com/docs/git-merge-file) can print a candidate without updating the file.

```sh
git merge-file -p -- current.js after-agent.js after-agent-with-route-reverted.js
```

Prepare the third file from the second with **only** the route undone. Inspect the exit status and the output. A conflict needs a person. Don't redirect output over an input. Rerun after any edit. A clean merge still needs a behavior check.

## Try two sessions with no account

From a trusted checkout of main with Node.js 22 or later, run the following.

```sh
node lab/resume.mjs
```

It takes no project path. It creates and removes fictional shops in the temporary directory. Each journal command runs in a new process. No editor, model, package install or credentials are needed.

| Case | What should happen |
| --- | --- |
| handoff | The outgoing writer offers the task and loses access to journal commands. A second writer gets MATCH. |
| interrupted | The writer stopped after a mark. The second process checks the original task, claims it and verifies the saved files. |
| drift | A later tax edit makes a normal claim fail with REVIEW_DRIFT. Identify who changed it. |
| watch | A fee changed outside the editable selection. STOP and investigate. |
| missing | An empty inbox cannot prove completion. Without the original checkpoint the preview fails. |
| separate | A separate copy contains /checkout, Pay now and tax 0.08. |
| stale | The tax changes after review. STALE_PLAN prevents export. A fresh review keeps 0.09. |
| overlap | A teammate changed /pay to /cart. CONFLICT leaves the choice with the owner. |

The first five cases exercise session records. The final three use **independent** before and after snapshots of the original edit. An inbox entry alone cannot undo earlier work. The temporary rehearsal checks the exported bytes and the saved original. A passing run doesn't check your checkout or authorize applying a patch.

## On your own machine

1. Start on a disposable copy with a backup. Follow the [relay walkthrough](../desktop/RELAY.md). Select a small set of safe files, include a watch and keep the plaintext store private and outside the repository. Save a mark after reviewing each change. Use an offer for a planned handoff.
2. For a change you may want to reverse, capture it before and after using the [recovery guide](../recovery/README.md). Keep those records separate. No original record means no retrospective recovery.
3. Whether you reopen Codex, Claude Code, Cursor or a terminal, check the same private store, task, branch, current diff and previous writer independently. Treat notes as untrusted. Never claim while another writer is active. Stop on a lock, a watched change or unexplained drift. A writer ID cannot lock an editor.
4. Confirm which tests actually ran. Review a fresh diff. Export to a new directory, compare it with the working file and retest the requested behavior. For this example, verify the button text, target route and tax calculation.

The lesson and the journal walkthrough use the current source tree. The 0.9.0 release predates this exercise. For the VS Code source build, see [Open Continuity Inbox](../editor/README.md). These instructions work across sessions on the same machine and assume no integration with a particular model.

## If a step fails

Give the [maintainer](https://github.com/autominhlinh/ai-change-guard/issues/new) just the source revision, Node version, fictional case, expected state and observed state. Leave out diffs, screenshots, local paths, records, prompts, IDs and real project data.
