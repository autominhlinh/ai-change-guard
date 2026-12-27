# AI Change Guard for VS Code

Recover selected AI edits while preserving your draft and later independent work. Review the diff and export a separate copy. Your working files stay untouched during review.

## Continue a task from the source build

Use the repository checkout for these commands. From its root, run `npm ci --ignore-scripts` and `npm run build` with Node.js 22+. Launch a separate VS Code development window with `code --extensionDevelopmentPath="$PWD/editor"` from Bash or PowerShell. Open one trusted local project copy. Create its private kit and start a task in [Desktop](../desktop/README.md) first.

- **AI Change Guard: Open Continuity Inbox** lists pending tasks from a private folder you choose. Match the alias and file list. Read notes as untrusted input. Check the full diff and confirm the previous writer has stopped before claiming.
- **AI Change Guard: Save Task Checkpoint** keeps the current writer. Save all files first. Add three short, plain-text notes without secrets.
- **AI Change Guard: Offer Task to Another Agent** is also available from the timeline toolbar and the active task in the status bar. Stop editing after an offer. The next writer opens the same inbox and claims the offer.

The status bar shows the last review. Reopen the inbox to refresh it. Writer state lasts only for this window. A new claim replaces the old writer. Return to Desktop for sealing and verification. Changed watched files, stale reviews and unsaved buffers require attention. No background monitoring or automatic recovery runs.

## New in 0.9.0

Open a disposable trusted folder, save any dirty buffers and run **AI Change Guard: Practice Recovery on a Sample Checkout**. Select **Undo the route** and leave the button label alone. Check that the proposed copy keeps “Pay now” and the 8% tax rate. The exercise uses fictional files in temporary storage and removes its practice export.

[Try the same checkout in your browser](https://autominhlinh.github.io/ai-change-guard/) · [Protect a foreground task](https://github.com/autominhlinh/ai-change-guard/blob/v0.9.0/LAB.md)

## Review a real checkpoint

Run **AI Change Guard: Open Recovery Dashboard**. Pick a checkpoint, then use Space to choose files and Enter to continue. Select the changes to compare. Review each diff before choosing **Export selected**. If a file conflicts, leave it out and review only the other files. A change to any file invalidates the preview.

Capture now reports size warnings before saving. Sparse changes on files up to 50,000 lines can be reviewed within a budget of 64 inserted or deleted lines per large comparison. The 512 KiB file and 4 MiB selection limits still apply.

## Explorer timeline

Open **Explorer > AI Change Guard · Recovery Timeline** in one trusted local folder. Save all buffers first.

1. Capture selected files before the agent writes. Checkpoints contain plaintext. Exclude secrets and keep a backup.
2. Seal the edit immediately after the agent saves. Expand a checkpoint and click a file.
3. Select the parts to undo, review the read-only diff and export to a new folder. Overlapping changes block export.

Use **Review External Agent Sessions** to open a trusted sessions folder created by the CLI or MCP. [Read the agent guide](https://github.com/autominhlinh/ai-change-guard/blob/v0.9.0/AGENTS-GUIDE.md).

## Browse earlier edits

Run **AI Change Guard: Browse Recovery Timeline** in a trusted local folder. Choose a READY or PARTIAL entry by capture time, select individual changes, then review read-only diffs. Export writes a separate copy. OPEN, UNVERIFIED and CONFLICT entries need manual review. The timeline examines up to 100 checkpoints in extension storage. Earlier checkpoints without receipts remain available through their original session.

A capture reserves the selected files for cooperating sessions in the same extension storage. Seal before detaching. If another session holds a file, pause editing and talk to its owner. CLI and MCP sessions using another storage location do not share these reservations. Interrupted sessions may require manual inspection. Keep backups.

## Preview a recovery

Use **AI Change Guard: Show Checkpoint History** to check storage use and review older checkpoints. The age threshold is a reminder only. Nothing is automatically deleted.

[Try the interactive sample](https://autominhlinh.github.io/ai-change-guard/) before working on a project.

1. Save your work in one trusted local folder. Run **AI Change Guard: Capture Recovery Checkpoint** and choose saved text files before the agent edits. Keep a separate backup. This command saves full plaintext in local extension storage. Exclude credentials and sensitive files.
2. Pause other writers. When the agent finishes, save files and run **AI Change Guard: Seal Agent Edit**. Every selected change during this interval is treated as the agent’s work.
3. After later edits, save again. Run **AI Change Guard: Preview Recovery**. Select one or more changes within each file with Space and press Enter. Each read-only diff compares the current file on the left with the proposed text on the right. An empty side may represent a missing file. Check the action label.
4. Review the tabs. Choose **Export selected** to write a new, partial copy outside the project. Its manifest opens in the editor. Selecting a conflict stops the export and stale plans require another preview. No edits are applied to the source.
5. **AI Change Guard: Detach Recovery Checkpoint** expires previews and disconnects the session. Private files remain in extension storage. Do not share the vault or sync the preview over your project.

This file-level workflow supports up to 64 UTF-8 source and document files. Use the [command wrapper](https://github.com/autominhlinh/ai-change-guard/blob/v0.9.0/recovery/QUICKSTART.md) for automatic capture around a foreground command. No global hook is installed.

## Check file scope

Start a review before an agent edits your files. Use one trusted local folder, a private policy and a small working copy.

1. Save open files and keep a separate recovery copy. Run **AI Change Guard: Start a Local Review** from the Command Palette. Select a JSON policy. For example, to restrict work to one component, save the following outside the workspace.

```json
{"allow":["src/Card.tsx"],"checks":[],"maxChanges":1}
```

2. Choose Git worktree for a trusted committed repository. Folder snapshot records current bytes without detecting earlier edits. For required checks, use the matching 0.9.0 CLI with the private session shown in Output. The extension never runs your tests.
3. Save your work. Click the shield in the status bar or run **AI Change Guard: Check Saved Changes**. Inspect the Problems panel for file-level findings and Output for removed files, missing evidence and the verdict. Line one marks the file, not a precise source location.
4. Run **AI Change Guard: End Local Review** to detach. Existing session files stay in extension storage. Keep the output and session private.

Only saved files count. External edits may leave the status bar stale. Recheck manually before handoff. No telemetry or cloud account. The extension hashes files locally and Git mode can invoke trusted Git filters. No writes to project code. No automatic undo or deployment.

[Project documentation](https://github.com/autominhlinh/ai-change-guard/tree/v0.9.0)
