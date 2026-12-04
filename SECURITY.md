# Security and privacy

[Español](SECURITY.es.md)

This is experimental software without a guaranteed security response or supported-release policy. Do not use it where a failed control or accidental voice submission would be unacceptable. Accessibility can control other applications: install only code you trust.

The shareable package contains source and fictional tests only. Generated agent/channel metadata, plugin builds, profile backups and local installation records belong outside it, in `local_dont_share/`. Runtime diagnostics contain local names and states and remain in Application Support. Do not publish these files. Never add keys, provider settings, passwords, databases, real conversation content or screenshots of private chats.

Dictation leaves a draft; live voice can submit spoken turns through OpenBot and its configured services. Understand OpenBot's settings and provider costs before enabling it. This plugin never sends credentials to a release server.

The release checker contacts GitHub's public API for a fixed repository, at most daily while monitoring is ON, using no token. It only compares versions and opens that repository's release page after a button press. It does not download, run or install release files. A fork must explicitly change the release source; no external continuation is trusted automatically.

Do not post secrets in public issues, forks or pull requests. The originating seed has no promised private vulnerability-handling service. Fixes and ongoing security support must be arranged with the maintainer of the fork you choose to use.
