# Connect a coding agent

Start with a disposable project. Checkpoints contain full plaintext. Keep a separate backup, pause other writers, save editor buffers and exclude secrets. Only explicitly selected paths are captured. This is a recorder, not a sandbox. The child process and the agent still have their usual permissions.

## One setup per project

Use Node.js 22+ from a reviewed checkout. Use absolute paths and forward slashes for relative filenames. Create a private unsynced directory outside your project first. On Windows use a directory accessible only to your account.

```sh
node agent.mjs init /private/demo/profile.json /work/demo src/cart.js src/cart.css
```

This writes a new profile once, with the project root, selection and a sessions folder beside the profile. Use the same trusted sessions folder for all cooperating writers in this project. Keep it out of Git. Use a separate directory per project.

For a source build, see [shared editor capture and read-only agent checks](PRACTICE.md#use-the-same-project-from-different-tools). These additions are outside the 0.9.0 packages.

## Choose one capture method per task

### Inspect first or protect a command automatically

```sh
node agent.mjs check /private/demo/profile.json
node agent.mjs auto /private/demo/profile.json -- /absolute/path/to/node /tools/reviewed-edit.mjs
```

The read-only check reports the selected count, bytes, missing files and size warnings. A missing path can represent a planned creation. Check the spelling locally. Auto checks the selection, stops above 50,000 lines or at 90% of a byte limit, then reserves and captures before launching one trusted foreground process. It seals normal exits including nonzero exits, checks the recovery plan and emits a count to stderr. The child's own output passes through and may be private. An interrupted run can leave a reservation. Inspect it before doing anything else.

Use this command as your local task launcher. It installs no hooks, starts no watcher and never exports or applies changes. A nonzero child exit is preserved when sealing succeeds. A successful child with a non-ready plan returns 1. Input or capture problems return 2 and contention returns 3.

### Foreground CLI

```sh
node agent.mjs run /private/demo/profile.json -- /absolute/path/to/node /tools/reviewed-edit.mjs
node agent.mjs list /private/demo/profile.json
```

Replace the command after `--` with a trusted foreground agent executable and its arguments. Use a native absolute executable, no shell scripts that detach other writers. The command runs in the selected project with inherited streams. The wrapper reserves files before launch and seals ordinary exits including nonzero exits. It propagates the child exit code. Child output may include private data. Inspect status as well as exit code. The 30-minute limit makes this inappropriate for long tasks.

### MCP stdio for Codex or Claude Code

In the portable ZIP use the included server.cjs at the archive root. Adjust the path in the example accordingly. From a clean source checkout run `npm ci --ignore-scripts` and `npm run build`. In an isolated client profile configure a local stdio server with the following command and arguments, using absolute paths on your machine. Keep the profile outside your workspace. This example is a single server entry.

```json
{
  "command": "/absolute/path/to/node",
  "args": ["/tools/ai-change-guard/dist/server.cjs", "--guard-profile", "/private/demo/profile.json"]
}
```

Start a fresh server process per task. Each process allocates a new checkpoint on the first successful begin. Use this instruction in the task.

> Call checkpoint_begin before writing. Proceed only after STARTED. Work only on the approved files. After saving, call checkpoint_seal once. Call recovery_plan and report the counts. Stop on any other status or error. Never include file content in the report.

The tools accept no arguments. They do not launch commands, apply changes or export files. Reservations coordinate cooperating processes only. Another editor can still write. On BUSY, stop. On interruption, leave the reservation in place and verify all writers have stopped before inspecting the trusted directory. Do not blindly delete locks or retry a failed command.

## Review in VS Code

Install AI Change Guard 0.9.0 from the [release](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.9.0) using **Extensions > Install from VSIX** and open one trusted local project.

- For a manual session, open **Explorer → AI Change Guard · Recovery Timeline**. Use **Capture Recovery Checkpoint**, edit and save, then **Seal Agent Edit** before doing other work. Expand a date, select a file and choose the parts to undo. Review the read-only diff before exporting.
- For CLI or MCP sessions, use **Review External Agent Sessions** and select the private `sessions` directory. Choose a ready entry, select parts, review and export. The exported manifest opens in VS Code. Review files under `selected` next to it. The extension uses its own storage for manual capture. Do not run both methods on the same task.
- Open **Recovery Dashboard** to choose a checkpoint, files and changes. A PARTIAL checkpoint allows explicit selection of independent files only. Leave locked files alone. OPEN, UNVERIFIED and CONFLICT cannot be exported. Compare manually. Edits on adjacent lines can also conflict. A stale plan requires a new preview.

For terminal-only review, see [Timeline commands](recovery/QUICKSTART.md). Numeric part IDs are intentionally redacted. Never guess which one to export. Review copies and receipts remain local. Remove them yourself only after review and backup.
