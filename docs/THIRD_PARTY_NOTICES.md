# Third-party materials and boundaries

[Español](THIRD_PARTY_NOTICES.es.md)

The original project code is provided under the MIT license. This does not relicense third-party software or grant rights to the OpenBot/Elgato names and trademarks. This is an independent integration, not an endorsed product.

## Included source-package material

- Bloub license notice: [LICENSE-Bloub.txt](LICENSE-Bloub.txt), MIT. Bloub is the separately distributed avatar library used by the build. Its license must be retained when distributing its artwork or code.
- The control illustration is generated from this project's own SVG control renderer using fictional channel names. No user's profile, application screenshot or account-specific avatar is included.
- The avatar styling adapter is an independently written compatibility adapter using standard FNV-1a hashing and Bloub's published shapes, expressions and colors. It reimplements seed-to-style behavior for interoperability without redistributing OpenBot application implementation. Future OpenBot seed formats may require adaptation.

## Installed through npm, not shipped in the source archive

Direct dependencies/build tools include `ws` (MIT), `@norbert_bodziony/bloub` (MIT), `solid-js` and `@solidjs/web` (MIT), `esbuild` (MIT), `@elgato/cli` (MIT) and `sharp` (Apache-2.0). Their transitive dependencies retain their respective licenses; consult the installed packages and lockfile before redistributing binaries. In particular, sharp's native image stack includes separately licensed components such as libvips. The source archive deliberately excludes `node_modules` and compiled plugin binaries.

The locally generated plugin includes the license notices for Bloub and ws, and remains in the private sibling directory. A maintainer distributing compiled plugins must review **all** bundled dependency licenses and native assets for that build; the seed source archive is not a blanket binary-redistribution clearance.

## OpenBot and Stream Deck

Neither application is redistributed. OpenBot's installed package identifies its own license as PolyForm-Noncommercial-1.0.0; this project does not copy its implementation into the shareable package or grant rights to it. Each user obtains and uses OpenBot and Stream Deck under their own applicable terms. Public UI labels, application identifiers and read-only integration queries are used for interoperability.
