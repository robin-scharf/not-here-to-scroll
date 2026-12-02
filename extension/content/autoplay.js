/*
 * Not Here to Scroll: stop autoplay. A video may only play if a click or tap
 * happened just before. Scrolling by wheel, keys or touch doesn't count.
 */
(function (root) {
  "use strict";

  const NHTS = root.NHTS;

  NHTS.blockAutoplay = function blockAutoplay() {
    let lastGesture = 0;
    const mark = () => (lastGesture = Date.now());
    window.addEventListener("pointerdown", mark, true);
    window.addEventListener("click", mark, true);
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter" || e.key === "k") mark();
      },
      true
    );

    const userStarted = () => Date.now() - lastGesture < 1500;

    // 'play' doesn't bubble; a capturing listener on window still sees it.
    window.addEventListener(
      "play",
      (e) => {
        const media = e.target;
        if (!(media instanceof HTMLMediaElement)) return;
        if (userStarted()) {
          media.dataset.nhtsUserPlayed = "1";
          return;
        }
        if (!media.dataset.nhtsUserPlayed) media.pause();
      },
      true
    );

    NHTS.dom.watch(() => {
      for (const m of document.querySelectorAll("video[autoplay], audio[autoplay]")) {
        m.autoplay = false;
        m.removeAttribute("autoplay");
        if (!m.dataset.nhtsUserPlayed && !m.paused) m.pause();
      }
    });
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
