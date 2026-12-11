"""Rebuild the previously published V1.0 tree and its safe rollback variant.

exact: every tracked file of SOURCE, byte for byte (what GitHub Pages served from main).
safe:  the same tree with js/firebase.js replaced by a stub that leaves the leaderboard
       unavailable, so the legacy client cannot publish results or likes. index.html is
       kept byte for byte; game.js already guards every leaderboard call on __lb.ready.
"""
import argparse
import hashlib
import json
import pathlib
import re
import subprocess

STUB = (
    "// Rollback seguro: placar legado desativado. Nenhuma leitura ou escrita no Firestore.\n"
    "window.__lb = { ready:false };\n"
)

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("destination", type=pathlib.Path)
parser.add_argument("--source", required=True, help="Full SHA of the published commit")
parser.add_argument("--variant", choices=("exact", "safe"), required=True)
args = parser.parse_args()
if not re.fullmatch(r"[a-f0-9]{40}", args.source):
    parser.error("--source must be a full commit SHA")

root = pathlib.Path(__file__).resolve().parents[1]
git = lambda *a: subprocess.check_output(["git", *a], cwd=root)
tree = git("rev-parse", f"{args.source}^{{tree}}").decode().strip()
paths = git("ls-tree", "-rz", "--name-only", args.source).decode().strip("\0").split("\0")
args.destination.mkdir(parents=True, exist_ok=True)
hashes = {}
replaced = []
for name in sorted(paths):
    data = git("show", f"{args.source}:{name}")
    if args.variant == "safe" and name == "js/firebase.js":
        data = STUB.encode("utf-8")
        replaced.append(name)
    out = args.destination / name
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    hashes[name] = hashlib.sha256(data).hexdigest()

if args.variant == "safe" and replaced != ["js/firebase.js"]:
    raise SystemExit("Expected js/firebase.js in the source tree")

manifest = {
    "source": args.source,
    "sourceTree": tree,
    "variant": args.variant,
    "transformations": (
        ["Copy every tracked file of the source commit without altering bytes."]
        + (["Replace js/firebase.js with a stub: window.__lb = { ready:false }."] if replaced else [])
    ),
    "sha256": hashes,
}
(args.destination / "rollback-manifest.json").write_text(
    json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
)
print(f"{args.variant}: {len(hashes)} files from {args.source[:7]} (tree {tree[:7]})")
