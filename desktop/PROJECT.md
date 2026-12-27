# A checkpoint for one coding task

Use this workflow when a second session needs to check the first one's work. A pause can be verified by a new process. The operator controls the selection. Guard does not install a hook, edit the project configuration or run commands supplied in project files.

For recurring work, [use a checkpoint with a task summary](DAILY.md). Pick one workflow per task.

## Rehearse with temporary files

Run this in PowerShell from the desktop source directory with Node 22+. It creates two small files under a new temporary folder. Keep the profile and records private.

```powershell
$demo = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$root = Join-Path $demo 'project'
$store = Join-Path $demo 'records'
$profilePath = Join-Path $demo 'scope.json'
New-Item -ItemType Directory -Path $root,$store | Out-Null
Set-Content (Join-Path $root 'cart.mjs') 'export const total = 20' -Encoding UTF8
Set-Content (Join-Path $root 'fee.mjs') 'export const fee = 5' -Encoding UTF8
@{root=$root; goal='pricing'; files=@('cart.mjs','fee.mjs'); scope=@('cart.mjs')} |
    ConvertTo-Json | Set-Content $profilePath -Encoding UTF8
$run = node workflow.mjs $store begin $profilePath | ConvertFrom-Json
$id = $run.id
$pause = node workflow.mjs $store pause $id | ConvertFrom-Json
node workflow.mjs $store resume $id $pause.step
```

Check the result before editing. MATCH with canReuse true means the selection still matches an open task with no watched edits. Keep the store, ID and step separately for a new session. Do not reconstruct the previous step by generating a new one.

```powershell
Set-Content (Join-Path $root 'cart.mjs') 'export const total = 25 - 5' -Encoding UTF8
node workflow.mjs $store resume $id $pause.step
```

The old pause now reports STALE. Inspect the current changes. Stop other writers, then seal only the revision you reviewed.

```powershell
$now = node workflow.mjs $store status $id | ConvertFrom-Json
node workflow.mjs $store seal $id $now.review
$proof = node workflow.mjs $store check $id | ConvertFrom-Json
node workflow.mjs $store verify $id $proof.step
```

For this example expect MATCH and SYNTAX_ONLY. A changed watched file, a failed check, a missing file, a conflict or a later edit requires a hold. Unsupported text needs manual review. Exit 1 signals a hold, stale state or a non-resumable pause. Exit 2 signals invalid or unavailable input. Inspect the JSON even after exit 0.

## What a check covers

The checker passes selected JavaScript to Node's syntax checker over standard input. It treats .js and .mjs as modules and .cjs as CommonJS. It never executes the selected code. It does not test behavior, dependencies, the rest of the folder or running services. Run approved project tests separately and keep their output private. Every check is a new local record. A match means that the selected bytes and review state still correspond to the record at verification time.

Use only operator-owned profiles and a trusted, unsynced record store outside the project. The store contains plaintext code snapshots and paths. Anyone with access can alter local records. Stop on unexpected changes. Keep independent backups. The workflow works without modifying shared MCP settings.
