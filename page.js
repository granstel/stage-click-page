'use strict';

const wave = document.querySelector('.wave');
const peaks = [
  1, 2, 1, 3, 2, 5, 4, 2, 6, 9, 5, 8, 4, 11, 7, 5, 10, 16, 7, 11, 21, 31, 17, 26, 12, 8, 19, 10, 5, 8, 4, 7,
  16, 11, 28, 21, 12, 9, 5, 12, 22, 18, 38, 27, 19, 11, 21, 10, 6, 3, 8, 5, 2, 5, 1, 3, 1,
];
const bars = [...peaks, ...peaks.reverse()];

// Draw once at the physical pixel grid. Only the whole waveform scales vertically.
function drawWave() {
  const scale = window.devicePixelRatio || 1;
  const { left, right } = wave.getBoundingClientRect();
  const width = Math.round(right * scale) - Math.round(left * scale);
  const height = Math.round(wave.clientHeight * scale);
  if (!width || !height || (wave.width === width && wave.height === height)) return;
  wave.width = width;
  wave.height = height;
  const ctx = wave.getContext('2d');
  if (!ctx) return;
  const spacing = width / bars.length;
  const stroke = Math.max(1, Math.min(Math.round(3 * scale), Math.floor(spacing * 0.55)));
  ctx.fillStyle = getComputedStyle(wave).getPropertyValue('--accent').trim();
  ctx.shadowColor = '#ff965277';
  ctx.shadowBlur = 10 * scale;
  ctx.beginPath();
  bars.forEach((value, i) => {
    const x = Math.round((i + 0.5) * spacing - stroke / 2);
    const h = Math.max(stroke, Math.round(height * value / 46));
    const y = Math.round((height - h) / 2);
    ctx.roundRect(x, y, stroke, h, stroke / 2);
  });
  ctx.fill();
}

new ResizeObserver(drawWave).observe(wave);
window.addEventListener('resize', drawWave);

// Local previews use the same signed file as the public release.
if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[download]')) link.href = 'StageClick.apk';
}

function enableCarousel(root) {
  const track = root.querySelector('.track');
  const slides = Array.from(track.children);
  const controls = root.querySelector('.controls');
  const status = root.querySelector('[role=status]');
  const choices = root.parentElement.querySelectorAll('.choice button');
  const markers = slides.map((slide, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Показать экран «' + slide.dataset.name + '»');
    button.addEventListener('click', () => go(i));
    controls.querySelector('.markers').append(button);
    if (choices[i]) {
      choices[i].disabled = false;
      choices[i].addEventListener('click', () => go(i));
    }
    return button;
  });

  // Offsets are measured in the phone's own unrotated coordinate system.
  const nearest = () =>
    slides.reduce(
      (best, slide, i) =>
        Math.abs(slide.offsetLeft - track.scrollLeft) < Math.abs(slides[best].offsetLeft - track.scrollLeft)
          ? i
          : best,
      0,
    );
  let settled = nearest();
  let active;
  let pending;
  let frame;
  let timeout;
  let drag;

  function mark(index) {
    if (index === active) return;
    active = index;
    markers.forEach((marker, i) => {
      if (i === index) marker.setAttribute('aria-current', 'true');
      else marker.removeAttribute('aria-current');
    });
  }

  function settle() {
    if (drag) return;
    const index = nearest();
    if (pending && pending.start === track.scrollLeft && index !== pending.index) return;
    pending = undefined;
    mark(index);
    choices.forEach((choice, i) => {
      if (i === index) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
      choice.closest('.choice').querySelector('p').hidden = i !== index;
    });
    if (settled !== index) {
      status.textContent = slides[index].getAttribute('aria-label');
      settled = index;
    }
  }

  function go(index) {
    const left = slides[index].offsetLeft;
    mark(index);
    pending = { index, start: track.scrollLeft };
    track.scrollTo({ left });
    if (Math.abs(track.scrollLeft - left) < 1) settle();
  }

  for (const control of controls.querySelectorAll('[data-step]')) {
    control.addEventListener('click', () => {
      const current = pending?.index ?? nearest();
      go((current + Number(control.dataset.step) + slides.length) % slides.length);
    });
  }
  const hasScrollEnd = 'onscrollend' in track;
  if (hasScrollEnd) track.addEventListener('scrollend', settle);
  track.addEventListener(
    'scroll',
    () => {
      if (!pending && !frame) {
        frame = requestAnimationFrame(() => {
          frame = undefined;
          if (!pending) mark(nearest());
        });
      }
      if (!hasScrollEnd) {
        clearTimeout(timeout);
        timeout = setTimeout(settle, 150);
      }
    },
    { passive: true },
  );

  // Keep the entire drag, including a fast flick, between the two neighbors.
  const clampIndex = (i) => Math.max(0, Math.min(slides.length - 1, i));
  track.classList.add('swipe');
  track.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const index = pending?.index ?? nearest();
    pending = undefined;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, index, start: event.timeStamp };
    track.setPointerCapture(event.pointerId);
    track.classList.add('dragging');
    track.scrollLeft = slides[index].offsetLeft;
  });
  track.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    if (Math.abs(dx) <= Math.abs(event.clientY - drag.y)) return;
    const width = track.clientWidth;
    track.scrollLeft = slides[drag.index].offsetLeft + Math.max(-width, Math.min(width, dx));
  });
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    const threshold = event.timeStamp - drag.start < 250 ? 18 : track.clientWidth * 0.17;
    const swipe = event.type === 'pointerup' && Math.abs(dx) > Math.max(threshold, Math.abs(dy));
    const target = clampIndex(drag.index + (swipe ? Math.sign(dx) : 0));
    drag = undefined;
    track.classList.remove('dragging');
    go(target);
  }
  track.addEventListener('pointerup', finishDrag);
  track.addEventListener('pointercancel', finishDrag);
  track.addEventListener('lostpointercapture', finishDrag);

  // A trackpad sends a stream of wheel events, including its momentum tail.
  let wheelDistance = 0;
  let wheelEnd;
  track.addEventListener('wheel', (event) => {
    if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(() => { wheelDistance = 0; }, 180);
    if (drag || Math.abs(wheelDistance) >= 16) return;
    wheelDistance += event.deltaX * (event.deltaMode === 0 ? 1 : 16);
    if (Math.abs(wheelDistance) >= 16) {
      go(clampIndex((pending?.index ?? nearest()) + Math.sign(wheelDistance)));
    }
  }, { passive: false });
  controls.hidden = false;
  settle();
}
for (const carousel of document.querySelectorAll('.carousel')) enableCarousel(carousel);

// The landing page and APK links work even if the analytics host never responds.
if (location.origin === 'https://stageclick.granstel.ru') {
  window.addEventListener('load', () => {
    function startMetrika() {
      if (window.ym) return;
      const id = 116014892;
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

    if (window.requestIdleCallback) window.requestIdleCallback(startMetrika, { timeout: 1500 });
    else setTimeout(startMetrika, 0);
  }, { once: true });
}
