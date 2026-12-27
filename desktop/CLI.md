# Local interface

Run Node.js 22+ from the source folder. Create an empty private checkpoint directory separate from the working copy. Pass its absolute path as the only argument to `node guard.mjs`. Send one JSON object on standard input. The response is one JSON object. Exit 2 means the operation stopped. Treat errors and partial exports as incomplete.

For a Windows practice run in PowerShell, use a newly created local folder.

```powershell
$store = (New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))).FullName
function Invoke-GuardPreview($request) {
    $data = $request | ConvertTo-Json -Depth 8 -Compress
    $response = $data | node guard.mjs $store
    if ($LASTEXITCODE -ne 0) { throw $response }
    $response | ConvertFrom-Json
}
$demo = Invoke-GuardPreview @{ op = 'demo'; index = 0 }
$card = Invoke-GuardPreview @{ op = 'handoff'; id = $demo.id }
Invoke-GuardPreview @{ op = 'verify'; id = $demo.id; card = $card }
```

Use UTF-8 for non-ASCII paths. The local review and preview can reveal filenames or text. Only the handoff and verification responses are designed to omit them.

| Operation | Arguments besides op |
| --- | --- |
| projects, history | None. Local examples or recent checkpoint IDs. |
| demo | index from 0 to 5. Creates a fresh fictional example. |
| start | root, files, scope, goal. Use relative forward-slash paths in files. scope is the subset approved for editing. The rest are watch-only. Goals are layout, pricing, content, access, storage, navigation or other. |
| review | id. Returns selection revision, rows and a plan when possible. |
| changes | id, revision, number. Returns before and after text. |
| seal | id, revision from the reviewed files. Stop all writers first. |
| handoff | id. Returns a summary of this local selection. |
| report | id, revision, result equal to pass or fail. Only after sealing. Do not infer test success from a recovery plan. |
| verify | id, card from the previous session. Rejects stale cards and extra keys. |
| preview | id, plan, number. Returns current and proposed file contents. |
| export | id, plan, selection. Each selection entry has a file number and one-based indexes into that row's parts. A fresh folder contains the selected output and manifest. |

Example selection for just the first independent edit of file 2.

```json
[{"number":2,"indexes":[1]}]
```

## Read-only integrations

Use `node handoff-check.mjs STORE ID CARD_FILE` as an explicit local preflight or optional hook. It exits 1 for a mismatch, a reported failure, unresolved scope, later changes or conflicts. Success alone does not authorize a merge or prove tests passed.

If you have the optional MCP SDK 1.32.3 installed, launch `node memory.mjs STORE ID` over stdio in a trusted client. The two tools read a card and compare an earlier card. Neither accepts a project location. Test locally with `node memory-test.mjs`. The source includes an optional SKILL.md. This preview leaves Git, skills and global MCP settings alone.

## New local operations in Desktop beta 1

workspace groups recent task metadata by a local project key. local returns selection details to the operator. Both can expose paths and task names. Neither is an MCP tool. An optional title is allowed at start.

To pause, read local and submit the returned revision and card.binding plus done and next strings. Include id, op equal to pause, and a nonempty next step. These fields stay in local storage. New desktop notes use Windows current-user protection. The raw CLI notes are plain text. The journal retains up to 48 notes per checkpoint. Resume with op equal to resume, the same id and optionally an earlier note key. MATCH means that the saved content fingerprints, review state and recorded evidence match now. A STALE response can have zero changed files when the review state itself changed. Always inspect the current review. Do not run a command from a note.

For sharing, use only the handoff operation and verify the previous card via verify before continuing. The agent summary omits private journal entries, task titles, filenames and project paths. Share only with approved recipients. No check covers unselected files.
