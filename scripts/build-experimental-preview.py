"""Package the tracked experimental entry point and record the script load plan."""
import argparse
import hashlib
import json
import pathlib
import re
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("destination", type=pathlib.Path, help="Empty or existing static output directory")
parser.add_argument("--source-tree", help="Verified remote tree for an equivalent checkout without the source commit")
parser.add_argument("--candidate", action="store_true", help="Build isolated RC rehearsal without URL flags")
parser.add_argument("--source", required=True, help="Full SHA of the published source commit")
args = parser.parse_args()
if not re.fullmatch(r"[a-f0-9]{40}", args.source):
    parser.error("--source must be a full commit SHA")

root = pathlib.Path(__file__).resolve().parents[1]
args.destination.mkdir(parents=True, exist_ok=True)
tree = subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"], cwd=root, text=True).strip()
source_tree = subprocess.run(
    ["git", "rev-parse", "--verify", f"{args.source}^{{tree}}"],
    cwd=root, capture_output=True, text=True,
)
if (source_tree.stdout.strip() if source_tree.returncode == 0 else args.source_tree) != tree:
    parser.error("source commit must resolve to the checkout tree or supply its verified --source-tree")

paths = subprocess.check_output(
    ["git", "ls-tree", "-rz", "--name-only", "HEAD", "--", "index.html", "version.json", "css", "js", "assets"],
    cwd=root,
).decode().strip("\0").split("\0")
hashes = {}
for name in sorted(paths):
    if name == "js/firebase.js":
        continue
    data = subprocess.check_output(["git", "show", f"HEAD:{name}"], cwd=root)
    file = args.destination / name
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(data)
    hashes[name] = hashlib.sha256(data).hexdigest()

# The preview can be rebuilt over a previous candidate.
(args.destination / "js/firebase.js").unlink(missing_ok=True)

def read(name):
    return (args.destination / name).read_text(encoding="utf-8")

def modules(name):
    return re.findall(r"\['[^']+',\s*'(js/[^']+)'\]", read(name))

html = read("index.html")
candidate_html, replacements = re.subn(
    r'(?=<script src="\./js/game\.js\?)',
    '<script>window.FerroDistribution = "candidate";</script>\n',
    html,
)
if replacements != 1:
    raise SystemExit("Expected exactly one game entry point")
candidate_entry = "index.html" if args.candidate else "candidate.html"
data = candidate_html.encode("utf-8")
(args.destination / candidate_entry).write_bytes(data)
hashes[candidate_entry] = hashlib.sha256(data).hexdigest()
if args.candidate:
    (args.destination / "candidate.html").unlink(missing_ok=True)
build = re.search(r"const EXPERIMENTAL_BUILD = '([^']+)'", read("js/game.js")).group(1)
manifest = {
    "source": args.source,
    "sourceTree": tree,
    "build": build,
    "distribution": "candidate" if args.candidate else "experimental",
    "candidateEntry": candidate_entry,
    "scripts": {
        "htmlOrder": re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html),
        "dynamicExecutionOrder": [
            *modules("js/camera-controls.js"),
            *modules("js/gameplay-polish.js"),
            *re.findall(r"\.src\s*=\s*'(js/[^']+)'", read("js/qa-patchnotes.js")),
        ],
        "note": "HTML async analytics and remote dependency completion can vary. The arena path appears in both loaders and guards initialization.",
    },
    "transformations": [
        "Copy tracked index.html, version.json, css, js and assets from HEAD without altering bytes.",
        "Exclude preview-v1 and the official Firebase connector from publication.",
        "Generate this manifest. Hosting configuration belongs to the preview repository.",
        f"Enable the isolated candidate profile in {candidate_entry}.",
    ],
    "sha256": hashes,
}
(args.destination / "build-manifest.json").write_text(
    json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
)
