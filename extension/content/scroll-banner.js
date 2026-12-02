/*
 * Not Here to Scroll: the "did you really come here to scroll?" banner.
 *
 * Counts how far you scroll down, on the page or inside a scrolling panel
 * (LinkedIn scrolls inside <main>). Only scrolling that follows your own
 * wheel, touch or key input counts, so restored scroll positions and chats
 * jumping to their latest message don't trigger it.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;

  NHTS.scrollBanner = function scrollBanner(match, settings, snoozes) {
    const conf = match.conf;
    const routes = match.platform && match.platform.scrollRoutes;
    const onCountedRoute = () => !routes || routes.some((re) => re.test(location.pathname));

    let scrolled = 0;
    let overlay = null;
    let lastInput = 0;
    let lastScroller = null;
    const lastPos = new WeakMap();
    const limit = () => conf.scrollScreens * window.innerHeight;
    const snoozedUntil = () => (snoozes && snoozes[match.id]) || 0;

    browser.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.snoozes) snoozes = changes.snoozes.newValue || {};
    });

    const markInput = () => (lastInput = Date.now());
    window.addEventListener("wheel", markInput, { capture: true, passive: true });
    window.addEventListener("touchmove", markInput, { capture: true, passive: true });
    window.addEventListener(
      "keydown",
      (e) => {
        if (SCROLL_KEYS.has(e.key)) markInput();
      },
      true
    );

    window.addEventListener(
      "scroll",
      (e) => {
        const el =
          e.target === document || e.target === window
            ? document.scrollingElement || document.documentElement
            : e.target;
        if (!el || typeof el.scrollTop !== "number") return;
        const y = el.scrollTop;
        const prev = lastPos.has(el) ? lastPos.get(el) : y; // first sighting is the baseline
        lastPos.set(el, y);
        if (y <= prev || Date.now() - lastInput > 1000 || !onCountedRoute()) return;
        scrolled += y - prev;
        lastScroller = el;
        check();
      },
      { capture: true, passive: true }
    );

    // Going elsewhere on the site (feed → messages) starts the count again.
    NHTS.dom.onRouteChange(() => {
      scrolled = 0;
    });

    function check() {
      if (overlay) return;
      if (snoozedUntil() > Date.now()) {
        scrolled = 0;
        return;
      }
      if (scrolled >= limit()) show();
    }

    /* ---- scroll lock while the banner is up ---- */

    const SCROLL_KEYS = new Set([" ", "ArrowDown", "ArrowUp", "PageDown", "PageUp", "End", "Home"]);
    const stop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    // Space and Enter still reach the banner's own buttons.
    const stopKeys = (e) => {
      if (!SCROLL_KEYS.has(e.key)) return;
      if (overlay && e.composedPath().includes(overlay)) return;
      stop(e);
    };
    const lockStyle = document.createElement("style");
    lockStyle.textContent = "html, body { overflow: hidden !important; overscroll-behavior: none !important; }";
    let lockedEl = null;
    let lockedOverflow = "";

    function lock() {
      window.addEventListener("wheel", stop, { capture: true, passive: false });
      window.addEventListener("touchmove", stop, { capture: true, passive: false });
      window.addEventListener("keydown", stopKeys, true);
      document.documentElement.appendChild(lockStyle);
      if (lastScroller && lastScroller !== document.scrollingElement && lastScroller.style) {
        lockedEl = lastScroller;
        lockedOverflow = lockedEl.style.overflow;
        lockedEl.style.overflow = "hidden";
      }
      for (const m of document.querySelectorAll("video, audio")) m.pause();
    }

    function unlock() {
      window.removeEventListener("wheel", stop, true);
      window.removeEventListener("touchmove", stop, true);
      window.removeEventListener("keydown", stopKeys, true);
      lockStyle.remove();
      if (lockedEl) lockedEl.style.overflow = lockedOverflow;
      lockedEl = null;
    }

    /* ---- the banner ---- */

    function show() {
      const message = (settings.banner.message || NHTS.DEFAULT_MESSAGE).replace(/\{site\}/g, match.name);
      const screens = Math.max(1, Math.round(scrolled / window.innerHeight));
      const minutes = conf.snoozeMinutes;
      let wait = settings.banner.unlockDelaySeconds;

      overlay = document.createElement("div");
      overlay.setAttribute("data-not-here-to-scroll", "");
      const shadow = overlay.attachShadow({ mode: "closed" });
      buildBanner(shadow);
      const $ = (id) => shadow.getElementById(id);

      $("title").textContent = message;
      $("sub").textContent = `That's about ${screens} screen${screens === 1 ? "" : "s"} of scrolling.`;

      const snooze = $("snooze");
      const label = () =>
        wait > 0 ? `Yes, let me scroll for ${minutes} min (${wait}s)` : `Yes, let me scroll for ${minutes} min`;
      snooze.textContent = label();
      snooze.disabled = wait > 0;
      const timer = setInterval(() => {
        wait -= 1;
        snooze.textContent = label();
        if (wait <= 0) {
          snooze.disabled = false;
          clearInterval(timer);
        }
      }, 1000);

      $("leave").addEventListener("click", () => browser.runtime.sendMessage({ type: "nhts:closeTab" }));

      $("top").addEventListener("click", () => {
        clearInterval(timer);
        hide();
        const el = lastScroller || document.scrollingElement;
        if (el) {
          el.scrollTop = 0;
          lastPos.set(el, 0);
        }
        window.scrollTo({ top: 0 });
      });

      snooze.addEventListener("click", async () => {
        if (snooze.disabled) return;
        clearInterval(timer);
        snoozes = Object.assign({}, snoozes, { [match.id]: Date.now() + minutes * 60 * 1000 });
        hide();
        await browser.storage.local.set({ snoozes });
      });

      document.documentElement.appendChild(overlay);
      lock();
      $("top").focus();
    }

    function hide() {
      unlock();
      if (overlay) overlay.remove();
      overlay = null;
      scrolled = 0;
    }
  };

  const BANNER_CSS = `
      :host { all: initial; }
      .backdrop {
        position: fixed; inset: 0; z-index: 2147483647;
        display: flex; align-items: center; justify-content: center;
        padding: 24px; box-sizing: border-box;
        background: rgba(12, 18, 16, .82); backdrop-filter: blur(14px);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        animation: fade .2s ease-out;
      }
      @keyframes fade { from { opacity: 0 } to { opacity: 1 } }
      .card {
        width: 100%; max-width: 560px; box-sizing: border-box;
        background: #fffdf8; color: #1b1f1d; border-radius: 20px;
        padding: 36px 32px 28px; text-align: center;
        box-shadow: 0 24px 80px rgba(0, 0, 0, .45);
      }
      .emoji { font-size: 44px; line-height: 1; margin-bottom: 12px; }
      h1 { font-size: 28px; line-height: 1.2; margin: 0 0 10px; font-weight: 750; }
      p { font-size: 16px; line-height: 1.5; margin: 0 0 24px; color: #4a524e; }
      .actions { display: flex; flex-direction: column; gap: 10px; }
      button {
        font: inherit; font-size: 16px; font-weight: 600; cursor: pointer;
        border-radius: 12px; padding: 13px 18px; border: 1px solid transparent;
      }
      .primary { background: #1f6f5c; color: #fff; }
      .primary:hover { background: #185a4a; }
      .secondary { background: #eef3f1; color: #1b1f1d; border-color: #d6e0dc; }
      .secondary:hover { background: #e2ebe7; }
      .ghost { background: transparent; color: #6b736f; font-weight: 500; font-size: 14px; }
      .ghost:disabled { cursor: not-allowed; opacity: .6; }
      .ghost:not(:disabled):hover { color: #1b1f1d; text-decoration: underline; }
      @media (prefers-color-scheme: dark) {
        .card { background: #1b201e; color: #e9eeec; }
        p { color: #a9b2ae; }
        .secondary { background: #262d2b; color: #e9eeec; border-color: #36403d; }
        .ghost { color: #9aa39f; }
        .ghost:not(:disabled):hover { color: #e9eeec; }
      }
    `;

  function buildBanner(shadow) {
    const make = (tag, attrs = {}, ...children) => {
      const node = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      node.append(...children);
      return node;
    };
    const style = document.createElement("style");
    style.textContent = BANNER_CSS;
    shadow.append(
      style,
      make(
        "div",
        { class: "backdrop", role: "dialog", "aria-modal": "true", "aria-labelledby": "title" },
        make(
          "div",
          { class: "card" },
          make("div", { class: "emoji", "aria-hidden": "true" }, "🫠"),
          make("h1", { id: "title" }),
          make("p", { id: "sub" }),
          make(
            "div",
            { class: "actions" },
            make("button", { class: "primary", id: "leave" }, "No, close this tab"),
            make("button", { class: "secondary", id: "top" }, "Back to the top, I'll do what I came for"),
            make("button", { class: "ghost", id: "snooze", disabled: "" })
          )
        )
      )
    );
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
