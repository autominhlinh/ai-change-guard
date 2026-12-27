# AI Change Guard

**Undo an agent's unwanted edit without losing your unfinished work.** Capture selected files before editing, seal the result, then preview a separate recovery copy. Your working files stay in place during review.

**Lost the chat halfway through an edit?** [Practice a handoff](https://autominhlinh.github.io/ai-change-guard/continue/) with a fictional coffee order. For your own local copy, open the [desktop inbox](desktop/README.md) or [VS Code commands](editor/README.md) from source. The existing downloads are unchanged.

[Set up the Agent Continuity Kit](desktop/KIT.md) | [Try Desktop Beta 2](https://autominhlinh.github.io/ai-change-guard/desktop/) | [Rehearse a project handoff](desktop/PROJECT.md) | [Guard in daily work](desktop/DAILY.md) | [Resume an interrupted task](desktop/RELAY.md)

[Play Keep or Undo?](https://autominhlinh.github.io/ai-change-guard/learn/) · [Try the Agent workshop](https://autominhlinh.github.io/ai-change-guard/learn/workshop.html) · [Evaluate an agent](WORKSHOP.md) · [Write a handoff](https://autominhlinh.github.io/ai-change-guard/learn/#tools) · [Connect a local profile from source](PRACTICE.md)

[Try the interactive recovery demo](https://autominhlinh.github.io/ai-change-guard/) · [Connect a coding agent](AGENTS-GUIDE.md) · [Report a technical result](https://github.com/autominhlinh/ai-change-guard/issues/new/choose)

**New in 0.9.0** · [Practice a two-file recovery](LAB.md) in VS Code or the portable ZIP. Run a trusted foreground task with a checkpoint and review its results on a local task board. [Test your own adapter on 120 cases](lab/README.md).

[Download 0.9.0](https://github.com/autominhlinh/ai-change-guard/releases/tag/v0.9.0) · [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=autominhlinh.ai-change-guard) · [Open VSX](https://open-vsx.org/extension/autominhlinh/ai-change-guard) · [MCP setup](recovery/CLIENTS.md)

## Try it without an account

From this checkout, with Node.js 22 or newer, run the first command. No dependency install, network or model needed.

```sh
node recovery/start.mjs
node recovery/race.mjs
node recovery/safety.mjs
```

The first exercise preserves a later edit and refuses an overlapping change. The second starts competing writers. The third checks recovery decisions and process failures. All use disposable files.

## Which path fits?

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

[Contribute a reproducible case](CONTRIBUTING.md) · [MIT license](LICENSE) · [Web Growth Guard for SEO](https://github.com/autominhlinh/web-growth-guard)
