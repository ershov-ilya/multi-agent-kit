// A player for clips on a page. The markup is in player.html. No dependencies, several clips are fine.
(function () {
  'use strict';
  const LOAD_TIMEOUT = 12000;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-video]').forEach((root) => {
    const video = root.querySelector('video');
    const screen = root.querySelector('[data-video-screen]');
    const button = root.querySelector('[data-video-play]');
    const fallback = root.querySelector('[data-video-fallback]');
    if (!video || !screen || !button || !fallback) return;
    let timer = null;

    function available(ok) {
      clearTimeout(timer);
      screen.hidden = !ok;
      fallback.hidden = ok;
    }

    // Before the start the only button is ours. Without the script the native ones stay: controls is in the markup.
    function idle() {
      video.controls = false;
      button.hidden = false;
    }

    function start() {
      button.hidden = true;
      video.controls = true;
      // Count only after an attempt to start: with preload="none" nothing loads before it.
      clearTimeout(timer);
      if (video.readyState === 0) {
        timer = setTimeout(() => { if (video.readyState === 0) available(false); }, LOAD_TIMEOUT);
      }
      const started = video.play();
      if (started) {
        started.catch((e) => {
          if (!e || e.name !== 'NotAllowedError') return;
          clearTimeout(timer); // the browser blocked autoplay, this is not a loading failure
          idle();
        });
      }
    }

    button.addEventListener('click', () => {
      start();
      video.focus(); // the button is gone, the focus must not be lost
    });
    video.addEventListener('error', () => available(false));
    video.addEventListener('loadedmetadata', () => available(true)); // loaded later: bring the clip back

    idle();
    if (root.hasAttribute('data-video-autoplay') && !calm && 'IntersectionObserver' in window) {
      video.muted = true; // autoplay with sound is blocked
      const seen = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect(); // once: do not resume after a manual pause
        if (!button.hidden) start();
      }, { threshold: 0.25 });
      seen.observe(screen);
    }
  });
})();
