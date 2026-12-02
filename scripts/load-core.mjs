// Loads the extension's plain browser scripts into Node so tests and the
// schema generator use exactly the code that ships.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const EXT = fileURLToPath(new URL("../extension/", import.meta.url));

export const CORE_FILES = [
  "core/registry.js",
  "core/settings.js",
  "core/ai.js",
  "platforms/linkedin.js",
  "platforms/instagram.js",
  "platforms/coming-soon.js",
];

export function loadCore() {
  const context = vm.createContext({ URL, console });
  context.globalThis = context;
  for (const file of CORE_FILES) {
    vm.runInContext(readFileSync(EXT + file, "utf8"), context, { filename: file });
  }
  return context.NHTS;
}
