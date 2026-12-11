"""Download every file listed in a manifest from a served site and compare SHA-256.

Usage: python3 scripts/verify-served.py https://HOST/PATH/            (reads PATH/build-manifest.json)
       python3 scripts/verify-served.py https://HOST/PATH/ rollback-manifest.json
       python3 scripts/verify-served.py https://HOST/PATH/ ../live-v10/rollback-manifest.json   (local manifest)
Read-only: GET requests only, no cache. Exit 1 on any mismatch or download failure.
"""
import hashlib
import json
import pathlib
import sys
import urllib.parse
import urllib.request

base = sys.argv[1].rstrip("/") + "/"
name = sys.argv[2] if len(sys.argv) > 2 else "build-manifest.json"

def get(path):
    url = urllib.parse.urljoin(base, urllib.parse.quote(path))
    request = urllib.request.Request(url, headers={"Cache-Control": "no-cache", "User-Agent": "ferro-verify"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()

local = pathlib.Path(name)
manifest = json.loads(local.read_bytes() if local.is_file() else get(name))
bad = 0
for path, expected in sorted(manifest["sha256"].items()):
    try:
        actual = hashlib.sha256(get(path)).hexdigest()
    except Exception as error:  # noqa: BLE001
        print(f"FAIL  {path}: {error}")
        bad += 1
        continue
    if actual != expected:
        print(f"DIFF  {path}")
        bad += 1
digest = hashlib.sha256(json.dumps(manifest["sha256"], sort_keys=True).encode()).hexdigest()
print(f"{name}: source={manifest['source']} build={manifest.get('build', manifest.get('variant'))} "
      f"files={len(manifest['sha256'])} digest={digest} -> {'OK' if not bad else f'{bad} FALHA(S)'}")
sys.exit(1 if bad else 0)
