# Changelog

[Español](CHANGELOG.es.md)

## 0.2.0 — Folders

- Agent folders that mirror the top-level OpenBot sidebar sections (`setup/configure.py --folders`). Agents without a section stay directly on the agents page.
- Folder buttons drawn by the plugin in the OpenBot blue style, with the section name at the bottom.
- Activity dots on a folder while any agent inside it is working (paused when monitoring is OFF or OpenBot is closed).
- Each folder ships as a profile bundled with the plugin; pressing the folder opens it and the ← key returns to the previous profile. Stream Deck may ask to install each folder profile the first time, and the first opening can take a few seconds.
- New Stream Deck actions: “Carpeta OpenBot” and “Volver”.
- Reconfiguration replaces only folders created by this tool; restore also removes them.
- Fix: two profile backups in the same second no longer collide.

## 0.1.0 — Experimental seed

- Local agent status, plush icons, activity animation and selected-chat highlighting.
- Monitoring switch and existing-channel navigation.
- Dictation and live voice controls using OpenBot's own UI.
- Deeper Accessibility traversal and chat-name punctuation handling.
- Configurable target pages; private profile backups and restore scripts.
- Explicit separation of shareable source and generated personal configuration.
- English/Spanish documentation, MIT license and release notifications.
- Atomic diagnostic snapshots for concurrent readers.

This release does not establish general compatibility. Real speech transcription and playback must be checked on each user's own setup. It is distributed for independent continuation in forks.
