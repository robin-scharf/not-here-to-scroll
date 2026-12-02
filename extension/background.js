/*
 * Not Here to Scroll: background script.
 *
 * LinkedIn and Instagram get the content scripts from the manifest. Sites
 * people add themselves get them here, once Firefox has granted access.
 */
"use strict";

const CONTENT_JS = browser.runtime.getManifest().content_scripts[0].js.map((file) => ({ file }));
let registrations = [];
let syncing = Promise.resolve();

async function registerCustomSites() {
  for (const r of registrations) {
    try {
      await r.unregister();
    } catch (_) {
      /* already gone */
    }
  }
  registrations = [];
  const settings = await NHTS.loadSettings();
  for (const site of settings.customSites) {
    if (!site.enabled) continue;
    const origins = NHTS.originsFor(site.domain);
    if (!(await browser.permissions.contains({ origins }))) continue;
    registrations.push(
      await browser.contentScripts.register({ matches: origins, js: CONTENT_JS, runAt: "document_start" })
    );
  }
}

function sync() {
  syncing = syncing.then(registerCustomSites, registerCustomSites);
  return syncing;
}

browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings) sync();
});
browser.permissions.onAdded.addListener(sync);
browser.permissions.onRemoved.addListener(sync);

browser.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") {
    await NHTS.saveSettings(NHTS.defaultSettings());
    browser.runtime.openOptionsPage();
  }
});

browser.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === "nhts:closeTab" && sender.tab) return browser.tabs.remove(sender.tab.id);
  return undefined;
});

sync();
