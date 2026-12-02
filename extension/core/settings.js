/*
 * Not Here to Scroll: settings model.
 *
 * Settings live in browser.storage.local under "settings". Anything read from
 * storage, imported, or pasted from an AI goes through normalizeSettings(),
 * which keeps only known keys and clamps every value.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;

  NHTS.SETTINGS_VERSION = 1;

  NHTS.LIMITS = {
    scrollScreens: { min: 0.5, max: 50, default: 1 },
    snoozeMinutes: { min: 1, max: 240, default: 5 },
    unlockDelaySeconds: { min: 0, max: 120, default: 10 },
    messageLength: 140,
    customSites: 100,
  };

  NHTS.DEFAULT_MESSAGE = "Did you really come here to scroll {site}?";

  const DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

  NHTS.normalizeDomain = function normalizeDomain(input) {
    let d = String(input == null ? "" : input).trim().toLowerCase();
    if (!d) return "";
    if (d.includes("://")) {
      try {
        d = new URL(d).hostname;
      } catch (_) {
        return "";
      }
    }
    d = d.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
    d = d.replace(/^\*\./, "").replace(/^www\./, "").replace(/\.$/, "");
    return DOMAIN_RE.test(d) ? d : "";
  };

  NHTS.hostMatches = function hostMatches(hostname, domain) {
    const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
    return host === domain || host.endsWith("." + domain);
  };

  NHTS.originsFor = function originsFor(domain) {
    return ["*://" + domain + "/*", "*://*." + domain + "/*"];
  };

  NHTS.platformForDomain = function platformForDomain(domain) {
    return NHTS.activePlatforms().find((p) =>
      p.domains.some((d) => NHTS.hostMatches(domain, d) || NHTS.hostMatches(d, domain))
    );
  };

  function featureDefaults(platformId) {
    const out = {};
    for (const [key, f] of Object.entries(NHTS.featuresFor(platformId))) out[key] = !!f.default;
    return out;
  }

  NHTS.defaultSettings = function defaultSettings() {
    const platforms = {};
    for (const p of NHTS.activePlatforms()) {
      platforms[p.id] = {
        enabled: true,
        scrollScreens: NHTS.LIMITS.scrollScreens.default,
        snoozeMinutes: NHTS.LIMITS.snoozeMinutes.default,
        features: featureDefaults(p.id),
      };
    }
    return {
      version: NHTS.SETTINGS_VERSION,
      banner: {
        message: NHTS.DEFAULT_MESSAGE,
        unlockDelaySeconds: NHTS.LIMITS.unlockDelaySeconds.default,
      },
      platforms,
      customSites: [],
    };
  };

  NHTS.newCustomSite = function newCustomSite(domain) {
    return {
      domain,
      enabled: true,
      scrollScreens: NHTS.LIMITS.scrollScreens.default,
      snoozeMinutes: NHTS.LIMITS.snoozeMinutes.default,
      features: featureDefaults(null),
    };
  };

  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

  /**
   * Returns { settings, warnings }. Never throws on bad input: unknown keys
   * are dropped, wrong types fall back to the current value, numbers are
   * clamped. `base` is what missing values fall back to (defaults if omitted).
   */
  NHTS.normalizeSettings = function normalizeSettings(input, base) {
    const warnings = [];
    const out = JSON.parse(JSON.stringify(base || NHTS.defaultSettings()));
    // Make sure base has every current platform (e.g. after an update).
    const defaults = NHTS.defaultSettings();
    for (const [id, conf] of Object.entries(defaults.platforms)) {
      if (!out.platforms[id]) out.platforms[id] = conf;
      out.platforms[id].features = Object.assign({}, conf.features, out.platforms[id].features);
    }
    out.version = NHTS.SETTINGS_VERSION;
    if (input == null) return { settings: out, warnings };
    if (!isObj(input)) {
      warnings.push("Settings must be a JSON object.");
      return { settings: out, warnings };
    }

    const bool = (v, current, path) => {
      if (v === undefined) return current;
      if (typeof v === "boolean") return v;
      warnings.push(`${path} must be true or false; kept ${current}.`);
      return current;
    };
    const num = (v, current, limit, path) => {
      if (v === undefined) return current;
      const n = typeof v === "number" ? v : NaN;
      if (!Number.isFinite(n)) {
        warnings.push(`${path} must be a number; kept ${current}.`);
        return current;
      }
      const clamped = Math.min(limit.max, Math.max(limit.min, n));
      if (clamped !== n) warnings.push(`${path} must be between ${limit.min} and ${limit.max}; used ${clamped}.`);
      return clamped;
    };
    const unknown = (obj, allowed, path) => {
      for (const k of Object.keys(obj)) {
        if (!allowed.includes(k)) warnings.push(`Ignored unknown setting ${path}${k}.`);
      }
    };
    const features = (inFeatures, current, platformId, path) => {
      if (inFeatures === undefined) return current;
      if (!isObj(inFeatures)) {
        warnings.push(`${path} must be an object.`);
        return current;
      }
      const defs = NHTS.featuresFor(platformId);
      unknown(inFeatures, Object.keys(defs), path + ".");
      const next = Object.assign({}, current);
      for (const key of Object.keys(defs)) next[key] = bool(inFeatures[key], current[key], `${path}.${key}`);
      return next;
    };

    unknown(input, ["version", "banner", "platforms", "customSites"], "");

    if (input.banner !== undefined) {
      if (!isObj(input.banner)) warnings.push("banner must be an object.");
      else {
        unknown(input.banner, ["message", "unlockDelaySeconds"], "banner.");
        if (input.banner.message !== undefined) {
          if (typeof input.banner.message !== "string") warnings.push("banner.message must be text.");
          else {
            // Plain text only: drop control characters, collapse whitespace.
            let m = input.banner.message.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
            if (m.length > NHTS.LIMITS.messageLength) {
              m = m.slice(0, NHTS.LIMITS.messageLength);
              warnings.push(`banner.message was cut to ${NHTS.LIMITS.messageLength} characters.`);
            }
            out.banner.message = m || NHTS.DEFAULT_MESSAGE;
          }
        }
        out.banner.unlockDelaySeconds = Math.round(
          num(input.banner.unlockDelaySeconds, out.banner.unlockDelaySeconds, NHTS.LIMITS.unlockDelaySeconds, "banner.unlockDelaySeconds")
        );
      }
    }

    if (input.platforms !== undefined) {
      if (!isObj(input.platforms)) warnings.push("platforms must be an object.");
      else {
        for (const [id, conf] of Object.entries(input.platforms)) {
          const p = NHTS.platforms[id];
          if (!p) {
            warnings.push(`Ignored unknown platform "${id}".`);
            continue;
          }
          if (p.comingSoon) {
            warnings.push(`${p.name} isn't supported yet; ignored.`);
            continue;
          }
          if (!isObj(conf)) {
            warnings.push(`platforms.${id} must be an object.`);
            continue;
          }
          const path = `platforms.${id}`;
          unknown(conf, ["enabled", "scrollScreens", "snoozeMinutes", "features"], path + ".");
          const cur = out.platforms[id];
          cur.enabled = bool(conf.enabled, cur.enabled, path + ".enabled");
          cur.scrollScreens = num(conf.scrollScreens, cur.scrollScreens, NHTS.LIMITS.scrollScreens, path + ".scrollScreens");
          cur.snoozeMinutes = Math.round(num(conf.snoozeMinutes, cur.snoozeMinutes, NHTS.LIMITS.snoozeMinutes, path + ".snoozeMinutes"));
          cur.features = features(conf.features, cur.features, id, path + ".features");
        }
      }
    }

    if (input.customSites !== undefined) {
      if (!Array.isArray(input.customSites)) warnings.push("customSites must be a list.");
      else {
        const byDomain = new Map(out.customSites.map((s) => [s.domain, s]));
        const next = [];
        const seen = new Set();
        for (const [i, raw] of input.customSites.entries()) {
          const path = `customSites[${i}]`;
          const site = typeof raw === "string" ? { domain: raw } : raw;
          if (!isObj(site)) {
            warnings.push(`${path} must be an object.`);
            continue;
          }
          const domain = NHTS.normalizeDomain(site.domain);
          if (!domain) {
            warnings.push(`${path}: "${String(site.domain)}" isn't a valid domain; skipped.`);
            continue;
          }
          const platform = NHTS.platformForDomain(domain);
          if (platform) {
            warnings.push(`${domain} is built in as ${platform.name}; use platforms.${platform.id} instead.`);
            continue;
          }
          if (seen.has(domain)) continue;
          seen.add(domain);
          if (next.length >= NHTS.LIMITS.customSites) {
            warnings.push(`Only ${NHTS.LIMITS.customSites} custom sites are allowed; the rest were skipped.`);
            break;
          }
          unknown(site, ["domain", "enabled", "scrollScreens", "snoozeMinutes", "features"], path + ".");
          const cur = JSON.parse(JSON.stringify(byDomain.get(domain) || NHTS.newCustomSite(domain)));
          cur.enabled = bool(site.enabled, cur.enabled, path + ".enabled");
          cur.scrollScreens = num(site.scrollScreens, cur.scrollScreens, NHTS.LIMITS.scrollScreens, path + ".scrollScreens");
          cur.snoozeMinutes = Math.round(num(site.snoozeMinutes, cur.snoozeMinutes, NHTS.LIMITS.snoozeMinutes, path + ".snoozeMinutes"));
          cur.features = features(site.features, cur.features, null, path + ".features");
          next.push(cur);
        }
        out.customSites = next;
      }
    }

    return { settings: out, warnings };
  };

  /** What should run on this hostname, or null. */
  NHTS.matchSite = function matchSite(settings, hostname) {
    for (const p of NHTS.activePlatforms()) {
      if (p.domains.some((d) => NHTS.hostMatches(hostname, d))) {
        const conf = settings.platforms[p.id];
        return conf ? { kind: "platform", id: p.id, name: p.name, platform: p, conf } : null;
      }
    }
    const site = settings.customSites.find((s) => NHTS.hostMatches(hostname, s.domain));
    return site ? { kind: "custom", id: site.domain, name: NHTS.prettyName(site.domain), platform: null, conf: site } : null;
  };

  NHTS.prettyName = function prettyName(domain) {
    const p = NHTS.platformForDomain(domain);
    if (p) return p.name;
    const parts = domain.split(".");
    const base = parts.length > 1 ? parts[parts.length - 2] : domain;
    return base.charAt(0).toUpperCase() + base.slice(1);
  };

  /** Human-readable list of differences, for the "preview changes" step. */
  NHTS.describeChanges = function describeChanges(before, after) {
    const lines = [];
    const onOff = (v) => (v ? "on" : "off");
    if (before.banner.message !== after.banner.message) lines.push(`Banner text → “${after.banner.message}”`);
    if (before.banner.unlockDelaySeconds !== after.banner.unlockDelaySeconds)
      lines.push(`“Keep scrolling” unlocks after ${after.banner.unlockDelaySeconds}s (was ${before.banner.unlockDelaySeconds}s)`);
    const siteLines = (name, a, b, platformId) => {
      if (a.enabled !== b.enabled) lines.push(`${name}: ${b.enabled ? "guarded" : "not guarded"}`);
      if (a.scrollScreens !== b.scrollScreens) lines.push(`${name}: banner after ${b.scrollScreens} screen(s) (was ${a.scrollScreens})`);
      if (a.snoozeMinutes !== b.snoozeMinutes) lines.push(`${name}: “keep scrolling” lasts ${b.snoozeMinutes} min (was ${a.snoozeMinutes})`);
      const defs = NHTS.featuresFor(platformId);
      for (const key of Object.keys(defs)) {
        if (a.features[key] !== b.features[key]) lines.push(`${name}: ${defs[key].label} → ${onOff(b.features[key])}`);
      }
    };
    for (const p of NHTS.activePlatforms()) {
      if (before.platforms[p.id] && after.platforms[p.id]) siteLines(p.name, before.platforms[p.id], after.platforms[p.id], p.id);
    }
    const old = new Map(before.customSites.map((s) => [s.domain, s]));
    const now = new Map(after.customSites.map((s) => [s.domain, s]));
    for (const [d, s] of now) {
      if (!old.has(d)) lines.push(`Add site ${d}`);
      else siteLines(d, old.get(d), s, null);
    }
    for (const d of old.keys()) if (!now.has(d)) lines.push(`Remove site ${d}`);
    return lines;
  };

  /* ---- storage (browser only) ---- */

  NHTS.loadSettings = async function loadSettings() {
    const { settings } = await browser.storage.local.get("settings");
    return NHTS.normalizeSettings(settings).settings;
  };

  NHTS.saveSettings = async function saveSettings(settings) {
    const { settings: clean } = NHTS.normalizeSettings(settings);
    await browser.storage.local.set({ settings: clean });
    return clean;
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
