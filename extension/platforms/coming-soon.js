/*
 * Platforms we want to support next. They show up greyed out in the
 * settings. Want to build one? See CONTRIBUTING.md.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;

  NHTS.definePlatform({ id: "tiktok", name: "TikTok", domains: ["tiktok.com"], comingSoon: true });
  NHTS.definePlatform({ id: "facebook", name: "Facebook", domains: ["facebook.com"], comingSoon: true });
})(typeof globalThis !== "undefined" ? globalThis : this);
