'use strict';

// An early click can queue its goal before the deferred counter loads.
if (location.origin === 'https://stageclick.granstel.ru') {
  const id = 116014892;
  function startMetrika() {
    if (window.ym) return;
    const ym = window.ym = function () {
      (ym.a = ym.a || []).push(arguments);
    };
    ym.l = Date.now();
    ym(id, 'init', {
      webvisor: true,
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.fetchPriority = 'low';
    tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + id;
    document.head.append(tag);
  }

  for (const link of document.querySelectorAll('a[download]')) {
    link.addEventListener('click', () => {
      startMetrika();
      window.ym(id, 'reachGoal', 'stageclick_apk_click');
    });
  }

  window.addEventListener('load', () => {
    if (window.requestIdleCallback) window.requestIdleCallback(startMetrika, { timeout: 1500 });
    else setTimeout(startMetrika, 0);
  }, { once: true });
}
