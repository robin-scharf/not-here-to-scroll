import { test } from "node:test";
import assert from "node:assert/strict";
import { loadCore } from "../scripts/load-core.mjs";

const NHTS = loadCore();
const plain = (v) => JSON.parse(JSON.stringify(v));

test("defaults cover every active platform and feature", () => {
  const s = NHTS.defaultSettings();
  assert.deepEqual(plain(Object.keys(s.platforms)), ["linkedin", "instagram"]);
  for (const [id, conf] of Object.entries(s.platforms)) {
    assert.deepEqual(Object.keys(conf.features).sort(), Object.keys(NHTS.featuresFor(id)).sort());
  }
  assert.equal(s.platforms.linkedin.features.scrollBanner, true);
  assert.equal(s.platforms.linkedin.features.hideFeed, false);
  assert.deepEqual(plain(s.customSites), []);
});

test("coming-soon platforms are listed but not configurable", () => {
  assert.equal(NHTS.platforms.tiktok.comingSoon, true);
  const { settings, warnings } = NHTS.normalizeSettings({ platforms: { tiktok: { enabled: true } } });
  assert.equal(settings.platforms.tiktok, undefined);
  assert.match(warnings.join(" "), /TikTok isn't supported yet/);
});

test("unknown keys are dropped with a warning", () => {
  const { settings, warnings } = NHTS.normalizeSettings({
    evil: 1,
    platforms: { linkedin: { features: { hideFeed: true, mineBitcoin: true } } },
  });
  assert.equal(settings.platforms.linkedin.features.hideFeed, true);
  assert.equal(settings.platforms.linkedin.features.mineBitcoin, undefined);
  assert.equal(settings.evil, undefined);
  assert.equal(warnings.length, 2);
});

test("numbers are clamped and wrong types keep the old value", () => {
  const { settings, warnings } = NHTS.normalizeSettings({
    banner: { unlockDelaySeconds: 9999 },
    platforms: { instagram: { scrollScreens: 0, snoozeMinutes: "lots", enabled: "yes" } },
  });
  assert.equal(settings.banner.unlockDelaySeconds, 120);
  assert.equal(settings.platforms.instagram.scrollScreens, 0.5);
  assert.equal(settings.platforms.instagram.snoozeMinutes, 5);
  assert.equal(settings.platforms.instagram.enabled, true);
  assert.equal(warnings.length, 4);
});

test("banner message is plain, short text", () => {
  const long = "x".repeat(500);
  assert.equal(NHTS.normalizeSettings({ banner: { message: long } }).settings.banner.message.length, 140);
  assert.equal(NHTS.normalizeSettings({ banner: { message: "a\n\tb" } }).settings.banner.message, "a b");
  assert.equal(NHTS.normalizeSettings({ banner: { message: "   " } }).settings.banner.message, NHTS.DEFAULT_MESSAGE);
});

test("custom sites: domains are cleaned, validated and de-duplicated", () => {
  const { settings, warnings } = NHTS.normalizeSettings({
    customSites: [
      { domain: "https://www.Reddit.com/r/all" },
      "reddit.com",
      { domain: "javascript:alert(1)" },
      { domain: "localhost" },
      { domain: "m.linkedin.com" },
      { domain: "news.ycombinator.com", scrollScreens: 3, features: { blockAutoplay: false } },
    ],
  });
  assert.deepEqual(plain(settings.customSites.map((s) => s.domain)), ["reddit.com", "news.ycombinator.com"]);
  assert.equal(settings.customSites[1].scrollScreens, 3);
  assert.equal(settings.customSites[1].features.blockAutoplay, false);
  assert.equal(settings.customSites[1].features.scrollBanner, true);
  assert.equal(warnings.length, 3);
});

test("partial input patches the given base", () => {
  const base = NHTS.normalizeSettings({ customSites: ["reddit.com"], platforms: { linkedin: { scrollScreens: 2 } } }).settings;
  const next = NHTS.normalizeSettings({ platforms: { instagram: { enabled: false } } }, base).settings;
  assert.equal(next.platforms.linkedin.scrollScreens, 2);
  assert.equal(next.platforms.instagram.enabled, false);
  assert.deepEqual(plain(next.customSites.map((s) => s.domain)), ["reddit.com"]);
});

test("matchSite finds platforms, subdomains and custom sites", () => {
  const s = NHTS.normalizeSettings({ customSites: ["reddit.com"] }).settings;
  assert.equal(NHTS.matchSite(s, "www.linkedin.com").id, "linkedin");
  assert.equal(NHTS.matchSite(s, "instagram.com").id, "instagram");
  assert.equal(NHTS.matchSite(s, "old.reddit.com").kind, "custom");
  assert.equal(NHTS.matchSite(s, "notreddit.com"), null);
  assert.equal(NHTS.matchSite(s, "linkedin.com.evil.example"), null);
});

test("describeChanges lists what will change", () => {
  const before = NHTS.defaultSettings();
  const after = NHTS.normalizeSettings({
    platforms: { linkedin: { features: { hideFeed: true } }, instagram: { scrollScreens: 3 } },
    customSites: ["reddit.com"],
  }).settings;
  const lines = NHTS.describeChanges(before, after);
  assert.deepEqual(plain(lines), [
    "LinkedIn: Hide the home feed completely → on",
    "Instagram: banner after 3 screen(s) (was 1)",
    "Add site reddit.com",
  ]);
});
