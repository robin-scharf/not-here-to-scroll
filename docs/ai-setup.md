# Setting up with AI

Not Here to Scroll has a lot of switches. Instead of clicking through them, you can tell an AI assistant what you want in plain words.

## In the add-on

1. Open the settings (toolbar button → **Set up with AI**).
2. Write what you want. Examples:
   - “I only use LinkedIn for messages and jobs. Hide the feed completely.”
   - “Keep the LinkedIn feed but only recent posts, no ads, no ‘X likes this’.”
   - “Let me scroll Instagram for 3 screens, hide Reels, and guard reddit.com and youtube.com too.”
   - “Change the banner to: Put the phone down, {site} will still be there.”
3. **Copy prompt** and paste it into any assistant.
4. Paste the whole answer back into **Paste the AI's answer**, click **Preview changes**, check the list, then **Apply**.

The prompt contains your wish, the list of every available setting, and your current settings. It contains nothing about your browsing.

## What is checked

The answer is treated as untrusted text:

- Only known settings are kept; anything else is listed as a warning and ignored.
- Numbers are clamped to their allowed ranges.
- Domains must be real domain names; LinkedIn and Instagram can't be added as custom sites (they're built in).
- The banner text is plain text, at most 140 characters.
- You see every change before it's saved.

Sites the AI adds still need your OK: Firefox asks for access when you click **Allow access** next to each new site.

## For coding agents

If you're an agent editing a user's settings file or generating one:

- The settings format is described by [settings.schema.json](settings.schema.json) (JSON Schema 2020-12), generated from the code.
- Return a full settings object. Partial objects are merged into the current settings, except `customSites`, which replaces the whole list.
- The user imports it through **Paste the AI's answer**, which accepts raw JSON or a ```json block.
