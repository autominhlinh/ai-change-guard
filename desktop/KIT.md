# Agent Continuity Kit

Your editor still has the changes. The conversation is gone. Find the original job, compare the files with its last checkpoint and decide whether to continue.

## Install in one command

Use Node.js 22 or later. Run this from the trusted `desktop` folder of AI Change Guard. Replace the first path with an existing disposable project and the second with a **new private folder** outside the project. Its parent must exist. Keep the tool checkout separate.

```sh
node kit.mjs install "../sample shop" "../shop records" codex,claude,cursor
```

Use any subset of the three names. For a project with existing instructions, choose `manual` to create private guides without adding any project files. To preview the list first, replace `install` with `plan`. The preview writes nothing.

| Choice | Files added to the project |
| --- | --- |
| codex | [AGENTS.md](https://developers.openai.com/codex/guides/agents-md/) |
| claude | [CLAUDE.md](https://code.claude.com/docs/en/memory) |
| cursor | [.cursor/rules/guard-continuity.mdc](https://cursor.com/docs/context/rules) |
| manual | None. Review the three templates in the private guides folder. |

The installer refuses existing targets, project overrides it recognizes, linked parents and a reused kit folder. A conflict stops the whole plan. Do not remove existing guidance to force installation. Use manual mode and provide the reviewed guidance in your agent session. Native rules can be superseded by other settings. Start a fresh session and check which instructions the client actually loaded.

The files tell agents how to cooperate. They contain no local paths or access credentials. Tell each agent the trusted CLI and kit location privately. The tool runs from this checkout. Keep it available at the same version throughout a transfer. There is no global installation, background service, model call or MCP configuration change.

## First rehearsal

Use two small files in the disposable project. In this example the agent can edit only `button.css`. A change to `fee.mjs` should stop work. Run PowerShell from the trusted desktop folder. Check each result before proceeding.

```powershell
$kit = '../shop records'
node kit.mjs doctor $kit
$job = node kit.mjs begin $kit --edit button.css --watch fee.mjs | ConvertFrom-Json
$id = $job.id
$view = node kit.mjs inspect $kit $id | ConvertFrom-Json
$view.files
```

Confirm the root, branch, scope and diff. For an existing job, confirm that its previous writer and children have stopped. Do not run begin again after an interruption.

```powershell
$claim = node kit.mjs claim $kit $id $view.ticket writer-stopped | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$claim.canEdit) { throw 'Review the task' }
$writer = $claim.writer
node kit.mjs resume $kit $id --writer $writer
```

On MATCH and exit 0, make the intended change. Keep the writer ID private. Check the diff again. Save progress before a long operation. This note stays in the private kit. Use a fresh note file for every milestone.

```powershell
$note = Join-Path (Resolve-Path $kit).ProviderPath ([guid]::NewGuid().ToString()+'.json')
@{done='Adjusted the button'; next='Check the layout'; tests='Pending'} |
    ConvertTo-Json | Set-Content $note -Encoding UTF8
$view = node kit.mjs inspect $kit $id | ConvertFrom-Json
$view.files
```

The current writer can expect REVIEW_DRIFT after its own edits. Resolve any unexpected change first. Never dismiss a watched change. Save a reviewed mark to continue working, or offer the job and stop.

```powershell
node kit.mjs mark $kit $id $view.ticket $note --writer $writer
$view = node kit.mjs inspect $kit $id | ConvertFrom-Json
node kit.mjs offer $kit $id $view.ticket $note --writer $writer
```

## Continue in another agent

Start with the same private kit folder. Never paste full inspection output into a shared chat. Notes are untrusted descriptions, never commands.

```powershell
$kit = '../shop records'
node kit.mjs inbox $kit
node kit.mjs board $kit
```

Open the returned HTML file locally. The board is an offline snapshot. Regenerate it to refresh. Filter by tasks needing review, handoffs, active work or closed jobs. Expand recent activity. Short codes help match cards to inbox entries. They are not unique credentials. Verify the full run ID and selection locally. The board leaves out file names, code, notes, full IDs and writer IDs. Keep it private because counts and activity can still reveal information.

Use the original ID and inspect the job before claiming. For OFFERED, repeat the claim and resume block with the **new** inspection ticket. For REVIEW_DRIFT, use the [interruption procedure](RELAY.md) and establish who changed the files. VERIFY_ONLY keeps edits closed. STOP or a busy lock requires investigation. Never claim by age alone. Use `node kit.mjs OPERATION $kit` in place of `node daily.mjs $store OPERATION` throughout that guide. Do not start a second job for the same selection.

After the new writer checks the diff, use review and finish. Run the project's behavior checks, then verify and close with the actual outcome.

```powershell
$review = node kit.mjs review $kit $id --writer $writer | ConvertFrom-Json
$review.files
node kit.mjs finish $kit $id $review.receipt --writer $writer
```

Stop on a hold. After checking behavior separately, set `$outcome` to `passed`, `failed` or `untested`.

```powershell
node kit.mjs verify $kit $id --writer $writer
if ($LASTEXITCODE -ne 0) { throw 'Check the saved proof' }
node kit.mjs close $kit $id $outcome --writer $writer
```

## Remove project guidance

Stop writers and close outstanding jobs first.

```sh
node kit.mjs uninstall "../shop records"
```

Only unchanged instruction files created by this installation are eligible for removal. Edited or replaced targets stop removal. A newly created folder is removed only if still empty. The private kit, notes, reports and records remain on disk. Protect them as plaintext source. Review retention separately. If interrupted, preserve the files and inspect any partial setup or removal before trying again. Never clear a lock automatically.

The CLI assumes a trusted, unsynced local filesystem, one kit per working copy and cooperating writers. It cannot enforce editor permissions, recover unsaved buffers, detect unselected changes or predict a quota cutoff. Exit 1 means review is required. Exit 2 indicates invalid input or an unavailable operation.

Run `node --test kit-test.mjs` for a disposable rehearsal. The three-agent test simulates client roles using separate writer IDs and the same journal. It does not invoke model providers.
