import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadCore } from "../scripts/load-core.mjs";
import { buildSchema } from "../scripts/generate-schema.mjs";

const NHTS = loadCore();
const plain = (v) => JSON.parse(JSON.stringify(v));

test("prompt names every feature, the wish and the current settings", () => {
  const settings = NHTS.defaultSettings();
  const prompt = NHTS.buildAiPrompt(settings, "Hide LinkedIn's feed");
  assert.match(prompt, /Hide LinkedIn's feed/);
  for (const p of NHTS.activePlatforms()) {
    for (const key of Object.keys(NHTS.featuresFor(p.id))) assert.ok(prompt.includes(`- ${key}:`), key);
  }
  assert.match(prompt, /Not supported yet \(do not add\): TikTok, Facebook/);
  assert.ok(prompt.includes(JSON.stringify(settings, null, 2)));
});

test("parseAiAnswer reads fenced, bare and chatty answers", () => {
  assert.deepEqual(plain(NHTS.parseAiAnswer('Sure!\n```json\n{"a":1}\n```\nEnjoy.')), { a: 1 });
  assert.deepEqual(plain(NHTS.parseAiAnswer('{"b":2}')), { b: 2 });
  assert.deepEqual(plain(NHTS.parseAiAnswer('Here you go: {"c":{"d":3}} hope it helps')), { c: { d: 3 } });
  assert.deepEqual(plain(NHTS.parseAiAnswer('```\nnot json\n```\n```json\n{"e":5}\n```')), { e: 5 });
});

test("parseAiAnswer explains bad input", () => {
  assert.throws(() => NHTS.parseAiAnswer(""), /Paste/);
  assert.throws(() => NHTS.parseAiAnswer("I can't help with that."), /valid settings JSON/);
});

test("an AI answer goes through the same validation", () => {
  const answer = NHTS.parseAiAnswer(
    '```json\n{"platforms":{"linkedin":{"features":{"hideFeed":true}}},"customSites":[{"domain":"reddit.com"}],"banner":{"message":"<img src=x onerror=alert(1)>"}}\n```'
  );
  const { settings } = NHTS.normalizeSettings(answer, NHTS.defaultSettings());
  assert.equal(settings.platforms.linkedin.features.hideFeed, true);
  assert.equal(settings.customSites[0].domain, "reddit.com");
  // Stored as text; the banner only ever sets it with textContent.
  assert.equal(settings.banner.message, "<img src=x onerror=alert(1)>");
});

test("docs/settings.schema.json is up to date", () => {
  const current = JSON.parse(readFileSync(new URL("../docs/settings.schema.json", import.meta.url), "utf8"));
  assert.deepEqual(current, JSON.parse(JSON.stringify(buildSchema(NHTS))));
});
