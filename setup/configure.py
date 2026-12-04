"""Configure existing 5x3 Stream Deck pages without replacing unrelated actions."""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import uuid

PACKAGE = Path(__file__).resolve().parents[1]
PRIVATE = PACKAGE.parent / "local_dont_share"
PLUGIN_ID = "com.community.openbot-agents"
NAVIGATION = {"com.elgato.streamdeck.page.previous", "com.elgato.streamdeck.page.next"}


def action(kind, title, **settings):
    return {"ActionID": str(uuid.uuid4()), "LinkedTitle": True, "Name": title,
            "Plugin": {"Name": "OpenBot · Agentes", "UUID": PLUGIN_ID, "Version": "0.1.0.0"},
            "Resources": None, "Settings": {"kind": kind, **settings}, "State": 0,
            "States": [{"Title": "", "ShowTitle": False}], "UUID": PLUGIN_ID + "." + kind}


def fingerprints(root):
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob("*") if p.is_file()}


def configure(profile, controls_page, agents_page, channel_ids, replace_plugin_id=None):
    if subprocess.run(["/usr/bin/pgrep", "-x", "Stream Deck"], capture_output=True).returncode == 0:
        raise SystemExit("Quit Stream Deck before changing its profile.")
    if controls_page == agents_page or min(controls_page, agents_page) < 1:
        raise SystemExit("Choose two different existing pages, numbered from 1.")
    manifest = json.loads((profile / "manifest.json").read_text())
    ids = manifest["Pages"]["Pages"]
    if max(controls_page, agents_page) > len(ids):
        raise SystemExit("The profile does not have the requested pages. Add them in Stream Deck first.")
    paths = [profile / "Profiles" / ids[i - 1].upper() / "manifest.json"
             for i in [controls_page, agents_page]]
    pages = [json.loads(p.read_text()) for p in paths]
    for page in pages:
        controllers = page.get("Controllers", [])
        if len(controllers) != 1 or controllers[0]["Type"] != "Keypad":
            raise SystemExit("This installer supports one 5x3 keypad controller per page.")
        for coordinate, item in (controllers[0].get("Actions") or {}).items():
            if item["UUID"] not in NAVIGATION and not item["UUID"].startswith(PLUGIN_ID + ".") and not (replace_plugin_id and item["UUID"].startswith(replace_plugin_id + ".")):
                raise SystemExit("An unrelated action occupies a target page; nothing was changed.")
            x, y = map(int, coordinate.split(","))
            if not (0 <= x < 5 and 0 <= y < 3):
                raise SystemExit("The target page is not a 5x3 layout.")
    config = json.loads((PRIVATE / (PLUGIN_ID + ".sdPlugin") / "config.json").read_text())
    available = {c["id"]: c for c in config["channels"]}
    existing = pages[0]["Controllers"][0].get("Actions") or {}
    if channel_ids is None:
        channel_ids = [a["Settings"]["channelId"] for a in existing.values()
                       if a.get("Settings", {}).get("kind") == "channel"]
    if len(channel_ids) > 5 or any(c not in available for c in channel_ids):
        raise SystemExit("Choose up to five channel IDs from the local generated config.")
    if len(config["agents"]) > 13:
        raise SystemExit("More than 13 agents need additional pages; nothing was changed.")
    controls = {p: a for p, a in existing.items() if a["UUID"] in NAVIGATION}
    for position, kind, name in [
        ("0,0", "toggle", "Seguimiento ON/OFF"), ("1,0", "live", "Voz en directo"),
        ("2,0", "mute", "Micrófono"), ("3,0", "interrupt", "Interrumpir"),
        ("4,0", "voice", "Dictado"), ("2,2", "updates", "Versiones"), ("1,2", "speed", "Velocidad"),
        ("3,2", "cancel-dictation", "Cancelar dictado")]:
        if position in controls:
            raise SystemExit("A navigation action occupies a required control position.")
        controls[position] = action(kind, name)
    for x, channel_id in enumerate(channel_ids, (5 - len(channel_ids)) // 2):
        position = f"{x},1"
        if position in controls:
            raise SystemExit("A navigation action occupies a channel position.")
        channel = available[channel_id]
        old = next((a for a in existing.values() if a.get("Settings", {}).get("channelId") == channel_id), None)
        lines = old["Settings"].get("lines") if old else None
        controls[position] = action("channel", channel["name"], channelId=channel_id,
                                    name=channel["name"], **({"lines": lines} if lines else {}))
    agents = {p: a for p, a in (pages[1]["Controllers"][0].get("Actions") or {}).items()
              if a["UUID"] in NAVIGATION}
    current_agents = pages[1]["Controllers"][0].get("Actions") or {}
    available_agents = {a["id"]: a for a in config["agents"]}
    placed = set()
    for position, old in current_agents.items():
        agent_id = old.get("Settings", {}).get("agentId")
        if agent_id in available_agents and position not in agents:
            agent = available_agents[agent_id]
            agents[position] = action("agent", agent["name"], agentId=agent_id, name=agent["name"])
            placed.add(agent_id)
    slots = [f"{x},{y}" for y in range(3) for x in range(5) if f"{x},{y}" not in agents]
    remaining = [a for a in config["agents"] if a["id"] not in placed]
    if len(slots) < len(remaining):
        raise SystemExit("Navigation leaves insufficient room for all agents.")
    for position, agent in zip(slots, remaining):
        agents[position] = action("agent", agent["name"], agentId=agent["id"], name=agent["name"])
    pages[0]["Controllers"][0]["Actions"] = controls
    pages[1]["Controllers"][0]["Actions"] = agents
    backup = PRIVATE / "backups" / datetime.datetime.now().strftime("%Y%m%d-%H%M%S") / profile.name
    backup.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(profile, backup)
    before = fingerprints(profile)
    for path, page in zip(paths, pages):
        temporary = path.with_suffix(".json.tmp")
        temporary.write_text(json.dumps(page, ensure_ascii=False, separators=(",", ":")))
        temporary.replace(path)
    after = fingerprints(profile)
    changed = [p for p in before if before[p] != after[p]]
    allowed = {str(p.relative_to(profile)) for p in paths}
    if not set(changed) <= allowed or before.keys() != after.keys():
        raise RuntimeError("Unexpected profile change; restore the recorded backup.")
    report = {"profile": str(profile), "backup": str(backup), "controlsPage": controls_page,
              "agentsPage": agents_page, "channelIds": channel_ids, "changed": changed}
    (PRIVATE / "installation.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Configured and backed up. Only the two target pages changed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, required=True)
    parser.add_argument("--controls-page", type=int, required=True)
    parser.add_argument("--agents-page", type=int, required=True)
    parser.add_argument("--replace-plugin-id", help="Explicitly replace actions from a previous plugin ID on these two pages only")
    parser.add_argument("--channel-id", action="append", default=None)
    args = parser.parse_args()
    configure(args.profile.expanduser().resolve(), args.controls_page, args.agents_page, args.channel_id, args.replace_plugin_id)
