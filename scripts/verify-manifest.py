"""Check a package directory against its build-manifest.json or rollback-manifest.json.

Fails on any missing file, hash mismatch or unlisted file (manifests, .git/ and .nojekyll excluded).
Usage: python3 scripts/verify-manifest.py PACKAGE_DIR
"""
import hashlib
import json
import pathlib
import sys

package = pathlib.Path(sys.argv[1])
names = [n for n in ("build-manifest.json", "rollback-manifest.json") if (package / n).exists()]
if len(names) != 1:
    raise SystemExit("expected exactly one manifest")
manifest = json.loads((package / names[0]).read_text(encoding="utf-8"))
expected = manifest["sha256"]
found = {
    p.relative_to(package).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
    for p in package.rglob("*")
    if p.is_file() and p.name not in ("build-manifest.json", "rollback-manifest.json", ".nojekyll")
    and ".git" not in p.relative_to(package).parts
}
missing = sorted(set(expected) - set(found))
extra = sorted(set(found) - set(expected))
wrong = sorted(n for n in set(expected) & set(found) if expected[n] != found[n])
for label, items in (("missing", missing), ("unlisted", extra), ("mismatch", wrong)):
    for item in items:
        print(f"{label}: {item}")
digest = hashlib.sha256(json.dumps(expected, sort_keys=True).encode()).hexdigest()
print(f"{names[0]} source={manifest['source'][:7]} files={len(expected)} digest={digest}")
sys.exit(1 if missing or extra or wrong else 0)
