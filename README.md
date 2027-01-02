# AI Change Guard

An agent changed `/checkout` to `/pay` and improved the button label. A teammate fixed the tax rate later. You want the old route and both improvements.

**[Try the checkout in your browser](https://autominhlinh.github.io/ai-change-guard/)**. Pick just the route. Look for `/checkout`, `Pay now` and `0.08` together in the preview.

**Did the session end mid-edit?** [Try Safe Resume](https://autominhlinh.github.io/ai-change-guard/resume.html). Change the tax after preview, then [run the two-session rehearsal](lab/RESUME.md) with `node lab/resume.mjs` from main.

**Which checks really ran?** [Try the offline Continuity Kit](desktop/VERIFIED.md). Run `node lab/verified.mjs` from main. The checkout script parses, but the route is wrong. Pass the job to a second agent and see what needs checking again.

**Out of quota during a test?** [Hand off the remaining checks](desktop/CHECKS.md). Run `node lab/continuity.mjs` from main. One check survives the switch, one needs a retry and the old writer cannot report a late result.

**Using pi-rewind?** [Preview a single file between two checkpoints](recovery/PI.md) and export just the route to a separate copy.

## Try it from source

With Node.js 22 or newer, run the exercise from this checkout. It needs no account, package install or model.

```sh
node lab/drill.mjs
```

Expect `RECOVERED`. The exercise exports a separate copy of the cart and leaves out a second file where two edits overlap. It checks both originals before removing its temporary folder.

## Should I use this on my files?

**Already made the edit?** Check your Git diff or editor history first. Guard needs a checkpoint taken **before** the change. [See the same edit in Git, VS Code and Guard](LAB.md#three-ways-to-get-the-route-back).

**About to start?** Save your buffers, stop other writers and keep a backup. [Choose the files and capture the edit](recovery/QUICKSTART.md). Review the exported copy before applying anything. Guard cannot identify the author of overlapping changes.

Checkpoints and exports contain plaintext. Keep them in a private, unsynced directory outside your project. Exclude credentials and personal records.

[Download 0.9.0](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.9.0) · [Editor and agent setup](AGENTS-GUIDE.md) · [Resume a session from source](desktop/RELAY.md) · [More workflows](REFERENCE.md)

## Development

The [source guide](LAB.md#working-from-source) distinguishes current features from released downloads. To build and test this checkout, run

```sh
npm ci --ignore-scripts
npm run build
npm test
```

[Contribute a case](CONTRIBUTING.md) · [Release process](PUBLISHING.md) · [MIT](LICENSE)
