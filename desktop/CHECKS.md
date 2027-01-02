# Which checks still need to run?

This guide uses operator reports. To collect exit codes for syntax and literal checks, start a new job with the [measured handoff guide](VERIFIED.md).

The first session checked a button width. It started checking the fee and then ran out of quota. The next session can keep the width result if the evidence still holds. The fee needs another look.

From a trusted checkout of main with Node.js 22 or later, run this offline exercise.

```sh
node lab/continuity.mjs
```

A child process exits with code 73 after saving the start of a check. A second session finds the job without its chat history. A third takes an explicit handoff. Expect **1 passed, 1 interrupted** in the brief, refusal of an early close and a successful retry of the fee alone. The exercise uses a disposable shop. It never connects to an agent service.

## Save the plan before a long check

Use the same trusted version in every session. Older clients cannot enforce a plan. Start with [the relay walkthrough](RELAY.md) through the first `mark`, before `offer`. Keep the terminal in the desktop folder. The following PowerShell blocks use that walkthrough's disposable shop, writer, task and private store.

```powershell
function Invoke-GuardStep {
    $json = node daily.mjs $store @args
    if ($LASTEXITCODE -ne 0) { throw 'Stop and inspect the local task' }
    return ($json | ConvertFrom-Json)
}
$view = Invoke-GuardStep inspect $id
Invoke-GuardStep plan-checks $id $view.ticket 'width,fee' --writer $writer
$view = Invoke-GuardStep inspect $id
$width = Invoke-GuardStep start-check $id $view.ticket width --writer $writer
$result = if ((Get-Content -Raw (Join-Path $shop 'button.css')).Trim() -ceq 'button { width: 12rem }') { 'passed' } else { 'failed' }
Invoke-GuardStep record-check $id $width.attempt $result --writer $writer
if ($result -ne 'passed') { throw 'Investigate the width change' }
$view = Invoke-GuardStep inspect $id
$fee = Invoke-GuardStep start-check $id $view.ticket fee --writer $writer
```

Pause here to simulate a lost session. For a planned switch, stop the work, update the private note, inspect again and use `offer` as in the walkthrough. Stop writing after the offer.

For a real job, agree on 1–24 unique short labels before starting. Each begins with a lowercase letter and contains up to 32 lowercase letters, digits or hyphens. The plan is fixed once saved. Use generic labels. The tool stores reports from the operator. It cannot detect quota, run test commands, establish identity or verify the truth of a report.

## Pass only the brief

```powershell
(Invoke-GuardStep brief $id).prompt
```

Read the text before sharing. It contains counts and fixed guidance. The task ID, writer, attempts, paths, labels, notes and original output stay local. Keep the plaintext store outside the project in a private, unsynced location. Never send the full inspection, journal or board. A brief alone cannot identify a job or authorize work.

## Resume without a final message

In the new session load the helper again with the original store. Follow [Return with no chat history](RELAY.md#return-with-no-chat-history). Match the project, branch, selection and diff. Check for a running test and confirm the old writer has stopped before claiming. Never choose by timestamp. A busy lock, unknown change or hold requires investigation.

After a valid claim, require a matching resume for open work. For a sealed job keep edits closed and use verification only. Inspect the plan locally.

```powershell
$view = Invoke-GuardStep inspect $id
$view.checks.items
```

| State | Next decision |
| --- | --- |
| pending | Run the agreed check. |
| running | Find the current owner. Never assume it finished. |
| interrupted | Check for side effects and surviving processes before retrying. |
| failed | Investigate and retry after review. |
| stale | Review the changed selection and rerun on the new checkpoint. |
| passed | Compare the saved evidence and environment before relying on it. |

An offer or new claim interrupts unfinished attempts. A late result cannot complete another attempt. The same writer can also report `interrupted` after confirming a test stopped. A reviewed change to a selected file invalidates previous results. Guard cannot see dependencies outside the selection, temporary edits between observations or changes to a remote system. Independently verify deployments, payments and other side effects before considering any retry.

With the new writer and verified shop path, finish only the missing check in the exercise.

```powershell
$fee = Invoke-GuardStep start-check $id $view.ticket fee --writer $writer
$result = if ((Get-Content -Raw (Join-Path $shop 'discount.mjs')).Trim() -ceq 'export const discount = 5') { 'passed' } else { 'failed' }
Invoke-GuardStep record-check $id $fee.attempt $result --writer $writer
(Invoke-GuardStep inspect $id).checks
```

Complete the usual review, finish and independent verification. A planned task refuses `close passed` until every current result is a pass. A failed or untested close retains the hold. A matching file check by itself says nothing about behavior. Tasks without a plan retain the original relay rules.

For the [Continuity Kit](KIT.md), replace `node daily.mjs $store` with `node kit.mjs` followed by the operation and then the kit home, for example `node kit.mjs brief $kitHome $id`. The local board shows counts. The same relay works across cooperating sessions that share this store.
