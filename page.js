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

  // Touch and trackpad gestures use native scroll snap. Only a mouse needs drag handling.
  track.addEventListener('pointerdown', (event) => {
    pending = undefined;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { x: event.clientX, left: track.scrollLeft, index: nearest() };
    track.setPointerCapture(event.pointerId);
    track.classList.add('dragging');
  });
  track.addEventListener('pointermove', (event) => {
    if (drag) track.scrollLeft = drag.left + drag.x - event.clientX;
  });
  track.addEventListener('lostpointercapture', () => {
    if (!drag) return;
    const distance = track.scrollLeft - drag.left;
    const target =
      Math.abs(distance) > track.clientWidth * 0.17 ? drag.index + Math.sign(distance) : drag.index;
    drag = undefined;
    track.classList.remove('dragging');
    go(Math.max(0, Math.min(slides.length - 1, target)));
  });
  controls.hidden = false;
  settle();
}
for (const carousel of document.querySelectorAll('.carousel')) enableCarousel(carousel);
