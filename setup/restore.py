"""Restore only pages changed by the latest installation; preview by default."""
import argparse
import json
from pathlib import Path
import subprocess
import shutil
import datetime

private = Path(__file__).resolve().parents[2] / "local_dont_share"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()
report = json.loads((private / "installation.json").read_text())
profile, backup = Path(report["profile"]), Path(report["backup"])
paths = [Path(p) for p in report["changed"]]
if any(p.is_absolute() or ".." in p.parts or len(p.parts) != 3 or p.parts[0] != "Profiles" or p.name != "manifest.json" for p in paths):
    raise SystemExit("Invalid backup record; nothing was changed.")
for path in paths:
    if not (backup / path).is_file() or not (profile / path).is_file():
        raise SystemExit("A backup or destination page is missing; nothing was changed.")
    print(f"Restore: {path}")
for page_id in report.get("folders", []):
    print(f"Remove folder page: Profiles/{page_id.upper()}")
if not args.apply:
    raise SystemExit("Preview only. Quit Stream Deck and repeat with --apply to restore these pages.")
if subprocess.run(["/usr/bin/pgrep", "-x", "Stream Deck"], capture_output=True).returncode == 0:
    raise SystemExit("Quit Stream Deck before restoring its pages.")
safety = private / "backups" / datetime.datetime.now().strftime("%Y%m%d-%H%M%S-before-restore")
for path in paths:
    (safety / path).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(profile / path, safety / path)
    shutil.copy2(backup / path, profile / path)
for page_id in report.get("folders", []):
    folder_dir = profile / "Profiles" / page_id.upper()
    if folder_dir.is_dir():
        shutil.copytree(folder_dir, safety / "Profiles" / page_id.upper())
        shutil.rmtree(folder_dir)
print("Restored target pages; a safety copy was saved first.")
