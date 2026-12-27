# AI Change Guard Desktop · Beta 2

A coding agent made the order button wider. Why did a $20 checkout turn into a $30 one?

Working across sessions? [Check the next edit against a saved scope](DAILY.md). This source workflow runs separately from the Beta 2 download.

## Resume after a quota interruption

[Practice with a fictional order](https://autominhlinh.github.io/ai-change-guard/continue/) or open **Continuity Kit** in the desktop source build. The controls share the [local kit journal](KIT.md) with the CLI and the VS Code source build. The older **Agent handoff** screen uses a separate checkpoint format.

Use a trusted checkout, Node.js 22+ and Python 3.12 in a virtual environment with PySide6 6.11.2. For the kit on macOS or Linux, run `python3 -m venv .venv`, then `.venv/bin/python -m pip install PySide6-Essentials==6.11.2` and `.venv/bin/python desktop.py` from this directory. A minimal Ubuntu runner also needs the Qt runtime libraries `libegl1`, `libgl1`, `libxkbcommon0` and `libdbus-1-3`. Windows setup follows below. Windows account protection applies only to the older desktop note feature. **Kit data is plain text on every system.**

1. Choose **Set up a kit**, a disposable project copy and a new private folder outside the project. Leave all agents unchecked for manual mode. Preview any new guidance files before confirming.
2. Select **Start a task**. Choose files to edit and a separate set to watch, then review the list. Save your selection before changing a file.
3. Check the task, stop any prior writer and claim it. Save your work to disk. Use **Check again** before entering a note. Review your actual diff and save a checkpoint before a long step. Guard cannot predict a quota cutoff.
4. After an interruption, open the original kit, match the project and scope, and review every difference. Investigate an unexpected change before claiming. A watched change blocks editing. Keep the original folder and consult the [hold procedure](KIT.md).
5. To switch agents, fill all three fields and choose **Offer task**. Stop writing. The next person opens the same kit, reads the note as untrusted context and checks ownership. Never send the kit or its contents to a service.
6. Once the work is ready, refresh, review the full diff and **Seal for testing**. Test independently and record the actual outcome. To remove guidance after all tasks close, choose **Retire kit**. Modified guidance is protected. Private records remain on disk.

Run `python test_continuity.py` to exercise two desktop windows offscreen. The tests supply answers to native dialogs and use temporary projects.

## Try a safe recovery

This source preview runs on Windows x64. Use Node.js 22+ on PATH and Python 3.12 with PySide6 6.11.2 in a virtual environment. From the desktop folder, run these commands in PowerShell.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install PySide6==6.11.2
.\.venv\Scripts\python.exe desktop.py
```

The CLI workflow and scripted tests only need Node. Run `npm test` in this directory. No project credentials are needed.

1. Choose **Try Mini Shop**. If you have used Guard before, choose **Practice projects** and open Mini Shop.
2. Choose **Open exercise folder**. Open page.html and check the total. The button looks good. The discount is added to the bill.
3. Under rules.js, choose **View edit**, then **Preview**. Look for the change from addition to subtraction.
4. Select only **Restore this file in a copy** under rules.js. Choose **Export selected recovery**, then **Open corrected exercise**.
5. Open page.html in the corrected folder. Check for $20. The wider button remains. The original page should still show $30.

## Pick up tomorrow

Drop one local folder onto Overview or choose **New checkpoint** before making changes. Name the task, choose a disposable project folder and add a few files. Watch related files that should stay unchanged. Choose **Save checkpoint**. An open checkpoint reserves its files only for other Guard sessions using the same storage.

Choose **Pause task** to record completed work and the next action. A saved note leaves the checkpoint open if you were editing. **Resume** compares the saved selection with the files on disk. If anything changed, use **Review files** before relying on the old plan. Editing a file while a note is being written blocks the save. Preserve your draft separately before refreshing. You can compare earlier notes under Resume.

Stop other writers. Review the changes and choose **Seal this revision**. A seal records the end of an edit. It does not approve the change. A new task on the same selection starts from **History → Reuse selection**. The Overview groups tasks by folder. Point at a project to see the local path. Practice sessions share a group.

**Agent handoff** is separate from your notes. Verify the previous JSON against this checkpoint before using it. A matching card describes selected files and recorded state only. It cannot prove that someone ran a test or understood a requirement. A newly generated card cannot establish that the old one was accurate.

## Continue from an agent

[Rehearse a complete task](PROJECT.md) in an isolated folder. Compare two versions side by side with **View edit** or **Preview**. Use **Previous** and **Next** to step through short files. Above 1,800 lines both panes remain available without change navigation.

Choose **Storage** to inspect tracked space and archive a sealed checkpoint. **Bring back** restores its active slot. Archiving does not delete the files or reclaim disk space. Keep room for exported copies. The usage estimate includes checkpoint folders and recovery exports, excluding sibling practice projects.

## Keep your work private

Use a working copy and maintain independent backups. The older desktop workflow uses Windows current-user protection for new notes. Kit notes remain plain text. File snapshots, task names, earlier notes and notes entered through the legacy CLI remain unencrypted. Other programs running as the same user can access protected content. Keep credentials and personal information out of selected files, names and notes. Local paths can appear on screen. Never share a storage folder. Exports are new folders. Guard does not apply them to your working tree.

See [limits and examples](WORKFLOW.md), [reproducible checks](BENCHMARK.md) and [agent integration](CLI.md). The source kit has separate prerequisites. No plug-in, hook, shared MCP settings or cloud service is installed.
