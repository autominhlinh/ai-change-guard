# How the local review works

## Review your own edit

Use a disposable local copy first. Keep independent backups. In **New checkpoint**, pick a goal and a folder. Add files the agent may edit, then add related files to watch. Adding the same file again changes its role. Empty the selection with **Reset selection**. The tool cannot see changes to unselected files. It cannot determine who edited a file.

Save the checkpoint **before** editing. Keep only one writer active. The reservation coordinates sessions using the same local checkpoint directory. Other programs can still edit. Select **Refresh**, inspect the changes and seal only after all editing stops. An open checkpoint can be resumed from Overview after restarting. The first part of its ID and UTC time identify it.

- View edit compares the original and the agent's final revision. Open sessions compare the original with the current file.
- Preview compares the file now with the recovery proposal. A later independent change survives when the line comparison is unambiguous. Overlap stops recovery. Keep the two copies for manual review.
- To keep an edit, leave the working copy alone. Export writes only checked files in a fresh folder under local storage. An omitted file is recorded in manifest.json. Always check the manifest and test the result in a separate copy. Discarding the export leaves the current work intact. Guard never applies a rollback to your working tree.
- Ready means a recovery plan exists. It says nothing about release readiness. Text hints come from changed lines and keywords and can be wrong. They cannot verify behavior.
- Test claims are marked unverified by default. Agent handoff can record one operator report per selected revision after sealing. It is a manual statement. Rerun tests when dependencies or files outside the selection change.

## Privacy and limits

Checkpoints are unencrypted and contain selected text and paths. Use a private, unsynced local folder on a trusted computer. Never select secrets or customer data. Some filenames and credential patterns are blocked, but detection is incomplete. Do not share storage or load untrusted checkpoints. Avoid network drives, links and concurrent or hostile writers. The checks are designed for cooperative editing. A filesystem race can still invalidate a result. A handoff digest detects staleness, not forgery.

Up to 64 supported UTF-8 files, 512 KiB each and 4 MiB per selection. Large or ambiguous edits may require manual recovery. Use **Open local storage** to locate saved data. After 80 checkpoints the preview refuses new sessions. Exports consume extra disk space. Open Storage and archive only sealed sessions. This frees active slots, not disk space. Never remove an open run or reservation. There is no background cleanup, telemetry, auto-update or cloud sync.

## Resume with another tool

Open **Agent handoff**. Copy the verified summary and keep it private. To check an earlier summary, reopen the same checkpoint, paste the old JSON into the editor and choose **Verify against files**. A matching summary proves only that these selected contents and review metadata still match. The app re-reads the files on each operation. A change invalidates earlier summaries. Local operators can read [the CLI guide](CLI.md), [the practice benchmark](BENCHMARK.md) and the optional [agent instructions](skills/guard-local-handoff/SKILL.md). No hook, agent skill or MCP configuration is installed.



The Windows desktop beta includes its runtime. To run the source separately use Node 22+, Python 3.12 and PySide6 6.11.2. Run python desktop.py. Run python dogfood.py for an isolated exercise with this kit’s own guide. Use node --test test.mjs workflow-test.mjs for automated tests. No project code from selected folders is executed.
