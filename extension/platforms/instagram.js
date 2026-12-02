/*
 * Instagram.
 *
 * Layout notes (checked December 2026, desktop, English UI):
 * - The window scrolls. Feed posts are <article> elements.
 * - Suggested posts are articles containing a "Suggested for you" label.
 * - Navigation links have stable addresses: a[href="/reels/"], a[href="/explore/"].
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;
  const SUGGESTED = /^(Suggested for you|Suggested posts|Vorgeschlagen für dich|Vorgeschlagene Beiträge)$/i;

  function hideSection(prefix, name) {
    return function run() {
      NHTS.dom.watch(() => {
        for (const a of document.querySelectorAll(`a[href="${prefix}"]`)) NHTS.dom.hide(a);
        const main = document.querySelector("main");
        if (!main) return;
        if (location.pathname.startsWith(prefix)) {
          NHTS.dom.replace(main, `${name} hidden by Not Here to Scroll.`);
          for (const v of main.querySelectorAll("video")) v.pause();
        } else if (main.hasAttribute("data-nhts-replaced")) {
          NHTS.dom.unreplace(main);
        }
      });
    };
  }

  NHTS.definePlatform({
    id: "instagram",
    name: "Instagram",
    domains: ["instagram.com"],
    scrollRoutes: [/^\/$/, /^\/reels\//, /^\/explore\//],
    features: {
      hideSuggestedPosts: {
        label: "Fold away suggested posts",
        description: "Posts from accounts you don't follow shrink to a one-line note you can click open.",
        default: true,
        run() {
          NHTS.dom.watch(() => {
            for (const post of document.querySelectorAll("article")) {
              if (!post.hasAttribute("data-nhts-collapsed") && NHTS.dom.hasLabel(post, SUGGESTED)) {
                NHTS.dom.collapse(post, "Suggested post");
              }
            }
          });
        },
      },
      hideReels: {
        label: "Hide Reels",
        description: "Removes the Reels link and blanks the Reels page.",
        default: false,
        run: hideSection("/reels/", "Reels"),
      },
      hideExplore: {
        label: "Hide Explore",
        description: "Removes the Explore link and blanks the Explore page.",
        default: false,
        run: hideSection("/explore/", "Explore"),
      },
    },
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
