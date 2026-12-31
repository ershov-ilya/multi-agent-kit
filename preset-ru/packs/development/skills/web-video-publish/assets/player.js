// Плеер для роликов на странице. Разметка — player.html. Без зависимостей, роликов может быть несколько.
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

    // До запуска одна кнопка — наша. Без скрипта остаются штатные: атрибут controls есть в разметке.
    function idle() {
      video.controls = false;
      button.hidden = false;
    }

    function start() {
      button.hidden = true;
      video.controls = true;
      // Отсчёт — только после попытки запуска: при preload="none" до неё ничего и не грузится.
      clearTimeout(timer);
      if (video.readyState === 0) {
        timer = setTimeout(() => { if (video.readyState === 0) available(false); }, LOAD_TIMEOUT);
      }
      const started = video.play();
      if (started) {
        started.catch((e) => {
          if (!e || e.name !== 'NotAllowedError') return;
          clearTimeout(timer); // браузер запретил автозапуск — это не сбой загрузки
          idle();
        });
      }
    }

    button.addEventListener('click', () => {
      start();
      video.focus(); // кнопка исчезла, фокус не должен потеряться
    });
    video.addEventListener('error', () => available(false));
    video.addEventListener('loadedmetadata', () => available(true)); // загрузился позже — вернуть ролик

    idle();
    if (root.hasAttribute('data-video-autoplay') && !calm && 'IntersectionObserver' in window) {
      video.muted = true; // со звуком автозапуск запрещён
      const seen = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect(); // один раз: после ручной паузы не возобновлять
        if (!button.hidden) start();
      }, { threshold: 0.25 });
      seen.observe(screen);
    }
  });
})();
