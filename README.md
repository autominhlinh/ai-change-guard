# AI Change Guard

An agent changed a checkout route. A teammate fixed the tax calculation in the same file a minute later. How do you undo just the route change?

**[Try recovery in your browser](https://autominhlinh.github.io/ai-change-guard/)** with a fictional checkout. Inspect the proposed copy and check that the tax edit survived. The original stays in place.

For your own files, **capture a checkpoint before the agent edits them**. Save open buffers first. If edits overlap, recovery can stop and ask for review. Keep a separate backup.

## Try it without an account

From this checkout, with Node.js 22 or newer, run the first command. No dependency install, network or model needed.

```sh
node recovery/start.mjs
node recovery/race.mjs
node recovery/safety.mjs
```

The first exercise preserves a later edit and refuses an overlapping change. The second starts competing writers. The third checks recovery decisions and process failures. All use disposable files.

## Pick a starting point

| Goal | Start here |
| --- | --- |
| Learn which edits to keep | [Keep or Undo?](https://autominhlinh.github.io/ai-change-guard/learn/) · [Agent workshop](https://autominhlinh.github.io/ai-change-guard/learn/workshop.html) |
| Try the stable tools | [Download 0.9.0](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.9.0) · [Two-file recovery](LAB.md) · [MCP setup](recovery/CLIENTS.md) |
| Work in an editor | [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=autominhlinh.ai-change-guard) · [Open VSX](https://open-vsx.org/extension/autominhlinh/ai-change-guard) |
| Resume after an interruption | [Practice a handoff](https://autominhlinh.github.io/ai-change-guard/continue/) · [Use the relay from source](desktop/RELAY.md) |
| Try the desktop interface | [Desktop Beta 2](https://autominhlinh.github.io/ai-change-guard/desktop/) · [Current source guide](desktop/README.md) |
| Evaluate an agent | [Workshop](WORKSHOP.md) · [Run 120 cases](lab/README.md) · [Report a technical result](https://github.com/autominhlinh/ai-change-guard/issues/new/choose) |

### Working from the current checkout

The [Continuity Kit](desktop/KIT.md), [desktop inbox](desktop/README.md) and [editor commands](editor/README.md) follow the source tree. Features described there can be newer than the downloads. [Rehearse a project handoff](desktop/PROJECT.md), [connect a local profile](PRACTICE.md) or [use Guard in daily work](desktop/DAILY.md).

### More examples

| If you want to… | Start here |
| --- | --- |
| Revert the route, keep the new button and a later tax edit | [Browser playground](https://autominhlinh.github.io/ai-change-guard/) |
| Capture edits around a trusted command or use MCP stdio | [Agent setup](AGENTS-GUIDE.md) |
| Select changes in a local editor | [VS Code Recovery Timeline](AGENTS-GUIDE.md#review-in-vs-code) |
| Review file scope, Git changes and CI policy | [Reference](REFERENCE.md) |
| Check what happened on real page copies | [Nine internal trials](PILOT.md) |

### What can go wrong?

You need a checkpoint **before** the edit. The tool cannot infer authorship when writers overlap. Save all buffers and coordinate writers. Edits that touch, overlap or have ambiguous alignment can block export. Review the new copy before applying anything. Omitted files are absent in the copy only.

Checkpoints, profiles and exports can contain sensitive plaintext. Use a private unsynced folder outside the project. Exclude credentials and personal records. Keep an independent backup. See [limits and safety](recovery/QUICKSTART.md).

## Development and provenance

This is the standalone development home of AI Change Guard, split from [Web Growth Guard examples at 6d4c4d9](https://github.com/autominhlinh/web-growth-guard-examples/tree/6d4c4d93d4a2eadd941dbad3f58ac6c949a5595f/change-guard). The [0.6.0 downloads](https://github.com/autominhlinh/web-growth-guard-examples/releases/tag/change-guard-v0.6.0) stay at their original URLs. The [0.7.0 release](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.7.0) introduced the Explorer timeline and reusable MCP profiles.

```sh
npm ci --ignore-scripts
npm run build
npm test
```

[Contribute a reproducible case](CONTRIBUTING.md) · [Release process](PUBLISHING.md) · [MIT license](LICENSE) · [Web Growth Guard for SEO](https://github.com/autominhlinh/web-growth-guard)
