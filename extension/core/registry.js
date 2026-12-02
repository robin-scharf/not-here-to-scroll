/*
 * Not Here to Scroll: platform and feature registry.
 *
 * Every platform file in ../platforms calls NHTS.definePlatform(). The
 * settings page, the popup, the AI prompt and the JSON schema are all built
 * from this registry, so a new feature only has to be described once.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS || (root.NHTS = {});

  NHTS.platforms = NHTS.platforms || {};

  /*
   * Features every guarded site gets: the built-in platforms and the sites
   * people add themselves. `run` lives in ../content, not here.
   */
  NHTS.commonFeatures = {
    scrollBanner: {
      label: "Ask before I keep scrolling",
      description:
        "After a set number of screens, cover the page with a banner that asks whether you really came here to scroll.",
      default: true,
    },
    blockAutoplay: {
      label: "Stop videos from playing by themselves",
      description: "Videos and audio only play after you click them.",
      default: true,
    },
  };

  /**
   * @param {object} def
   * @param {string} def.id            lowercase key used in settings, e.g. "linkedin"
   * @param {string} def.name          display name
   * @param {string[]} def.domains     registrable domains, subdomains included
   * @param {RegExp[]} [def.scrollRoutes] paths where the scroll banner counts; omit for all paths
   * @param {boolean} [def.comingSoon] listed in the UI but not active yet
   * @param {{text: string, url: string, linkText: string}[]} [def.tips] hints shown on the settings page
   * @param {Object<string, {label: string, description: string, default: boolean, run?: Function}>} [def.features]
   */
  NHTS.definePlatform = function definePlatform(def) {
    if (!/^[a-z][a-z0-9]*$/.test(def.id)) throw new Error("Bad platform id: " + def.id);
    NHTS.platforms[def.id] = Object.assign({ features: {}, scrollRoutes: null, comingSoon: false, tips: [] }, def);
  };

  /** Platforms that are active, in registration order. */
  NHTS.activePlatforms = function activePlatforms() {
    return Object.values(NHTS.platforms).filter((p) => !p.comingSoon);
  };

  /** All feature definitions for a platform: common ones first. */
  NHTS.featuresFor = function featuresFor(platformId) {
    const p = NHTS.platforms[platformId];
    return Object.assign({}, NHTS.commonFeatures, p ? p.features : {});
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
