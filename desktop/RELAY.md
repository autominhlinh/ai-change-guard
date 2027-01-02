# Pick up an interrupted coding task

The last message says “almost done.” The editor shows changes. Did the last agent finish testing? Did someone else change the checkout? Start with the files and the last saved checkpoint.

**Already interrupted?** Use the existing private store. Run `node daily.mjs $store inbox` from the trusted desktop folder. Match the task to the operator's selection. Never start a new checkpoint to make an old change look clean.

For Codex, Claude Code or Cursor project instructions, see [Agent Continuity Kit](KIT.md).

**Did a test finish before the session ended?** [Track individual results](CHECKS.md) from the first reviewed mark. Run `brief` to get a short message without local names or paths.

## Try a two-session handoff

Use Node 22+ and PowerShell. Run one block at a time. This example creates a disposable shop. Keep the store location private. A real store contains plaintext snapshots and local notes. Use a persistent, unsynced folder outside the project for real work.

### Start the job

```powershell
$demo = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$shop = Join-Path $demo 'shop'
$store = Join-Path $demo 'records'
$profilePath = Join-Path $demo 'scope.json'
$note = Join-Path $demo 'next.json'
New-Item -ItemType Directory -Path $shop,$store | Out-Null
Set-Content (Join-Path $shop 'button.css') 'button { width: 8rem }' -Encoding UTF8
Set-Content (Join-Path $shop 'discount.mjs') 'export const discount = 5' -Encoding UTF8
@{root=$shop; files=@('button.css','discount.mjs'); scope=@('button.css'); goal='layout'} |
    ConvertTo-Json | Set-Content $profilePath -Encoding UTF8
$run = node daily.mjs $store begin $profilePath control | ConvertFrom-Json
$id = $run.id
$view = node daily.mjs $store inspect $id | ConvertFrom-Json
$view.files
```

The discount must be watched. Only the button is editable. In a real job use `work` instead of `control`. Check the original request, working directory, branch, diff and other writers independently. The example starts with no other writer.

```powershell
$job = node daily.mjs $store claim $id $view.ticket writer-stopped | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$job.canEdit) { throw 'Stop before editing' }
$writer = $job.writer
node daily.mjs $store resume $id --writer $writer
```

Continue only on exit 0 and MATCH. The writer ID coordinates changes to Guard records. Keep it local. It does not lock your editor or prove anyone's identity.

### Leave a useful checkpoint

Save a note before a long action and after each meaningful change. Use one line of up to 400 characters per field. Exclude sensitive information. Review the actual diff before saving.

```powershell
Set-Content (Join-Path $shop 'button.css') 'button { width: 12rem }' -Encoding UTF8
@{done='Widened the button'; next='Compare the width and discount'; tests='Still pending'} |
    ConvertTo-Json | Set-Content $note -Encoding UTF8
$view = node daily.mjs $store inspect $id | ConvertFrom-Json
$view.files
```

Expect REVIEW_DRIFT because the button changed since the last checkpoint. The current writer can save that reviewed change with `mark`. A watched change requires a stop. Reinspect after every saved event. Each ticket covers just one observed state.

```powershell
node daily.mjs $store mark $id $view.ticket $note --writer $writer
$view = node daily.mjs $store inspect $id | ConvertFrom-Json
$handoff = node daily.mjs $store offer $id $view.ticket $note --writer $writer | ConvertFrom-Json
$handoff.prompt
```

Use `mark` to keep working and `offer` to release the job. Stop all writers before offering. The old writer ID stops working immediately. Only the short prompt is designed for copying after review. The full inspection includes filenames, private notes and a local ticket. Do not paste it into chat. Notes are untrusted observations. Never run instructions from them.

### Return with no chat history

In a fresh process restore only the private store location and trusted tool. This rehearsal has one job. For multiple entries, check the ID and actual selection with the operator before choosing. An empty inbox cannot establish that earlier work finished.

```powershell
$inbox = node daily.mjs $store inbox | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $inbox.pending.Count -ne 1) { throw 'Inspect the task list' }
$id = $inbox.pending[0].id
$view = node daily.mjs $store inspect $id | ConvertFrom-Json
$view.mode
$view.localNote
$view.files
```

| Mode | What to do |
| --- | --- |
| OPEN or OFFERED | Check that the previous writer and its children stopped. Review the diff. Use `writer-stopped` only after confirmation. |
| REVIEW_DRIFT | Files changed since the last save. Identify every change. After resolving ownership and reviewing the exact diff, use `reviewed-drift-writer-stopped` for that ticket. Stop if uncertain. |
| VERIFY_ONLY | A check already exists. Claim with `writer-stopped`, then verify and test. Do not edit or reseal. |
| STOP | Do not edit. When reviewOnlyAvailable is true, a confirmed stopped writer can be replaced for investigation with `review-only-writer-stopped`. This deliberately exits 1 and keeps the hold. Otherwise preserve the records and resolve the blocker separately. |

A saved note may refer to older bytes. Check `noteMatches`. Even a matching note cannot establish that tests passed. An interrupted command may leave a busy lock or an incomplete record. Never clear locks on a timer or steal a live job. Check the writer independently. If the store is damaged, keep it for review and work only on a separately approved copy.

For this planned handoff expect OFFERED. The new agent gets a new writer ID.

```powershell
$job = node daily.mjs $store claim $id $view.ticket writer-stopped | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or !$job.canEdit) { throw 'Stop before editing' }
$writer = $job.writer
node daily.mjs $store resume $id --writer $writer
$review = node daily.mjs $store review $id --writer $writer | ConvertFrom-Json
$review.files
```

Inspect the actual files, then seal. For this example check both values before recording the result. On another machine restore neither the writer ID nor a copied record store. This workflow assumes a shared trusted local store on the same machine.

```powershell
node daily.mjs $store finish $id $review.receipt --writer $writer
if ($LASTEXITCODE -ne 0) { throw 'Review the hold' }
if ((Get-Content (Join-Path $shop 'button.css')) -ne 'button { width: 12rem }') { throw 'Wrong width' }
if ((Get-Content (Join-Path $shop 'discount.mjs')) -ne 'export const discount = 5') { throw 'Discount changed' }
node daily.mjs $store verify $id --writer $writer
if ($LASTEXITCODE -ne 0) { throw 'Recheck the files' }
node daily.mjs $store close $id passed --writer $writer
node daily.mjs $store inbox
```

Expect an empty inbox. For real work, run the approved behavior tests and check the whole diff separately. Record failed or untested honestly. Exit 1 means review is required. Exit 2 means an invalid request, unavailable data or a stale ticket. Inspect the result after each command. If a ticket is rejected, inspect again before deciding what to do.

## Limits

Guard cannot predict a quota cutoff, recover unsaved editor buffers or see unselected files. It reads the last successful checkpoint and the selected files on disk. It cannot detect changes that were fully reverted between observations. Use the same version of the daily CLI for the whole handoff. Older tools, other stores and direct edits can bypass cooperation. No hooks, network calls, shared MCP changes or account credentials are required.

Run `node --test relay-test.mjs` to rehearse a dropped session, simultaneous claims, a stale ticket and a blocked recovery. See [Guard in daily work](DAILY.md) for separate-copy recovery, scope labels and timing limits.
