# OpenBot Deck · 0.3.0

[Español](README.es.md) · [Setup](setup/README.md) · [License](LICENSE) · [Project policy](CONTRIBUTING.md)

**Early experimental seed. This is not a stable product. It may fail on other computers, OpenBot versions, languages, devices or profile layouts. No universal compatibility, support or future maintenance is promised. Back up your Stream Deck profile before trying it.**

OpenBot Deck is an independent community experiment connecting the desktop OpenBot application to Elgato Stream Deck. It is not an official OpenBot or Elgato product.

## What it does

- Agent keys open existing chats and show locally observed activity, plush avatars and a selected-chat border.
- Channel shortcuts select existing channels, including chats in collapsed sidebar sections.
- Threads and refresh: subfolders and channel threads inside folders, unread counters, a "Hilos" key for task threads and an "Actualizar" key that rebuilds everything after changes in OpenBot.
- Folders: optional agent folders that mirror the OpenBot sidebar sections, in OpenBot blue, with activity dots while any agent inside is working.
- Monitoring ON/OFF starts or stops background status queries and animations.
- Dictation starts/stops OpenBot's speech-to-text into the current draft. A separate button discards the recording. It never presses Send.
- Live voice controls start/end a conversation, mute/unmute its microphone, interrupt a reply and change playback speed. **Live voice is different from dictation: spoken turns can be sent to the selected agent and use that agent's configured AI services.**
- Release checking can notify you of newer published versions. Updates are never downloaded or installed automatically. Monitoring OFF stops background release checks too.

## Requirements

| Component | Requirement |
| --- | --- |
| Operating system | macOS 13+; Windows and Linux are not implemented |
| Stream Deck software | 6.6+ with Node.js 20 plugin support |
| Hardware | A supported Stream Deck keypad; automatic page configuration currently targets 5 × 3 keys |
| OpenBot | Desktop application installed, running and already configured by its user |
| Runtime/build | Node.js 20.9+ and npm, Python 3.9+, `/usr/bin/sqlite3`, Apple command-line developer tools (`swiftc`) |
| Permissions | Accessibility for Stream Deck; microphone permission for OpenBot |
| Voice | A working microphone and a working OpenBot transcription/live voice setup; downloads, provider accounts or costs may apply according to OpenBot's settings |
| Network | npm for dependencies; GitHub for optional release checks; OpenBot's own configured services for voice/AI as applicable |

No AI-provider API key, account or credential is required by this plugin. It uses OpenBot's existing UI; each user configures their own providers in OpenBot. No credentials or account configuration are included in this repository.

## Control icons

Controls use icons without labels; channel names remain visible. One cyan palette identifies available controls: brighter cyan and an illuminated border indicate an active call, recording or available update; slate indicates unavailable/muted controls. The switch position identifies monitoring ON/OFF. Muting adds a slash, cancellation uses an X, and stopping a reply uses a square. Playback speed uses a short line whose length changes with the selected speed.

![Fictional example controls layout](docs/controls.svg)

The image is a generated example with fictional channel names, not an exported user profile. The property inspector explains each key and includes a test button.

## Install on your chosen pages

Follow [setup/README.md](setup/README.md). Select **your own profile and page numbers**. No real user's profile, page configuration, account, channel list or agent list is distributed. The setup script accepts `--controls-page` and `--agents-page`; neither is fixed to a particular page number.

Automatic setup requires two existing empty pages, or pages containing only this plugin's own actions and navigation. It saves a private backup, refuses unrelated actions and verifies that other profile files remain unchanged. Other device layouts and more than 13 agents need additional work/manual configuration; they are not silently truncated.

## Source and personal data

```text
workspace/
├── package/                 # Shareable source, tests, docs and setup
└── local_dont_share/        # NEVER SHARE: generated local plugin/config and backups
```

The build discovers each user's agents and channels on their own computer and writes its output **outside this package**, in the private sibling directory. No generated `.sdPlugin`, database, profile export, diagnostic log, screenshot, API key or personal configuration belongs in this package or Git history. Runtime state is kept in the user's Application Support directory. `npm run package` exports only an explicit allowlist.

## Development

```sh
npm ci
npm run build
npm test
npm run validate
npm run package
```

The implementation uses a local Stream Deck WebSocket, read-only SQLite metadata queries and a small native Accessibility helper. It does not read conversation message bodies from the database, edit OpenBot's database, capture audio itself or manage provider credentials. Native control depends on internal UI labels and database schema; application updates may break it. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

The GitHub workflow runs source logic and fictional database/control tests on Linux. It does not certify macOS Accessibility, the native helper build, microphone capture or real voice playback; native builds and GUI checks must be performed on macOS.

## A seed for others to continue

Versions 0.1.0 to 0.3.0 are starting points. The originating repository is intended as a frozen reference, not a maintained contribution queue. Please fork it and run your own continuation under the MIT license. Do not expect issues, pull requests, automatic merging or support to be managed here. A recommended continuation may be linked later if its maintainer agrees. Forks must choose their own release source; this project never silently switches update trust to someone else.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [CHANGELOG.md](CHANGELOG.md). Bloub artwork/code is used under its own MIT license, reproduced in [docs/LICENSE-Bloub.txt](docs/LICENSE-Bloub.txt).

[Third-party licenses and redistribution boundaries](docs/THIRD_PARTY_NOTICES.md).
