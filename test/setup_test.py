import contextlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("configure", Path(__file__).parents[1] / "setup/configure.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ProfileSetupTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.private = self.root / "private"
        plugin = self.private / (module.PLUGIN_ID + ".sdPlugin")
        plugin.mkdir(parents=True)
        (plugin / "config.json").write_text(json.dumps({
            "agents": [{"id": "fictional-agent", "name": "Example"}],
            "channels": [{"id": "fictional-channel", "name": "Example channel"}]}))
        self.profile = self.root / "example.sdProfile"
        self.profile.mkdir()
        (self.profile / "manifest.json").write_text(json.dumps({"Pages": {"Pages": ["A", "B", "C"]}}))
        for page in ["A", "B", "C"]:
            folder = self.profile / "Profiles" / page
            folder.mkdir(parents=True)
            (folder / "manifest.json").write_text(json.dumps({"Controllers": [{"Type": "Keypad", "Actions": {
                "0,2": {"UUID": "com.elgato.streamdeck.page.previous"},
                "4,2": {"UUID": "com.elgato.streamdeck.page.next"}}}]}))

    def run_setup(self):
        with patch.object(module, "PRIVATE", self.private), patch.object(module.subprocess, "run") as running:
            running.return_value.returncode = 1
            with contextlib.redirect_stdout(io.StringIO()):
                module.configure(self.profile, 1, 3, ["fictional-channel"])

    def test_selected_pages_only_and_backup_and_navigation(self):
        before = module.fingerprints(self.profile)
        self.run_setup()
        after = module.fingerprints(self.profile)
        self.assertEqual({p for p in before if before[p] != after[p]}, {"Profiles/A/manifest.json", "Profiles/C/manifest.json"})
        report = json.loads((self.private / "installation.json").read_text())
        self.assertEqual(module.fingerprints(Path(report["backup"])), before)
        actions = json.loads((self.profile / "Profiles/A/manifest.json").read_text())["Controllers"][0]["Actions"]
        self.assertEqual(actions["4,0"]["Settings"]["kind"], "voice")
        self.assertEqual(actions["0,2"]["UUID"], "com.elgato.streamdeck.page.previous")

    def test_unrelated_actions_are_rejected_without_writing(self):
        page = self.profile / "Profiles/A/manifest.json"
        data = json.loads(page.read_text())
        data["Controllers"][0]["Actions"]["2,1"] = {"UUID": "org.example.unrelated"}
        page.write_text(json.dumps(data))
        before = module.fingerprints(self.profile)
        with self.assertRaises(SystemExit):
            self.run_setup()
        self.assertEqual(module.fingerprints(self.profile), before)

    def test_folders_use_plugin_buttons_and_keep_loose_agents(self):
        plugin = self.private / (module.PLUGIN_ID + ".sdPlugin") / "config.json"
        plugin.write_text(json.dumps({
            "agents": [{"id": "a1", "name": "One"}, {"id": "a2", "name": "Two"}, {"id": "a3", "name": "Loose"}],
            "channels": [{"id": "fictional-channel", "name": "Example channel"}],
            "folders": [{"id": "top", "name": "Work", "profile": "profiles/openbot-top", "agentIds": ["a1", "a2"]}]}))
        before = module.fingerprints(self.profile)
        for _ in range(2):
            with patch.object(module, "PRIVATE", self.private), patch.object(module.subprocess, "run") as running:
                running.return_value.returncode = 1
                with contextlib.redirect_stdout(io.StringIO()):
                    module.configure(self.profile, 1, 3, ["fictional-channel"], folders=True)
        page = json.loads((self.profile / "Profiles/C/manifest.json").read_text())["Controllers"][0]["Actions"]
        folders = \
            [a for a in page.values() if a.get("Settings", {}).get("kind") == "folder"]
        self.assertEqual(len(folders), 1)
        self.assertEqual(folders[0]["Settings"]["agentIds"], ["a1", "a2"])
        self.assertEqual(folders[0]["Settings"]["profile"], "profiles/openbot-top")
        agents = [a["Settings"]["name"] for a in page.values() if a.get("Settings", {}).get("kind") == "agent"]
        self.assertEqual(agents, ["Loose"])
        self.assertEqual(module.fingerprints(self.profile).keys(), before.keys())

if __name__ == "__main__":
    unittest.main()
