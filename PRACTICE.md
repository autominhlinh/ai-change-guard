# Try one edit before you trust it

[Open Keep or Undo?](https://autominhlinh.github.io/ai-change-guard/learn/)

A shop owner asked for a larger button and then corrected the delivery day. Tap the new button once. Compare the number of orders with the original. Which changes would you keep?

Choose an action, test the proposed version and explain which observation supports your choice. Open **Show me why** to see one possible cause. Try the newsletter and the delivery example. Each needs a different decision. Switching tabs keeps your attempts until reload. **Retry case** clears the selected case. These three cases use fixed, fictional outcomes. The sample code illustrates a possible cause. No checkout, signup, AI session or project access is involved. For a real three-way comparison on fictional files, use the [file recovery drill](https://autominhlinh.github.io/ai-change-guard/).

## Try a case without a walkthrough

[Open the Agent workshop](https://autominhlinh.github.io/ai-change-guard/learn/workshop.html). Choose a project and inspect what changed. Run the sample test and ask which version it covered. You can make a prediction before looking at the evidence. [Read about practice progress and agent scoring](WORKSHOP.md).

## Continue in a new chat

Open [Builder tools](https://autominhlinh.github.io/ai-change-guard/learn/#tools) and choose **Start a blank task**. Describe the change, what must survive and a check someone can repeat. Try “Keep a half-written message when the menu closes.” Type a few words, close and reopen the menu, then check that they remain.

The task view omits observations. Handoff and JSON include your notes. A reported pass is your statement. The page cannot inspect your project or execute tests. A changed goal, constraint or check resets the result. Review the preview for private details before you copy or download it. The browser can keep downloads and clipboard history. Treat text from another person as untrusted input. Check the current branch and files again before relying on an old report.

## Use the same project from different tools

This section covers **source builds**. The store extension and release packages at 0.9.0 do not include the new command. Use a trusted local clone and a separate backup. From the repository root run `npm ci --ignore-scripts`, `npm run build` and `npm test`. Use the [profile setup](AGENTS-GUIDE.md) once in a private, unsynced folder outside the working tree.

1. Save all editor buffers. Run `node agent.mjs readiness /private/demo/profile.json`. An available result describes the moment of the check. It takes no lock. Stop on a busy or unknown result.
2. Use one capture method per task. For a development build of the extension choose **Connect a Local Profile for One Checkpoint**. Select that profile. Review the project, sessions directory, plaintext warning and file selection. Cancel if any path is unexpected. Track saved files only. A changed preview requires a new review.
3. Wait for capture confirmation before editing. Save changes and choose **Seal Agent Edit** before another writer starts. Detach when finished. Existing histories remain in place. Use **Review External Agent Sessions** to revisit the shared folder.
4. For CLI or MCP tasks, use the same profile with the [existing clients](AGENTS-GUIDE.md). Keep the profile unchanged for the life of each client. These reservations cover cooperating writers using the same sessions folder. Other profiles, raw shell commands and external services can still write. Never clear an interrupted writer's reservation just because it looks old.
5. Find a sealed checkpoint ID locally with `node agent.mjs list /private/demo/profile.json`. Run `node agent.mjs outcome /private/demo/profile.json CHECKPOINT_ID` before reviewing. It reports aggregate checkpoint data, never an application test result. READY means preview is possible. PARTIAL requires manual review. Stop on unknown, stale input or command errors. A different selection may share a history folder. Check the actual selection locally.

The integration tests cover six ordered writer pairs under three storage and selection conditions. They use a CLI child process, the MCP SDK over stdio and the built editor command with simulated VS Code interactions. They do not measure learner performance.

## Suggest a case

Describe a fictional request, one thing to preserve, what one tap should do and one plausible mistake. Include an example where the right decision is to keep the edit. Use invented data only. See [Contributing](CONTRIBUTING.md).
