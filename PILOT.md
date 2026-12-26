# Recovery on three saved pages

We ran a local maintenance exercise on two language variants of one site and a saved public sample from another project. We used isolated HTML copies and scripted edits. This measures engine behavior, not independent adoption, model accuracy or human completion time.

| Scenario | Expected result | Observed |
| --- | --- | --- |
| Undo a title edit while preserving a pre-existing draft | Exact draft in a separate copy | 3 of 3 |
| Undo the title edit after adding an independent footer | Draft and later footer in the copy | 3 of 3 |
| Change the same title again after sealing | Conflict, no export directory | 3 of 3 |

Each trial compared the working file after review with its pre-review contents. All nine were unchanged. The original three inputs matched their initial checksums. Individual local trials took 11–20 ms from draft write through verification. These small timings exclude startup, human review and agent execution.

## Repeat with fictional content

Start with a saved HTML file containing a title and several body lines. Add a draft comment above it. Capture, prepend a word inside the title, then seal. Preview before and after appending a footer. Finally change the same word inside the title and preview again. Use separate fresh sessions for independent trials. Confirm each exported file byte for byte and check the source after each attempt.

**Boundary:** adjacent edits can also be refused. An unchanged file or a successful export says nothing about the semantic correctness of the code. Run your project's tests before adopting a result. No source snapshots or private paths are included here.
