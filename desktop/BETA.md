# Desktop beta 2

Rehearse [one coding task](PROJECT.md), compare the working file with a separate recovery copy and return to a saved note after closing the app. Windows desktop notes use the current user profile. File contents, titles, earlier notes and raw CLI notes remain in plain text. Keep a private backup.

Use the same Windows profile to reopen a protected note. Older desktop versions cannot read protected entries. Avoid switching builds on the same live store. The CLI and reproducible test fixtures run separately. No bundled third-party binaries are included in the source kit.

Desktop source requires Windows x64, Python 3.12, PySide6 6.11.2 and Node 22 or later on PATH. Run python desktop.py. Desktop on macOS and Linux has not been tested. Project workflow and Node tests do not require Qt.
