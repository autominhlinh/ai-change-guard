# Guard in daily work

You asked for a wider checkout button. The agent also touched the discount. How would you know before handing the job to the next session?

Select the button **and** the discount file. Give the agent permission to edit only the button. Guard compares those files with a local checkpoint. It cannot see a change to a file you left out.

Lost the chat or switching agents? [Resume the original task](RELAY.md) using the same private store. After claiming a job, use the new writer ID on each journal command and use mark instead of pause.

For one-command project setup and a local task board, see [Agent Continuity Kit](KIT.md).

## Try it without a project

From a trusted checkout of this repository with Node.js 22 or later, run these commands.

```sh
cd desktop
node daily-trial.mjs
```

The trial creates temporary shops and removes them on exit. Look for seven alerts under `fault`, none under `control`, six exact copies and one blocked copy. In the last shop, a second edit made recovery unsafe. [Read the field note](DAILY-REPORT.md).

## Before the first edit

Use a disposable working copy for your first run. Keep independent backups. The records contain **plaintext source, filenames and local paths**. Use a private, unsynced folder outside the project. Keep the tool and profile under your control. Never run a tool or use a profile supplied by the project being inspected.

Here is a complete PowerShell rehearsal. Run it from the trusted desktop folder. Use a private location instead of the temporary directory for ongoing work.

```powershell
$homeDir = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$root = Join-Path $homeDir 'shop'
$store = Join-Path $homeDir 'records'
$selection = Join-Path $homeDir 'selection.json'
New-Item -ItemType Directory -Path $root,$store | Out-Null
Set-Content (Join-Path $root 'button.css') 'button { width: 8rem }' -Encoding UTF8
Set-Content (Join-Path $root 'discount.mjs') 'export const discount = 5' -Encoding UTF8
@{ root=$root; files=@('button.css','discount.mjs'); scope=@('button.css'); goal='layout' } |
    ConvertTo-Json | Set-Content $selection -Encoding UTF8
$run = node daily.mjs $store begin $selection control | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Check the selection and storage location.' }
$id = $run.id
node daily.mjs $store resume $id
```

For a real job, choose an absolute project root, use relative paths with forward slashes and replace `control` with `work`. Use `fault` only for deliberate mistakes. Choose `other` if the goal does not fit. The selection is limited to 64 supported text files. Avoid sensitive files, links and shared folders. Use a separate store per project. Start a fresh store before reaching 80 active records. Keep each old summary separate.

## When the session changes

1. Save the store location and run ID privately. Use one writer. Begin already saves a pause point.
2. Stop writers and run `node daily.mjs $store pause $id` before handing off. Review any unexpected edit **before** taking a fresh pause.
3. In the next process, restore the same variables and run `node daily.mjs $store resume $id`. Continue only on exit 0, MATCH and held=false. A stale pause means something changed. Inspect the diff with the previous writer. Do not take another pause just to get a match.

## Review before keeping anything

Continue the rehearsal after a clean resume.

```powershell
Set-Content (Join-Path $root 'button.css') 'button { width: 12rem }' -Encoding UTF8
$review = node daily.mjs $store review $id | ConvertFrom-Json
$review.files
```

Look at the actual diff locally. The button should show Edited and the watched discount should show Unchanged. A receipt identifies the bytes you reviewed. It cannot decide whether they are correct. With other writers stopped, finish that exact selection.

```powershell
node daily.mjs $store finish $id $review.receipt
node daily.mjs $store verify $id
```

Expect MANUAL_REVIEW for CSS. JavaScript can get SYNTAX_ONLY. Neither checks the checkout total. Run the approved project tests separately. For the rehearsal, inspect both files and confirm the CSS value and discount. Record the outcome once with `close $id passed`, `close $id failed` or `close $id untested`.

```powershell
node daily.mjs $store close $id passed
node daily.mjs $store summary
```

Exit 1 means stop and inspect. Exit 2 means the request or storage failed. Check the result of **each** command. A label or a successful copy never clears a hold. Close records the operator's result even on a hold. A stale proof prevents closing. Run verify immediately before closing. Use status to inspect an existing task. Closed records are historical.

## If the discount changed

Stop editing. Inspect who changed it. Review and finish the observed state to record a hold. If you want a separate recovery copy, run review **again after sealing**, inspect the changes, then pass that new receipt to `node daily.mjs $store recover $id $review.receipt` before closing. Expect review to exit 1 on a watched change. Never reuse a receipt across edits.

Only eligible watched files go into the new folder. Its manifest records absent files too. Check the manifest and compare the copy. A second edit to an affected file blocks export. Leave the working tree alone. Never automatically replace files or use an incomplete export.

Label a recorded alert once with `node daily.mjs $store label $id confirmed` or `false-alarm` after checking the agreed scope. Leave uncertain alerts unlabelled. A correct warning about an authorized scope change still means the original scope was exceeded.

## What leaves the machine

Nothing is sent by the tool. Keep review output, IDs, profiles, receipts, copies and logs private. Summary contains counts and timings only. Review small samples for identifiability before sharing. It counts tasks with recorded events, including open ones, once per metric. A task may have both a successful copy and a blocked attempt. Read-only status queries and invalid commands are excluded. Timings omit process startup, the final log write, cleanup, editing and project tests.

Use a trusted local store. A record chain can catch some accidental edits. It cannot prove authenticity or detect all deletions. If interrupted, preserve the old records, inspect the working copy and start a new task when safe. Never clear a busy lock automatically. No hooks or shared MCP changes are required.
