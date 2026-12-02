# Not Here to Scroll

A Firefox add-on for when you open LinkedIn to check one message and look up 40 minutes later.

![The banner that appears after one screen of scrolling](docs/images/banner.jpg)

## What it does

On every site you guard:

- **Asks before you keep scrolling.** After one screen (you can change that), a banner covers the page: *“Did you really come here to scroll LinkedIn?”* You can close the tab, go back to the top, or keep scrolling for 5 minutes. That last button stays locked for 10 seconds.
- **Stops autoplay.** Videos only play when you click them.

On **LinkedIn** you can also, one switch each:

| Feature | Default |
| --- | --- |
| Fold away promoted posts | on |
| Fold away suggested posts | on |
| Fold away “X likes this” posts | off |
| Fold away posts older than a day | off |
| Hide the home feed completely | off |
| Hide the right-hand column (news, games, ads) | off |

Want LinkedIn's newest posts first? LinkedIn has a setting for that: [Preferred feed view → Most recent posts](https://www.linkedin.com/mypreferences/d/settings/preferred-view). The add-on links to it from its settings.

On **Instagram**: fold away suggested posts (on), hide Reels (off), hide Explore (off).

**Any other site** gets the banner and autoplay blocking: add it from the toolbar button or the settings page. Firefox asks for access to that one site when you add it.

**Coming next:** TikTok and Facebook. [Help build them](CONTRIBUTING.md#adding-a-platform).

Folded posts shrink to a one-line note. Click it to see the post. Messages, notifications, search, jobs and profiles are never touched.

![Settings page](docs/images/settings.jpg)

## Set it up by talking to an AI

Don't want to click through switches? In the settings, under **Set up with AI**:

1. Write what you want, e.g. *“Hide the LinkedIn feed but keep messages, let me scroll Instagram for 3 screens, and guard reddit.com.”*
2. Click **Copy prompt** and paste it into any assistant (ChatGPT, Claude, Gemini…).
3. Paste the answer back, check the preview, click **Apply**.

The add-on never calls an AI and never sends anything anywhere. The answer is checked against the list of allowed settings before anything changes. Coding agents can use the [settings schema](docs/settings.schema.json) and [AGENTS.md](AGENTS.md). Details: [docs/ai-setup.md](docs/ai-setup.md).

## Install

- **Firefox Add-ons:** [addons.mozilla.org/firefox/addon/not-here-to-scroll](https://addons.mozilla.org/firefox/addon/not-here-to-scroll/) (in review, usually live within a day).
- **From source:** `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on…* → pick `extension/manifest.json`. It stays until Firefox restarts.

Needs Firefox 140 or newer (desktop).

## Privacy

Everything runs in your browser. No analytics, no accounts, no network requests. Settings stay in Firefox's local storage.

## Known limits

- LinkedIn and Instagram change their pages often. When a feature stops working, please [open an issue](https://github.com/robin-scharf/not-here-to-scroll/issues).
- LinkedIn's feed has no *Sort by* menu any more and ignores `?sortBy=RECENT`. Newest-first is LinkedIn's own account setting (linked above); the add-on can't switch it for you.
- Post labels are matched in English and German so far. Other languages: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Inspired by

This add-on stands on the ideas of these well-rated Firefox add-ons. Go give them a look:

- [Scroll Control](https://addons.mozilla.org/firefox/addon/scroll-control/) by Rubion Software: per-site scroll limits.
- [LinkedIn Feed Blocker](https://addons.mozilla.org/firefox/addon/quiet-linkedin/) (formerly Quiet LinkedIn) by Santiago Hernandez Bernal: a separate switch for each LinkedIn section. Its [open-source code](https://github.com/shbernal/linkedin-feed-blocker) documented the LinkedIn page structure we build on (see [NOTICE](NOTICE)).
- [Surfaced](https://addons.mozilla.org/firefox/addon/surfaced/) by Piotr Kacała: a gentle reminder once you've scrolled far.

## Contributing

Ideas, bug reports and code are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Adding a platform is mostly one file.

## License

[GPL-3.0](LICENSE). You can use, change and share it; changed versions you share must stay open source under the same license.
