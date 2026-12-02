/*
 * Not Here to Scroll: content script entry. Works out which guarded site
 * this is and starts the features switched on for it.
 */
(async function (root) {
  "use strict";

  const NHTS = root.NHTS;
  if (window.top !== window || NHTS.started) return;
  NHTS.started = true;

  const stored = await browser.storage.local.get(["settings", "snoozes"]);
  const settings = NHTS.normalizeSettings(stored.settings).settings;
  const match = NHTS.matchSite(settings, location.hostname);
  if (!match || !match.conf.enabled) return;

  const on = match.conf.features;
  if (on.blockAutoplay) NHTS.blockAutoplay();
  if (on.scrollBanner) NHTS.scrollBanner(match, settings, stored.snoozes || {});

  if (match.platform) {
    for (const [key, feature] of Object.entries(match.platform.features)) {
      if (on[key] && typeof feature.run === "function") {
        try {
          feature.run();
        } catch (err) {
          console.debug("[Not Here to Scroll]", key, err);
        }
      }
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
