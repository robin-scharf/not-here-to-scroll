/*
 * Not Here to Scroll: "set up with AI".
 *
 * No AI is called from the extension. We build a prompt the user pastes into
 * any assistant, and parse the JSON it answers with. The answer is untrusted:
 * it always goes through normalizeSettings() and a preview before saving.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;

  NHTS.featureCatalog = function featureCatalog() {
    const lines = [];
    const describe = (defs) =>
      Object.entries(defs).map(([key, f]) => `    - ${key}: ${f.description} (default: ${f.default})`);
    lines.push("Built-in platforms (key under \"platforms\"):");
    for (const p of NHTS.activePlatforms()) {
      lines.push(`  ${p.id} = ${p.name} (${p.domains.join(", ")})`);
      lines.push(...describe(NHTS.featuresFor(p.id)));
      for (const tip of p.tips) lines.push(`    Note (not a setting, tell the user if relevant): ${tip.text} ${tip.url}`);
    }
    const soon = Object.values(NHTS.platforms).filter((p) => p.comingSoon);
    if (soon.length) lines.push(`Not supported yet (do not add): ${soon.map((p) => p.name).join(", ")}.`);
    lines.push("Any other website can go in \"customSites\" with these features:");
    lines.push(...describe(NHTS.commonFeatures));
    return lines.join("\n");
  };

  NHTS.buildAiPrompt = function buildAiPrompt(currentSettings, wish) {
    const L = NHTS.LIMITS;
    return [
      "You are configuring the Firefox add-on \"Not Here to Scroll\". It stops mindless scrolling on chosen websites.",
      "",
      "What I want:",
      (wish || "").trim() || "(I haven't written anything yet. Ask me what I want before answering.)",
      "",
      "Available settings:",
      NHTS.featureCatalog(),
      "",
      "Per site (each platform and each customSites entry):",
      `  enabled: true/false. scrollScreens: number ${L.scrollScreens.min}-${L.scrollScreens.max}, how many screen heights before the banner.`,
      `  snoozeMinutes: whole number ${L.snoozeMinutes.min}-${L.snoozeMinutes.max}, how long "keep scrolling" lasts.`,
      "  features: object of true/false values, keys as listed above.",
      "customSites entries also need \"domain\", e.g. \"reddit.com\" (subdomains are included).",
      `banner.message: plain text up to ${L.messageLength} characters; {site} is replaced by the site name.`,
      `banner.unlockDelaySeconds: whole number ${L.unlockDelaySeconds.min}-${L.unlockDelaySeconds.max}.`,
      "",
      "Rules:",
      "- Start from my current settings below and change only what I asked for.",
      "- Return the complete settings object, including the full customSites list.",
      "- Use only the keys listed here. Do not invent features or platforms.",
      "- If something I asked for isn't possible with these settings, keep the closest setting and say so in one sentence before the JSON.",
      "- Put the JSON in a single ```json code block.",
      "",
      "My current settings:",
      "```json",
      JSON.stringify(currentSettings, null, 2),
      "```",
    ].join("\n");
  };

  /** Pulls the JSON object out of an AI answer. Throws with a readable message. */
  NHTS.parseAiAnswer = function parseAiAnswer(text) {
    const s = String(text || "").trim();
    if (!s) throw new Error("Paste the AI's answer first.");
    const fenced = [...s.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1].trim());
    const candidates = fenced.length ? fenced : [s];
    for (const c of candidates) {
      const start = c.indexOf("{");
      const end = c.lastIndexOf("}");
      if (start === -1 || end <= start) continue;
      try {
        return JSON.parse(c.slice(start, end + 1));
      } catch (_) {
        /* try the next block */
      }
    }
    throw new Error("Couldn't find valid settings JSON in that answer. Ask the AI to reply with one ```json block.");
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
