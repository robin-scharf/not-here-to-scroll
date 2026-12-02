// Writes docs/settings.schema.json from the feature registry.
// `node scripts/generate-schema.mjs --check` fails if the file is out of date.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadCore } from "./load-core.mjs";

const OUT = fileURLToPath(new URL("../docs/settings.schema.json", import.meta.url));

export function buildSchema(NHTS) {
  const L = NHTS.LIMITS;
  const featureProps = (platformId) => {
    const props = {};
    for (const [key, f] of Object.entries(NHTS.featuresFor(platformId))) {
      props[key] = { type: "boolean", default: f.default, title: f.label, description: f.description };
    }
    return { type: "object", additionalProperties: false, properties: props };
  };
  const siteProps = (platformId) => ({
    enabled: { type: "boolean", default: true },
    scrollScreens: {
      type: "number",
      minimum: L.scrollScreens.min,
      maximum: L.scrollScreens.max,
      default: L.scrollScreens.default,
      description: "Screen heights you may scroll before the banner appears.",
    },
    snoozeMinutes: {
      type: "integer",
      minimum: L.snoozeMinutes.min,
      maximum: L.snoozeMinutes.max,
      default: L.snoozeMinutes.default,
      description: "How long “keep scrolling” lasts.",
    },
    features: featureProps(platformId),
  });

  const platforms = {};
  for (const p of NHTS.activePlatforms()) {
    platforms[p.id] = {
      type: "object",
      title: p.name,
      description: `Applies to ${p.domains.join(", ")} and subdomains.`,
      additionalProperties: false,
      properties: siteProps(p.id),
    };
  }

  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://github.com/robin-scharf/not-here-to-scroll/blob/main/docs/settings.schema.json",
    title: "Not Here to Scroll settings",
    description:
      "Generated from extension/core and extension/platforms by scripts/generate-schema.mjs. Do not edit by hand.",
    type: "object",
    additionalProperties: false,
    properties: {
      version: { const: NHTS.SETTINGS_VERSION },
      banner: {
        type: "object",
        additionalProperties: false,
        properties: {
          message: {
            type: "string",
            maxLength: L.messageLength,
            default: NHTS.DEFAULT_MESSAGE,
            description: "{site} is replaced by the site name.",
          },
          unlockDelaySeconds: {
            type: "integer",
            minimum: L.unlockDelaySeconds.min,
            maximum: L.unlockDelaySeconds.max,
            default: L.unlockDelaySeconds.default,
          },
        },
      },
      platforms: { type: "object", additionalProperties: false, properties: platforms },
      customSites: {
        type: "array",
        maxItems: L.customSites,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["domain"],
          properties: Object.assign(
            { domain: { type: "string", description: "Registrable domain such as reddit.com; subdomains are included." } },
            siteProps(null)
          ),
        },
      },
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = JSON.stringify(buildSchema(loadCore()), null, 2) + "\n";
  if (process.argv.includes("--check")) {
    const current = readFileSync(OUT, "utf8");
    if (current !== text) {
      console.error("docs/settings.schema.json is out of date. Run: npm run schema");
      process.exit(1);
    }
    console.log("docs/settings.schema.json is up to date.");
  } else {
    writeFileSync(OUT, text);
    console.log("Wrote docs/settings.schema.json");
  }
}
