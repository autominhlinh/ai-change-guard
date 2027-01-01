# Undo a route change between two pi-rewind checkpoints

You wanted a better button label. The agent also changed the checkout route. Later, someone corrected the tax. A copy of the whole earlier file would lose both useful changes.

## Try the disposable example

Use Node 24 with Git and the [pi-rewind v0.5.1 source](https://github.com/arpagon/pi-rewind/tree/07ce42e3f4411e809ebc224a38694f4d42e86e5d) in a separate trusted directory. The test checks the SHA-256 of the unmodified LF version of `src/core.ts` before loading it. It creates checkpoints in a temporary Git repository. It needs no Pi installation.

```sh
GIT_AUTHOR_NAME=Practice GIT_AUTHOR_EMAIL=practice@example.invalid \
GIT_COMMITTER_NAME=Practice GIT_COMMITTER_EMAIL=practice@example.invalid \
node recovery/pi-test.mjs "$PI/src/core.ts"
```

The test exports a copy with `/checkout`, `Pay now` and `0.08`. The original still says `/pay`. It also tries a later edit to the same route, a staged change and checkpoints from different sessions.

## Review a single file

Work in a trusted local checkout. Stop other writers, keep a backup and inspect the two snapshots locally. The bridge reads the short names under `refs/pi-checkpoints/`. Pick two turn or resume checkpoints in increasing turn order within one session, on the current branch and HEAD. Use an absolute project path and one tracked relative file path.

```sh
node recovery/pi-bridge.mjs preview "$REPO" "$FIRST" "$LAST" cart.js
```

READY gives you line numbers, counts and a proof. Inspect the actual lines in your editor before choosing a part. For the disposable example only, the route is part 1. UNCHANGED means there is nothing to export. A conflict exits 1. An unsupported or stale request exits 2. Stop and check the inputs before trying again.

```sh
node recovery/pi-bridge.mjs export "$REPO" "$FIRST" "$LAST" cart.js "$PROOF" "$EMPTY_OUTPUT_PARENT" 1
```

Use the exact preview proof and an existing private output directory outside your repositories. Compare the exported copy with the working file. Keep proofs, paths and copies local. Discard incomplete output if an error occurs. The command never applies the copy to the source file.

Use regular UTF-8 text files up to 512 KiB and 1,600 lines. The bridge rejects skipped large-file snapshots, ambiguous overlaps and changes to the selected file or its index entry since preview. It cannot infer authorship, lock out writers or guarantee the checkout stays unchanged after verification. Git and a saved draft are enough if you prefer to select lines by hand.
