# Undo the route change, keep the tax fix

A script changed the checkout route and button label. Someone corrected the tax rate after it ran. In a second file, the script and the later writer touched the same setting. Which changes can you safely put in a review copy?

[Try the checkout in your browser](https://autominhlinh.github.io/ai-change-guard/) or run the following in a reviewed source checkout with Node.js 22 or later.

```sh
node lab/drill.mjs
```

Look for `/checkout`, `Pay now` and `0.08`. The exercise checks both inputs, exports only the route reversal and removes its own temporary directory. It needs no account, dependencies or model. The [0.9.0 portable ZIP](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.9.0) includes the exercise, task board, tests and optional practice plugin. Verify SHA256SUMS before extracting.

## Protect a foreground task

Start with a disposable copy. Save your files. Make an independent backup. Choose only non-sensitive files. Checkpoints include plaintext and persist until you remove them yourself. Keep the private directory outside Git, cloud sync and the project. Use one private directory per project and share that same sessions directory across cooperating writers.

In these examples substitute your own absolute paths, including the native executable. The private directory must already exist. Run the commands from your reviewed Guard checkout.

```sh
node agent.mjs init /private/shop/profile.json /work/shop cart.js config.js
node agent.mjs check /private/shop/profile.json
node agent.mjs protect /private/shop/profile.json script 17 -- /absolute/path/to/node /tools/reviewed-edit.cjs
node agent.mjs board /private/shop/profile.json
node agent.mjs board /private/shop/profile.json --html
```

The last command writes an offline summary inside the private sessions directory. Open the reported HTML file there. The JSON board includes local session IDs for the next step. Keep both private. Writer labels are operator choices (`codex`, `claude`, `copilot`, `script`, `human`), followed by a task number from 1 to 9999. Labels cannot authenticate the writer. Unlabelled sessions show as unknown. Older sessions and external edits can affect today's results.

**Before launching a real agent** inspect its permissions and arguments. A trusted native Codex or Claude CLI can take the place of the example command if the whole task runs in the foreground. Do not use an editor launcher, shell shim, long-running session or background writer. The 30-minute timeout is a last resort. The child runs with your privileges and inherits your streams. Do not paste its output into a public report. For interactive work use the [MCP or editor workflow](AGENTS-GUIDE.md) instead. Use one capture method for each edit.

Only selected files are captured. Use the separate [scope review](REFERENCE.md) for out-of-scope changes. Treat missing coverage, a failed preflight or an interrupted run as a reason to stop. Exit 3 before launch indicates contention. Exit 2 can indicate a failed capture or seal. A sealed child's nonzero exit is also propagated, so read the status. A failed task can still have a valid checkpoint. Never clear an open reservation while any writer might still be active.

## Review, then export

Use a READY or PARTIAL session ID from the JSON board. Replace the placeholders and use an unused private destination outside the workspace and checkpoint.

```sh
node agent.mjs review /private/shop/profile.json SESSION_ID
node agent.mjs export /private/shop/profile.json SESSION_ID PLAN /private/review17 1.1
```

Here `1.1` means the first part of the first selected file **in this specific preview**. Inspect the proposed changes first. A later edit even to a skipped file invalidates the plan. Never copy the whole export over your project. Test the recovered parts together. A clean text merge can still break behavior.

## Try it in VS Code

Install AI Change Guard 0.9.0 from the [Marketplace](https://marketplace.visualstudio.com/items?itemName=autominhlinh.ai-change-guard) or the release VSIX. Alternatively, for the development build, use a reviewed source checkout, run `npm ci --ignore-scripts` and `npm run build`, then launch an Extension Development Host with `code --extensionDevelopmentPath=/absolute/path/to/ai-change-guard/editor /path/to/disposable-folder`. Open a trusted local folder and save any dirty buffers. Run **AI Change Guard: Practice Recovery on a Sample Checkout** and pick just the route. The read-only comparison uses fictional files. Use **Review External Agent Sessions** for trusted CLI sessions.

## Optional Codex practice plugin

The [repo catalog](.agents/plugins/marketplace.json) contains one instructional skill. Inspect it first. With a compatible Codex CLI in a disposable profile, add the reviewed local checkout and install the skill.

```sh
codex plugin marketplace add /absolute/path/to/ai-change-guard
codex plugin add guard-practice@guard-lab
codex plugin list
```

These commands modify the chosen Codex profile. The skill has no MCP connection or background hooks. Ask it to walk through the disposable drill. It cannot recover work that predates a capture.

## What was tested

The Codex CLI 0.146.0 app server called the local MCP tools in an ephemeral thread on Windows. The second cooperating writer exited 3 before editing. A scripted writer changed two files. After sealing, a later edit was independent in the first file and overlapped in the second. The server returned PARTIAL. The export matched the expected first file and excluded the second. No model generated the edits. Claude and Copilot labels alone do not establish client compatibility.

[Run the recovery benchmark](lab/README.md) · [Report a synthetic case](https://github.com/autominhlinh/ai-change-guard/issues/new?template=trial.yml)

## Three ways to get the route back

In the [checkout sample](docs/sample.mjs), start with a draft, let the script change the route and label, then change the tax rate. In the second trial, also replace the route with `/cart` after the script finishes. The second trial needs a decision from the later writer.

| Method | Later tax edit | Later tax and route edits |
| --- | --- | --- |
| Git with the saved draft in the index | Splitting the patch and choosing the route restored `/checkout` and kept the label and tax. | Selecting the route again replaced the later `/cart`. Git applied the selection as requested. |
| VS Code Local History | The earlier draft supplied the old line. Restoring the whole draft would also lose the label and tax. | The earlier line was available. Someone must decide whether the later route should stay. |
| Guard with a checkpoint before the edit and a seal afterwards | Selecting the route produced a separate copy with the expected label and tax. | Preview returned `CONFLICT`. No copy was written. |

Use Git when the index already has the version you want and you can identify the hunk. If you missed the checkpoint, look for the saved version in your editor. Guard needs both boundaries to tell that the route changed twice. It cannot tell which author was right.

### Repeat the comparison

Use separate disposable directories. From the repository root, print both cases with `node --input-type=module -e "import {sample} from './docs/sample.mjs'; console.log(sample(), sample(true))"`.

1. In an empty Git repository, put the draft in `cart.js` and run `git add cart.js`. Write the scripted and current contents in turn. Run `git restore -p -- cart.js`, split the hunk, accept only the route and inspect the file. This changes the working copy.
2. In VS Code, save each state separately and compare them in [Local History](https://code.visualstudio.com/updates/v1_66#_local-history). Check that a draft entry actually exists before relying on it.
3. In a fresh folder, [capture and seal the edit](recovery/QUICKSTART.md#manual-boundaries-and-review) around the scripted change. Write the current contents, inspect the plan and export only the route if offered. Compare the result with the draft and the current file. Leave the original untouched.

On 30 December 2026 the maintainer ran scripted tests with AI assistance on Windows using Git 2.55.0, VS Code 1.151.1 and Node 24.18.0. Git received scripted choices. The editor trial used a temporary profile, distinct draft markers and a zero merge window. A first save was missing in one cold run. After a warm-up save we found all three versions for each file. We inspected saved bytes and composed the proposed line in memory. We did not test the Timeline restore button. Guard used the local recovery API in this tree. These observations measure behavior on two examples, not recovery rates or human effort.

## Working from source

[Keep or Undo?](https://autominhlinh.github.io/ai-change-guard/learn/) and the [agent workshop](WORKSHOP.md) use fictional tasks. For interrupted work, try the [handoff exercise](https://autominhlinh.github.io/ai-change-guard/continue/) or see the [Continuity Kit](desktop/KIT.md), [desktop](desktop/README.md) and [editor commands](editor/README.md). Source features can be newer than the [0.9.0 packages](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.9.0).

[Saved page trials](PILOT.md) document internal exercises. The standalone code came from [Web Growth Guard examples](https://github.com/autominhlinh/web-growth-guard-examples/tree/6d4c4d93d4a2eadd941dbad3f58ac6c949a5595f/change-guard), where the [older downloads](https://github.com/autominhlinh/web-growth-guard-examples/releases/tag/change-guard-v0.6.0) remain available.
