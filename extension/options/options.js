(async () => {
  "use strict";

  const REPO = "https://github.com/robin-scharf/not-here-to-scroll";
  const $ = (id) => document.getElementById(id);
  let settings = await NHTS.loadSettings();
  let pending = null; // settings parsed from the AI answer, waiting for "Apply"

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  };

  const status = (id, text, isError = false) => {
    const s = $(id);
    s.textContent = text;
    s.classList.toggle("error", isError);
    clearTimeout(s._t);
    if (text && !isError) s._t = setTimeout(() => (s.textContent = ""), 2500);
  };

  async function save(statusId = null) {
    settings = await NHTS.saveSettings(settings);
    if (statusId) status(statusId, "Saved");
  }

  const toggle = (checked, label, desc, onChange) => {
    const input = el("input", { type: "checkbox", checked });
    input.addEventListener("change", () => onChange(input.checked));
    return el(
      "label",
      { className: "toggle" },
      input,
      el("span", {}, el("div", { className: "label", textContent: label }), desc ? el("div", { className: "desc", textContent: desc }) : null)
    );
  };

  const numberField = (labelText, value, limit, onChange) => {
    const input = el("input", { type: "number", min: limit.min, max: limit.max, step: limit.min < 1 ? 0.5 : 1, value });
    input.addEventListener("change", () => {
      const n = Number(input.value);
      if (!Number.isFinite(n)) {
        input.value = value;
        return;
      }
      const clamped = Math.min(limit.max, Math.max(limit.min, n));
      input.value = clamped;
      onChange(clamped);
    });
    return el("label", {}, labelText, input);
  };

  const masterSwitch = (checked, onChange) => {
    const input = el("input", { type: "checkbox", checked });
    const text = document.createTextNode(checked ? "On" : "Off");
    input.addEventListener("change", () => {
      text.data = input.checked ? "On" : "Off";
      onChange(input.checked);
    });
    return el("label", { className: "switch" }, input, text);
  };

  function siteCard(title, conf, platformId, extra) {
    const card = el("div", { className: "card" });
    card.append(
      el(
        "div",
        { className: "card-head" },
        el("h3", { textContent: title }),
        masterSwitch(conf.enabled, (v) => {
          conf.enabled = v;
          save();
        })
      )
    );
    for (const [key, f] of Object.entries(NHTS.featuresFor(platformId))) {
      card.append(
        toggle(conf.features[key], f.label, f.description, (v) => {
          conf.features[key] = v;
          save();
        })
      );
    }
    card.append(
      el(
        "div",
        { className: "numbers" },
        numberField("Screens before the banner", conf.scrollScreens, NHTS.LIMITS.scrollScreens, (v) => {
          conf.scrollScreens = v;
          save();
        }),
        numberField("“Keep scrolling” minutes", conf.snoozeMinutes, NHTS.LIMITS.snoozeMinutes, (v) => {
          conf.snoozeMinutes = Math.round(v);
          save();
        })
      )
    );
    if (extra) card.append(extra);
    return card;
  }

  function renderPlatforms() {
    const box = $("platforms");
    box.replaceChildren();
    for (const p of Object.values(NHTS.platforms)) {
      if (p.comingSoon) {
        box.append(
          el(
            "div",
            { className: "card soon" },
            el("div", { className: "card-head" }, el("h3", { textContent: p.name }), el("span", { className: "pill", textContent: "Coming soon" })),
            el(
              "p",
              { className: "muted small" },
              "Not supported yet. ",
              el("a", { href: REPO + "/blob/main/CONTRIBUTING.md", target: "_blank", rel: "noopener", textContent: "Help build it" })
            )
          )
        );
        continue;
      }
      const tips = p.tips.length
        ? el(
            "div",
            {},
            ...p.tips.map((tip) =>
              el("p", { className: "notice" }, tip.text + " ", el("a", { href: tip.url, target: "_blank", rel: "noopener", textContent: tip.linkText }))
            )
          )
        : null;
      box.append(siteCard(p.name, settings.platforms[p.id], p.id, tips));
    }
  }

  async function renderCustom() {
    const box = $("custom");
    box.replaceChildren();
    if (!settings.customSites.length) {
      box.append(el("p", { className: "muted" }, "No sites yet. Add one below, or from the toolbar button while you're on the site."));
      return;
    }
    for (const site of settings.customSites) {
      const origins = NHTS.originsFor(site.domain);
      const allowed = await browser.permissions.contains({ origins });
      const extra = el("div", { className: "row" });
      if (!allowed) {
        const allow = el("button", { className: "primary", type: "button", textContent: "Allow access" });
        allow.addEventListener("click", async () => {
          if (await browser.permissions.request({ origins })) renderCustom();
        });
        extra.append(el("span", { className: "notice", textContent: "Firefox hasn't given access to this site yet." }), allow);
      }
      const remove = el("button", { className: "danger", type: "button", textContent: "Remove" });
      remove.addEventListener("click", async () => {
        settings.customSites = settings.customSites.filter((s) => s !== site);
        await save();
        browser.permissions.remove({ origins }).catch(() => {});
        renderCustom();
      });
      extra.append(remove);
      box.append(siteCard(site.domain, site, null, extra));
    }
  }

  function renderBanner() {
    $("message").value = settings.banner.message;
    $("unlock").value = settings.banner.unlockDelaySeconds;
  }

  function renderAll() {
    renderPlatforms();
    renderCustom();
    renderBanner();
  }

  /* ---- add a site ---- */

  $("add-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("add-domain");
    const domain = NHTS.normalizeDomain(input.value);
    if (!domain) return status("add-status", "Enter a site like reddit.com", true);
    const platform = NHTS.platformForDomain(domain);
    if (platform) return status("add-status", `${platform.name} is already built in above.`, true);
    if (settings.customSites.some((s) => s.domain === domain)) return status("add-status", `${domain} is already in your list.`, true);
    // Ask first, straight from the click.
    const granted = await browser.permissions.request({ origins: NHTS.originsFor(domain) });
    settings.customSites.push(NHTS.newCustomSite(domain));
    await save();
    input.value = "";
    status("add-status", granted ? `Added ${domain}. Reload its tab to start.` : `Added ${domain}, but Firefox access was declined.`, !granted);
    renderCustom();
  });

  /* ---- banner ---- */

  $("message").addEventListener("change", async () => {
    settings = NHTS.normalizeSettings({ banner: { message: $("message").value } }, settings).settings;
    await save("banner-status");
    renderBanner();
  });
  $("unlock").addEventListener("change", async () => {
    settings = NHTS.normalizeSettings({ banner: { unlockDelaySeconds: Number($("unlock").value) } }, settings).settings;
    await save("banner-status");
    renderBanner();
  });
  $("clear-snoozes").addEventListener("click", async () => {
    await browser.storage.local.set({ snoozes: {} });
    status("banner-status", "Timers ended");
  });

  /* ---- AI ---- */

  const copy = async (text, statusId, done) => {
    try {
      await navigator.clipboard.writeText(text);
      status(statusId, done);
    } catch (_) {
      status(statusId, "Couldn't copy. Select and copy the text manually.", true);
    }
  };

  $("copy-prompt").addEventListener("click", () => {
    copy(NHTS.buildAiPrompt(settings, $("wish").value), "copy-status", "Copied. Paste it into your AI assistant.");
  });

  $("preview").addEventListener("click", () => {
    $("changes").replaceChildren();
    $("warnings").replaceChildren();
    $("apply").disabled = true;
    pending = null;
    let parsed;
    try {
      parsed = NHTS.parseAiAnswer($("answer").value);
    } catch (err) {
      return status("answer-status", err.message, true);
    }
    const { settings: next, warnings } = NHTS.normalizeSettings(parsed, settings);
    const lines = NHTS.describeChanges(settings, next);
    for (const w of warnings) $("warnings").append(el("li", { textContent: w }));
    if (!lines.length) return status("answer-status", "No changes compared to your current settings.");
    for (const l of lines) $("changes").append(el("li", { textContent: l }));
    pending = next;
    $("apply").disabled = false;
    status("answer-status", `${lines.length} change${lines.length === 1 ? "" : "s"}. Check them, then Apply.`);
  });

  $("apply").addEventListener("click", async () => {
    if (!pending) return;
    settings = pending;
    pending = null;
    await save();
    $("apply").disabled = true;
    $("changes").replaceChildren();
    $("answer").value = "";
    status("answer-status", "Applied. Reload open tabs to see the changes.");
    renderAll();
  });

  /* ---- backup ---- */

  $("export").addEventListener("click", () => {
    copy(JSON.stringify(settings, null, 2), "export-status", "Settings copied.");
  });

  // Changes from the popup show up here too.
  browser.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "local" || !changes.settings) return;
    const next = NHTS.normalizeSettings(changes.settings.newValue).settings;
    if (JSON.stringify(next) === JSON.stringify(settings)) return;
    settings = next;
    renderAll();
  });

  renderAll();
  if (location.hash === "#ai") $("wish").focus();
})();
