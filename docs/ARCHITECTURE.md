# Implementation notes

[Español](ARCHITECTURE.es.md)

- `src/plugin.mjs`: Stream Deck registration, visible keys, monitoring lifecycle and bounded native-helper calls.
- `src/status.mjs`: read-only SQLite metadata queries. No conversation bodies or credentials are selected.
- `src/images.mjs`: SVG key rendering and state indicators, including animated plush avatars.
- `src/ui-helper.swift`: native Accessibility lookup and controls. It searches up to 32 levels because nested Electron composers can exceed 16. Chat rows may separate their name from the preview with a comma or a period. Actions verify selection when opening a chat.
- `src/updates.mjs`: optional public GitHub release metadata; version comparison only, no updater execution.
- `scripts/build.mjs`: discovers the local installation and builds into the private sibling directory.
- `setup/`: installation, profile page configuration and restoration. Only explicitly chosen page manifests are changed; unrelated actions are rejected and a backup is saved.

ON polls local state every two seconds; OFF cancels future queries/animations and invalidates results still in flight. Navigation and voice controls remain usable on demand while OFF. Read-only access is not a stable API contract: schema/UI changes, permissions and unavailable devices can break the integration.

The early implementation targets Spanish/English UI labels and macOS. A remote chat, mobile interface, other language or alternate window layout is not guaranteed. Live voice has different transmission semantics from draft dictation. Test with an empty composer and be ready to stop the microphone.
