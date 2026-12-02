/*
 * Not Here to Scroll: small DOM helpers shared by platform features.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;
  const tasks = [];
  let observer = null;
  let pending = false;

  const text = (el) => (el && (el.textContent || "")).replace(/\s+/g, " ").trim();

  function run() {
    pending = false;
    for (const task of tasks) {
      try {
        task();
      } catch (err) {
        console.debug("[Not Here to Scroll]", err);
      }
    }
  }

  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(run, 200);
  }

  function ensureStyle() {
    if (document.getElementById("nhts-style")) return;
    const style = document.createElement("style");
    style.id = "nhts-style";
    style.textContent = `
      [data-nhts-hidden] { display: none !important; }
      [data-nhts-replaced] > * { display: none !important; }
      [data-nhts-replaced]::before {
        content: attr(data-nhts-replaced); display: block; padding: 32px 16px;
        text-align: center; font: 15px/1.5 system-ui, sans-serif; color: #6b736f;
      }
      [data-nhts-collapsed]:not([data-nhts-expanded]) { min-height: 0 !important; height: auto !important; padding-top: 0 !important; padding-bottom: 0 !important; }
      [data-nhts-collapsed]:not([data-nhts-expanded]) > * { display: none !important; }
      [data-nhts-collapsed]:not([data-nhts-expanded])::before {
        content: attr(data-nhts-collapsed); display: block; margin: 4px 0; padding: 6px 12px;
        font: 12px/1.4 system-ui, sans-serif; color: #7a817e; cursor: pointer;
        border: 1px dashed rgba(127, 127, 127, .45); border-radius: 8px;
      }`;
    (document.head || document.documentElement).appendChild(style);
  }

  function start() {
    if (observer) return;
    ensureStyle();
    // A click on a collapsed item (its content is hidden, so the click lands
    // on the item itself) shows it again.
    document.addEventListener(
      "click",
      (e) => {
        const el = e.target;
        if (el && el.hasAttribute && el.hasAttribute("data-nhts-collapsed") && !el.hasAttribute("data-nhts-expanded")) {
          el.setAttribute("data-nhts-expanded", "");
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );
    observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    schedule();
  }

  NHTS.dom = {
    text,

    /** Run fn now and whenever the page changes (throttled). */
    watch(fn) {
      tasks.push(fn);
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
      else start();
      schedule();
    },

    hide(el) {
      if (el && !el.hasAttribute("data-nhts-hidden")) el.setAttribute("data-nhts-hidden", "");
    },

    /** Hide an element's content and show a short note in its place. */
    replace(el, note) {
      if (el && el.getAttribute("data-nhts-replaced") !== note) el.setAttribute("data-nhts-replaced", note);
    },

    unreplace(el) {
      if (el) el.removeAttribute("data-nhts-replaced");
    },

    /** Fold an item down to a one-line label; clicking the label unfolds it. */
    collapse(el, label) {
      if (el && !el.hasAttribute("data-nhts-collapsed")) {
        el.setAttribute("data-nhts-collapsed", label + " · click to show");
      }
    },

    /** True if el contains a short element whose whole text matches re. */
    hasLabel(el, re) {
      for (const node of el.querySelectorAll("span, div, p, a, h2, h3")) {
        if (node.children.length > 2) continue;
        const t = text(node);
        if (t.length > 0 && t.length < 120 && re.test(t)) return true;
      }
      return false;
    },

    /** Call fn(path) now and after each in-page navigation. */
    onRouteChange(fn) {
      let last = location.pathname;
      fn(last);
      setInterval(() => {
        if (location.pathname !== last) {
          last = location.pathname;
          fn(last);
        }
      }, 400);
    },
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
