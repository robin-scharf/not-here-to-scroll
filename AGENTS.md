# Notes for AI agents

## If a user asks you to configure Not Here to Scroll

1. Ask for their current settings: settings page → **Backup** → **Copy settings JSON**. If they don't have it, start from the defaults in [docs/settings.schema.json](docs/settings.schema.json).
2. Change only what they asked for. Use only keys from the schema. TikTok and Facebook aren't supported yet.
3. Reply with the complete settings object in one ```json block, plus one sentence on anything you couldn't do.
4. Tell them to paste it into **Set up with AI → Paste the AI's answer**, then **Preview changes** and **Apply**.

## If you're changing the code

- Read [CONTRIBUTING.md](CONTRIBUTING.md) first.
- No build step, no dependencies in `extension/`. Keep it plain, readable JavaScript.
- Features are described once, in `extension/platforms/*.js`. After changing one, run `npm run schema`.
- Never use `innerHTML` with dynamic values; Mozilla's review rejects it. Use `textContent` and `createElement`.
- Every value from storage, import or an AI answer goes through `NHTS.normalizeSettings`.
- Don't commit real page captures, screenshots of real feeds, names or messages. Use made-up content, as in `test/fixture-site/`.
- `npm run check` must pass.
