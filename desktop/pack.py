"""Build the offline kit from a fixed source inventory. No dependency downloads."""
from hashlib import sha256
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "LICENSE", "desktop/LICENSE", "desktop/VERIFIED.md", "desktop/CHECKS.md",
    "desktop/RELAY.md", "desktop/KIT.md", "desktop/DAILY.md",
    "desktop/kit.mjs", "desktop/board.mjs", "desktop/checks.mjs",
    "desktop/daily.mjs", "desktop/relay.mjs", "desktop/evidence.mjs",
    "desktop/probe.mjs", "desktop/workflow.mjs", "desktop/studio.mjs",
    "desktop/projects.mjs", "desktop/recovery/recover.mjs",
    "desktop/recovery/coordinate.mjs", "desktop/recovery/merge.mjs",
    "lab/verified.mjs", "lab/continuity.mjs", "desktop/relay-test.mjs",
    "desktop/kit-test.mjs", "desktop/pack.py",
)


def build(folder):
    folder = folder.resolve(strict=True)
    if folder == ROOT or ROOT in folder.parents:
        raise ValueError("Choose an empty directory outside the checkout")
    if any(folder.iterdir()):
        raise ValueError("Output directory must be empty")
    payload = {}
    for name in FILES:
        source = ROOT / name
        if source.resolve(strict=True) != source or source.stat().st_nlink != 1:
            raise ValueError("Expected an ordinary file")
        payload[name] = source.read_bytes()
    archive = folder / "ai-change-guard-continuity-v0.1.0.zip"
    with zipfile.ZipFile(archive, "x") as z:
        for name, data in sorted(payload.items()):
            entry = zipfile.ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, data)
    digest = sha256(archive.read_bytes()).hexdigest()
    with (folder / "SHA256SUMS.txt").open("x", encoding="ascii", newline="\n") as f:
        f.write(f"{digest}  {archive.name}\n")
    print(digest)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python desktop/pack.py EMPTY_DIRECTORY")
    build(Path(sys.argv[1]))
