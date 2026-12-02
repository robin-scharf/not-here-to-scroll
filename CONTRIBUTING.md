# Contributing

Thanks for helping. Bug reports, ideas, translations and code are all welcome.

## Reporting a broken feature

LinkedIn and Instagram change their pages often. If something stops working, [open an issue](https://github.com/robin-scharf/not-here-to-scroll/issues/new/choose) with:

- the site and page (e.g. LinkedIn home feed),
- your Firefox version and the site's language,
- what you expected and what happened.

**Don't paste screenshots or HTML with other people's posts, names or messages.** Describe the structure instead (for example “posts are `[role=listitem]` inside `[data-testid=mainFeed]`”).

## Development setup

```bash
git clone https://github.com/robin-scharf/not-here-to-scroll.git
cd not-here-to-scroll
npm install
npm start        # opens Firefox with the add-on loaded
npm run check    # schema check, unit tests, Mozilla's add-on linter
```

There is no build step: `extension/` is what ships. Plain JavaScript, no framework, no bundler, so Mozilla reviewers can read exactly what runs.

## How it fits together

```
extension/
  core/registry.js      platforms and features are registered here
  core/settings.js      settings model; every input is validated here
  core/ai.js            prompt builder and answer parser for “Set up with AI”
  platforms/*.js        one file per platform: domains, routes, features
  content/              runs on the page: autoplay, scroll banner, helpers
  background.js         registers content scripts for sites people add
  popup/, options/      toolbar popup and settings page
```

The settings page, popup, AI prompt and `docs/settings.schema.json` are all generated from the registry. Describe a feature once, in its platform file, and it shows up everywhere.

## Adding a feature to a platform

In `extension/platforms/<platform>.js`, add an entry under `features`:

```js
hideStories: {
  label: "Hide Stories",                       // short, shown as the switch
  description: "Removes the Stories row.",      // one sentence, shown under it and given to the AI
  default: false,                               // on or off for new installs
  run() {
    NHTS.dom.watch(() => {                      // re-runs as the page changes
      for (const el of document.querySelectorAll("…")) NHTS.dom.hide(el);
    });
  },
},
```

Helpers in `content/dom.js`: `watch`, `hide`, `collapse` (fold to a clickable note), `replace` (swap content for a message), `hasLabel` (find an exact short label), `onRouteChange`.

Prefer stable hooks: `href`s, `role`, `aria-label`, `data-testid`, or exact label text. Generated class names change weekly.

Then run `npm run schema` and `npm test`.

## Adding a platform

TikTok and Facebook are waiting in `extension/platforms/coming-soon.js`.

1. Create `extension/platforms/<name>.js` modelled on `instagram.js`, with `domains`, `scrollRoutes` (paths where the scroll banner counts) and `features`.
2. Remove its line from `coming-soon.js`.
3. Add the file to every script list: `manifest.json` (both `background.scripts` and `content_scripts`), `popup/popup.html`, `options/options.html`, `scripts/load-core.mjs`, and the domain to `permissions` and `content_scripts.matches` in the manifest.
4. Add a page structure note at the top of the file: what you checked, when, in which language.
5. `npm run schema && npm run check`.

## Testing

- `npm test` runs the unit tests (settings validation, AI prompt and parsing).
- `test/fixture-site/` is a local page with LinkedIn's feed structure and made-up posts. Serve it and open `/feed/` to try the content scripts without logging in:

  ```bash
  cd test/fixture-site && python3 -m http.server 8765
  # open http://127.0.0.1:8765/feed/
  ```

- Before a release, try the real sites in Firefox with `npm start`.

## Pull requests

- One topic per pull request, with a short description of what you checked by hand.
- `npm run check` must pass (CI runs it too).
- By contributing you agree your work is licensed under GPL-3.0.
