# Installation and recovery

[Español](README.es.md)

**Very early experimental software. Back up your profile; this may not work on your setup.**

Build requirements also include Python 3.9 or later.

This package currently supports **macOS 13 or later**, Stream Deck 6.6 or later and the Spanish/English desktop OpenBot interface. Automatic page setup targets an existing **5 × 3 keypad** with two available pages. It refuses incompatible or occupied pages instead of deleting actions.

## First installation

1. Install Node.js 20.9 or later, the Apple command-line developer tools (`xcode-select --install`), OpenBot and Stream Deck. Open OpenBot and complete its normal microphone/model setup.
2. Keep this `package` folder in a stable location. Build and install from inside it:

```sh
npm ci
npm run install:local
```

The build discovers this computer's agents and channels. It creates a sibling `local_dont_share/` folder containing the built plugin and personal configuration. It links that build to Stream Deck's Plugins folder. It does not import anyone else's profile or account.

3. Give Stream Deck Accessibility permission in macOS System Settings → Privacy & Security. Give OpenBot microphone access. Only the user should approve system permission dialogs.
4. In Stream Deck create two empty pages on your chosen 5 × 3 profile; keep previous/next navigation as desired. Quit Stream Deck completely before page setup.
5. Find the profile folder under `~/Library/Application Support/com.elgato.StreamDeck/ProfilesV3/`. Read each profile's `manifest.json` to identify its display name. Find desired channel IDs and names in `../local_dont_share/com.community.openbot-agents.sdPlugin/config.json`. Keep that file private.
6. Substitute **your own** profile path, page numbers and up to five channel IDs:

```sh
python3 setup/configure.py --profile '/absolute/path/to/your.sdProfile' --controls-page 2 --agents-page 3 --channel-id 'YOUR_CHANNEL_ID'
```

Add `--folders` to group agents into folders that mirror the top-level OpenBot sidebar sections (up to 14 items per folder, including subfolders and channel threads). Folders are built into the plugin as bundled profiles: after changing sections in OpenBot, press the "Actualizar" key (or run `python3 setup/sync.py`), which rebuilds and re-applies the pages with the saved settings. The first time a folder opens, Stream Deck may ask to install its profile and can take a few seconds.

Numbers 2 and 3 are examples. The pages must already exist. On reconfiguration, omitting `--channel-id` preserves the previously selected channel shortcuts. More than 13 agents require manual additional pages; automatic setup refuses to omit them.

7. Reopen Stream Deck. On the controls page test channel selection, dictation and live voice. On the agents page test navigation and the selected-chat border. Do not expect dictation to send a message: it only edits the composer.

## Rebuild or reinstall

Keep `package/` and `local_dont_share/` together. Quit Stream Deck, run `npm run install:local` and reopen Stream Deck. Existing page configuration remains untouched. If the project was moved, update/remove the old plugin symlink manually after checking its target; the installer refuses to overwrite a different installation.

If the page setup was lost, rebuild and run `setup/configure.py` again with your chosen profile/pages. If a target page contains unrelated actions, use empty pages or move those actions yourself first.

## Restore the last profile change

The configurator saves the full original profile and a private installation record before writing. Restoration only copies back the page manifests changed by that installation:

```sh
python3 setup/restore.py
```

Review the preview, quit Stream Deck, then apply:

```sh
python3 setup/restore.py --apply
```

The restore script saves the current target pages before replacing them. Older complete profile backups remain in `../local_dont_share/backups/` for manual recovery.

## Share safely

```sh
npm run package
```

Share the resulting `OpenBot_Deck_0.3.1_Source.zip` only. It includes a fixed list of source, tests, setup and documentation. It excludes dependencies, generated plugin files, personal IDs/configuration, screenshots and profile backups. Never share `local_dont_share/` or the whole parent directory.

## Optional release notifications

Choose the public GitHub repository you trust. No GitHub token is needed. The choice is stored only in your generated private plugin configuration:

```sh
OPENBOT_DECK_RELEASE_REPOSITORY='YOUR_OWNER/YOUR_REPOSITORY' npm run build
```

The repository is preserved on subsequent builds. Without it, release checking is unconfigured and makes no network requests. Checks run on plugin startup and then once per day while monitoring is ON. Pressing Versions opens that repository's release page. Install updates manually after reviewing them; no downloaded code runs automatically. Fork maintainers must set their own repository and maintain releases themselves.
