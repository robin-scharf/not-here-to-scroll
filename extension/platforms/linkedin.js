/*
 * LinkedIn.
 *
 * Layout notes (checked December 2026, desktop, English UI):
 * - The home feed is div[data-testid="mainFeed"]; each post is a
 *   [role="listitem"] inside it. Thanks to LinkedIn Feed Blocker (MIT) for
 *   documenting the feed container.
 * - The page scrolls inside main#workspace, not the window.
 * - The right column is aside[aria-label="Aside"] (games, ads, news).
 * - There is currently no "Sort by" menu on the feed for many accounts, and
 *   ?sortBy=RECENT is ignored. sortRecent only acts if the menu shows up.
 * - Post labels ("Promoted", "Suggested", "X likes this") are matched by
 *   their exact text, an approach also used by JLI LinkedIn Declutter.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;
  const FEED = '[data-testid="mainFeed"]';
  const posts = () => document.querySelectorAll(FEED + ' [role="listitem"]');
  const isFeed = () => /^\/feed\/?$/.test(location.pathname);

  const PROMOTED = /^(Promoted|Sponsored|Gesponsert|Anzeige)(\s+by\b.*)?$/i;
  const SUGGESTED = /^(Suggested|Vorgeschlagen|Empfohlen)$/i;
  const REACTION =
    /\b(likes|loves|celebrates|supports) this$|\b(finds|found) this (insightful|funny)$|\b(gefällt das|feiert das|unterstützt das|findet das (hilfreich|lustig|aufschlussreich))$/i;
  const AGE = /(\d+)\s?(m|h|d|w|mo|yr)\s*[•·]/;

  function collapseWhere(test, label) {
    NHTS.dom.watch(() => {
      if (!isFeed()) return;
      for (const post of posts()) {
        if (!post.hasAttribute("data-nhts-collapsed") && test(post)) NHTS.dom.collapse(post, label);
      }
    });
  }

  NHTS.definePlatform({
    id: "linkedin",
    name: "LinkedIn",
    domains: ["linkedin.com"],
    scrollRoutes: [/^\/feed\/?$/],
    features: {
      hidePromoted: {
        label: "Fold away promoted posts",
        description: "Ads in the feed shrink to a one-line note you can click open.",
        default: true,
        run() {
          collapseWhere((p) => NHTS.dom.hasLabel(p, PROMOTED), "Promoted post");
        },
      },
      hideSuggested: {
        label: "Fold away suggested posts",
        description: "Posts from people you don't follow, which LinkedIn marks as Suggested.",
        default: true,
        run() {
          collapseWhere((p) => NHTS.dom.hasLabel(p, SUGGESTED), "Suggested post");
        },
      },
      hideReactionPosts: {
        label: "Fold away “X likes this” posts",
        description: "Posts that only show up because someone in your network reacted to them.",
        default: false,
        run() {
          collapseWhere((p) => NHTS.dom.hasLabel(p, REACTION), "Someone reacted to this");
        },
      },
      onlyRecent: {
        label: "Fold away posts older than a day",
        description:
          "LinkedIn no longer lets you sort the feed by date. This folds every post that is a day or more old, so only recent ones stay open.",
        default: false,
        run() {
          collapseWhere((p) => {
            const m = NHTS.dom.text(p).match(AGE);
            return !!m && /^(d|w|mo|yr)$/.test(m[2]);
          }, "Older post");
        },
      },
      sortRecent: {
        label: "Pick “Recent” when LinkedIn offers a sort menu",
        description:
          "If your feed shows a Sort by menu, switch it to Recent. LinkedIn has removed this menu for many accounts; then this does nothing.",
        default: true,
        run() {
          let done = false;
          NHTS.dom.watch(() => {
            if (done || !isFeed()) return;
            const button = [...document.querySelectorAll('button, [role="button"]')].find((b) =>
              /^(sort by|sortieren nach)/i.test(NHTS.dom.text(b))
            );
            if (!button) return;
            done = true;
            if (/recent|neueste/i.test(NHTS.dom.text(button))) return;
            button.click();
            let tries = 0;
            const pick = setInterval(() => {
              const scope =
                document.getElementById(button.getAttribute("aria-controls") || "") ||
                button.closest('[class*="dropdown"]') ||
                (button.parentElement && button.parentElement.parentElement);
              const option =
                scope &&
                [...scope.querySelectorAll('[role="menuitem"], [role="option"], li, button, span')].find(
                  (el) => el !== button && /^(recent|neueste)$/i.test(NHTS.dom.text(el))
                );
              if (option) option.click();
              if (option || ++tries > 20) clearInterval(pick);
            }, 150);
          });
        },
      },
      hideFeed: {
        label: "Hide the home feed completely",
        description: "The feed disappears. Messages, notifications, search, jobs and profiles still work.",
        default: false,
        run() {
          NHTS.dom.watch(() => {
            const feed = document.querySelector(FEED);
            if (feed && isFeed()) NHTS.dom.replace(feed, "Feed hidden by Not Here to Scroll. Messages, search and notifications still work.");
          });
        },
      },
      hideRightRail: {
        label: "Hide the right-hand column",
        description: "Removes the news, games and ads column next to the feed.",
        default: false,
        run() {
          NHTS.dom.watch(() => {
            for (const el of document.querySelectorAll('aside[aria-label="Aside"], aside:has(a[href^="/games"])')) NHTS.dom.hide(el);
          });
        },
      },
    },
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
