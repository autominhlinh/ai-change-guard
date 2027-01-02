# Pick up a check after a session stops

The checkout route changed. The script still parses. Did the agent actually check where the button goes?

From the root of the unpacked **Continuity Kit 0.1.0**, use Node.js 22 or newer. No package installation, account or network connection is needed.

```sh
node lab/verified.mjs
```

Look for a successful syntax check and a failed route check. A second writer corrects the route. The last writer receives the new syntax result and checks the fee. The example also tries the wrong recipient and an old writer. Both requests must fail.

For the interruption exercise run `node lab/continuity.mjs`. For a process exit at the exact boundary between a saved checkpoint and a measured probe, run the focused tests.

```sh
node --test desktop/relay-test.mjs desktop/kit-test.mjs
```

## Choose what counts as evidence

| Check | What a pass establishes |
| --- | --- |
| Measured syntax | The selected JS files passed Node's parser. The project code was never executed. |
| Measured expectations | The selected text satisfied every pinned literal rule. A comment can contain the same text as a working button. |
| [Reported check](CHECKS.md) | The operator reported a result. Check the underlying evidence independently. |

Use one plan per task. The measured runner accepts only two built-in probes. It ignores project scripts, never takes a shell command and records exit code, elapsed time, planned assertion count and Node version locally. A failed probe may stop at the first failure. Run the project's own behavior tests separately before closing. These checks cannot prove that a page renders or that a payment succeeds.

## Try a transfer with your own terminal

Run these PowerShell blocks from the unpacked root. This exercise creates two files in a new temporary folder and keeps the journal outside the example project. It uses manual mode so it leaves editor instructions alone.

```powershell
$demo = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$shop = Join-Path $demo 'shop'
$homeDir = Join-Path $demo 'records'
$rules = Join-Path $demo 'rules.json'
New-Item -ItemType Directory -Path $shop | Out-Null
Set-Content (Join-Path $shop 'route.mjs') 'export const route="/checkout"' -Encoding utf8
Set-Content (Join-Path $shop 'fee.mjs') 'export const fee=5' -Encoding utf8
Set-Content $rules '[{"file":1,"contains":"/checkout"},{"file":2,"excludes":"fee=0"}]' -Encoding utf8
function Invoke-LocalKit {
    $reply = node desktop/kit.mjs @args
    if ($LASTEXITCODE -ne 0) { throw 'Stop and inspect the local task' }
    return ($reply | ConvertFrom-Json)
}
Invoke-LocalKit install $shop $homeDir manual
$id = (Invoke-LocalKit begin $homeDir --edit route.mjs --watch fee.mjs).id
$view = Invoke-LocalKit inspect $homeDir $id
$view.files
```

Confirm the file order, approved scope, branch and diff. Only the route is editable. The example has no other writer. For a real job, keep the same trusted tool and private, persistent, unsynced kit throughout. Never use a customer record or secret as a rule.

```powershell
$writer = (Invoke-LocalKit claim $homeDir $id $view.ticket writer-stopped).writer
Invoke-LocalKit resume $homeDir $id --writer $writer
function Invoke-ReviewedStep($operation, $value) {
    $current = Invoke-LocalKit inspect $homeDir $id
    Invoke-LocalKit $operation $homeDir $id $current.ticket $value --writer $writer
}
Invoke-ReviewedStep plan-auto $rules
Invoke-ReviewedStep run-check syntax
(Invoke-ReviewedStep send-to claude).prompt
```

Stop writing. A reviewed brief contains fixed guidance, counts and the intended tool. Never paste your full inspection, board or journal. To inspect the dashboard locally, open the file named by `node desktop/kit.mjs board $homeDir`. Regenerate after a change.

In the receiving terminal load the two helper functions and the same private kit location. For this single-job exercise use the following block. On real work, match the original task independently. Confirm the previous writer and its children stopped before claiming.

```powershell
$list = Invoke-LocalKit inbox $homeDir
if ($list.pending.Count -ne 1) { throw 'Match the task manually' }
$id = $list.pending[0].id
$view = Invoke-LocalKit inspect $homeDir $id
if ($view.recipient -ne 'claude' -or $view.mode -ne 'OFFERED') { throw 'Review the handoff' }
$view.checks.items
$writer = (Invoke-LocalKit claim $homeDir $id $view.ticket claude-writer-stopped).writer
Invoke-LocalKit resume $homeDir $id --writer $writer
Invoke-ReviewedStep run-check expectations
$review = Invoke-LocalKit review $homeDir $id --writer $writer
$review.files
```

After review, check the demo's actual values before closing.

```powershell
Invoke-LocalKit finish $homeDir $id $review.receipt --writer $writer
if ((Get-Content (Join-Path $shop 'route.mjs')) -ne 'export const route="/checkout"') { throw 'Check route' }
if ((Get-Content (Join-Path $shop 'fee.mjs')) -ne 'export const fee=5') { throw 'Check fee' }
Invoke-LocalKit verify $homeDir $id --writer $writer
Invoke-LocalKit close $homeDir $id passed --writer $writer
Invoke-LocalKit uninstall $homeDir
```

## When the chat disappears

1. Use the original kit and inbox. Inspect before editing. Resolve holds, unknown edits and busy locks first. Never select a task just because it is recent.
2. An open task saves a file checkpoint before and after a measured probe. The journal lock is released while the probe runs. A crash during a journal write can still leave a lock. Preserve it for investigation.
3. For an unexpected interruption with no addressed offer, confirm shutdown, then claim with `writer-stopped` on unchanged files. For an addressed offer, use the exact route below. These labels coordinate cooperating agents and cannot prove identity.
4. Require a matching resume for open work. Follow [the relay guide](RELAY.md) for reviewed drift or verification after sealing. For a routed task, prefix the required claim phrase with the recipient and a hyphen. A sealed task never reopens.
5. Compare evidence and environment. Rerun interrupted or stale probes. Resolve surviving processes and external side effects independently. A passing close requires every planned check on the current selection.

| Destination for send-to | Claim on unchanged files |
| --- | --- |
| codex | codex-writer-stopped |
| claude | claude-writer-stopped |
| cursor | cursor-writer-stopped |

A measured plan accepts `syntax` alone or an absolute path to a private JSON file outside both project and kit. Use a JSON array of 1–32 rules, each with a one-based file number and one nonempty `contains` or `excludes` string of up to 256 characters. The plan pins the rules when created. Syntax is included automatically for JS, MJS and CJS. Exit 0 means the probe passed, 1 indicates a failed check or a hold, and 2 means a refused CLI operation. Inspect the local result. A probe error or timeout is interrupted.

## What we tested

On three maintainer-owned project copies we selected one JavaScript file and one watched stylesheet per project. All three controls passed. Renaming a function kept all three scripts parseable and broke all three literal expectations. After restoring each disposable copy, both checks passed again. The six original files retained their digests. We also exercised the offline dashboard at two widths. These were injected faults and simulated client roles. No production traffic, model requests or independent users were involved.

## Verify a download

Compare the ZIP digest with the release checksum using `Get-FileHash -Algorithm SHA256` or `sha256sum`. Extract into a new directory. To rebuild from identical source bytes, use Python 3.12 and `python desktop/pack.py EMPTY_DIRECTORY` with an existing empty folder outside the checkout. Keep prior kits with their original clients. No hook, background watcher or quota sensor is installed.
