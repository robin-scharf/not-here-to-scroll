(async () => {
  "use strict";

  const app = document.getElementById("app");
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let host = "";
  try {
    const url = new URL(tab.url);
    if (url.protocol === "http:" || url.protocol === "https:") host = url.hostname;
  } catch (_) {
    /* not a web page */
  }

  let settings = await NHTS.loadSettings();
  let changed = false;

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  };

  const toggle = (checked, label, desc, onChange) => {
    const input = el("input", { type: "checkbox", checked });
    input.addEventListener("change", () => onChange(input.checked));
    return el("label", { className: "toggle" }, input, el("span", {}, el("div", { className: "label", textContent: label }), desc && el("div", { className: "desc", textContent: desc })));
  };

  async function save() {
    settings = await NHTS.saveSettings(settings);
    changed = true;
    render();
  }

  const footer = () => {
    const actions = el("div", { className: "actions" });
    if (changed && host) {
      const reload = el("button", { className: "primary", textContent: "Reload tab to apply" });
      reload.addEventListener("click", () => {
        browser.tabs.reload(tab.id);
        window.close();
      });
      actions.append(reload);
    }
    const all = el("button", { className: "secondary", textContent: "All settings" });
    all.addEventListener("click", () => {
      browser.runtime.openOptionsPage();
      window.close();
    });
    const ai = el("button", { className: "secondary", textContent: "Set up with AI" });
    ai.addEventListener("click", () => {
      browser.tabs.create({ url: browser.runtime.getURL("options/options.html#ai") });
      window.close();
    });
    actions.append(all, ai);
    return actions;
  };

  function render() {
    app.replaceChildren();
    if (!host) {
      app.append(el("h1", { textContent: "Not Here to Scroll" }), el("p", { className: "muted", textContent: "Open a website to guard it." }), footer());
      return;
    }

    const match = NHTS.matchSite(settings, host);
    const domain = NHTS.normalizeDomain(host);

    if (!match) {
      const add = el("button", { className: "primary", textContent: `Guard ${domain || host}` });
      add.disabled = !domain;
      add.addEventListener("click", async () => {
        // Save first without waiting: Firefox may close this popup while it
        // shows the permission prompt. permissions.request() has to be called
        // straight from the click, before any await.
        settings = NHTS.normalizeSettings({ customSites: [...settings.customSites, NHTS.newCustomSite(domain)] }, settings).settings;
        browser.storage.local.set({ settings });
        await browser.permissions.request({ origins: NHTS.originsFor(domain) });
        changed = true;
        render();
      });
      app.append(
        el("h1", { textContent: domain || host }),
        el("p", { className: "muted", textContent: "Not guarded. Firefox will ask to let the add-on run on this site." }),
        el("div", { className: "actions" }, add),
        footer()
      );
      return;
    }

    const conf = match.conf;
    const head = el("div", { className: "head" }, el("h1", { textContent: match.name }));
    const master = el("label", { className: "switch" });
    const masterInput = el("input", { type: "checkbox", checked: conf.enabled });
    masterInput.addEventListener("change", () => {
      conf.enabled = masterInput.checked;
      save();
    });
    master.append(masterInput, conf.enabled ? "On" : "Off");
    head.append(master);
    app.append(head);

    if (conf.enabled) {
      const defs = NHTS.featuresFor(match.kind === "platform" ? match.id : null);
      for (const [key, f] of Object.entries(defs)) {
        app.append(
          toggle(conf.features[key], f.label, null, (v) => {
            conf.features[key] = v;
            save();
          })
        );
      }
    }

    if (match.kind === "custom") {
      const remove = el("button", { className: "danger", textContent: "Stop guarding this site" });
      remove.addEventListener("click", async () => {
        settings.customSites = settings.customSites.filter((s) => s.domain !== match.id);
        await save();
      });
      app.append(el("div", { className: "actions" }, remove));
    }

    app.append(footer());
  }

  render();
})();
