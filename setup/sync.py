#!/usr/bin/env python3
"""Rebuild the plugin and re-apply the Stream Deck pages with the last saved settings.

Started by the "Actualizar" key. Runs detached because Stream Deck (and the plugin)
must be closed while the profile is rewritten. Output goes to local_dont_share/sync.log.
"""
import fcntl
import uuid
import zipfile
import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT.parent / "local_dont_share"
APP = "Elgato Stream Deck"
PROFILES = Path.home() / "Library/Application Support/com.elgato.StreamDeck/ProfilesV3"
PLUGIN_ID = "com.community.openbot-agents"


def refresh_folder_profiles(log):
    """Stream Deck installs a plugin's bundled folder profiles only once (and asks
    the user to confirm). Rewrite the keys of the installed copies in place, so new
    agents appear without that prompt. Folders never opened are installed later."""
    plugin = PRIVATE / f"{PLUGIN_ID}.sdPlugin"
    version = json.loads((plugin / "manifest.json").read_text())["Version"]
    for manifest in PROFILES.glob("*.sdProfile/manifest.json"):
        try:
            info = json.loads(manifest.read_text())
        except (OSError, ValueError):
            continue
        bundle = plugin / f"{info.get('PreconfiguredName')}.streamDeckProfile"
        if info.get("InstalledByPluginUUID") != PLUGIN_ID or not bundle.is_file():
            continue
        with zipfile.ZipFile(bundle) as archive:
            name = next(n for n in archive.namelist() if n.endswith(".sdProfile/manifest.json"))
            actions = json.loads(archive.read(name))["Actions"]
        page = manifest.parent / "Profiles" / info["Pages"]["Current"].upper() / "manifest.json"
        if not page.is_file():
            continue
        data = json.loads(page.read_text())
        data["Controllers"][0]["Actions"] = {
            key: {"ActionID": str(uuid.uuid4()), "LinkedTitle": False, "Name": a["Name"],
                  "Plugin": {"Name": "OpenBot · Agentes", "UUID": PLUGIN_ID, "Version": version},
                  "Resources": None, "Settings": a["Settings"], "State": 0,
                  "States": [{"ShowTitle": False, "TitleAlignment": "bottom", "TitleColor": "#ffffff"}],
                  "UUID": a["UUID"]}
            for key, a in actions.items()}
        page.write_text(json.dumps(data, ensure_ascii=False))
        print(f"Carpeta actualizada: {info.get('Name')}", file=log)


def main():
    PRIVATE.mkdir(exist_ok=True)
    log = open(PRIVATE / "sync.log", "w")
    lock = open(PRIVATE / "sync.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print("Ya hay una actualización en curso", file=log)
        return 1
    env = dict(os.environ, PATH=os.pathsep.join(["/opt/homebrew/bin", "/usr/local/bin", os.environ.get("PATH", "/usr/bin:/bin")]))
    run = lambda *args: subprocess.run(args, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT, check=True)
    try:
        installation = json.loads((PRIVATE / "installation.json").read_text())
        run("node", "setup/install.mjs")
        subprocess.run(["osascript", "-e", f'quit app "{APP}"'], stdout=log, stderr=subprocess.STDOUT)
        for _ in range(30):
            if subprocess.run(["pgrep", "-x", "Stream Deck"], stdout=subprocess.DEVNULL).returncode:
                break
            time.sleep(1)
        refresh_folder_profiles(log)
        args = ["--profile", installation["profile"], "--controls-page", str(installation["controlsPage"]),
                "--agents-page", str(installation["agentsPage"])]
        for channel_id in installation.get("channelIds", []):
            args += ["--channel-id", channel_id]
        config = json.loads((PRIVATE / "com.community.openbot-agents.sdPlugin" / "config.json").read_text())
        if config.get("folders"):
            args.append("--folders")
        run(sys.executable, "-B", "setup/configure.py", *args)
        print("Actualización completada", file=log)
        return 0
    except Exception as error:
        print(f"Error: {error}", file=log)
        return 1
    finally:
        subprocess.run(["open", "-a", APP])


if __name__ == "__main__":
    sys.exit(main())
