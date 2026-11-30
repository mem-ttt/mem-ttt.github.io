(() => {
  const track = document.getElementById('ovf-pan');
  if (!track) return;
  const stops = track.parentElement.querySelector('.ovf-stops');
  const buttons = Array.from(stops.querySelectorAll('button'));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  function positions() {
    const max = Math.max(0, track.scrollWidth - track.clientWidth);
    // The decision is at 54% of the original image. Keep it at the center.
    const middle = Math.max(0, Math.min(max, track.scrollWidth * .54 - track.clientWidth / 2));
    return [0, middle, max];
  }

  function updateButtons() {
    const offsets = positions();
    const closest = offsets.reduce((best, offset, i) =>
      Math.abs(offset - track.scrollLeft) < Math.abs(offsets[best] - track.scrollLeft) ? i : best, 0);
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === closest)));
  }
  stops.hidden = false;
  buttons.forEach((button, index) => {
    button.addEventListener('click', () =>
      track.scrollTo({left: positions()[index], behavior: still.matches ? 'instant' : 'smooth'}));
  });
  track.addEventListener('scroll', updateButtons, {passive: true});
  window.addEventListener('resize', updateButtons);
})();

(() => {
  const figure = document.querySelector('#paper-overview .ovf-figure');
  const video = document.getElementById('ovf-reel');
  const command = document.getElementById('ovf-command');
  if (!figure || !video || !command || !video.canPlayType('video/mp4')) return;
  const sheet = figure.querySelector('.ovf-sheet');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const reserveData = () => connection && (connection.saveData || ['slow-2g','2g'].includes(connection.effectiveType));
  let run = 0;
  let began = false;
  let usedAutomaticEntry = false;
  let timeout = 0;
  let phase = 'original';

  function showPhase(next) {
    phase = next;
    figure.dataset.ovfState = next;
    command.textContent = next === 'original' ? (began ? 'Replay' : 'Play animation') : 'Show figure';
  }

  function original(release = false) {
    usedAutomaticEntry = true;
    run++;
    clearTimeout(timeout);
    showPhase('original');
    video.pause();
    if (release && video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  }

  function readyPoster() {
    if (!video.hasAttribute('poster')) video.poster = video.dataset.ovfPoster;
    showPhase('armed');
  }

  function playbackTimeout() {
    clearTimeout(timeout);
    timeout = setTimeout(() => original(), 3200);
  }

  function play(manual) {
    if (!manual && (motion.matches || reserveData() || document.hidden ||
        document.querySelector('dialog[open]') ||
        Array.from(document.querySelectorAll('video')).some(other => other !== video && !other.muted && !other.paused))) {
      original();
      return;
    }
    const ticket = ++run;
    usedAutomaticEntry = true;
    if (!video.hasAttribute('poster')) video.poster = video.dataset.ovfPoster;
    if (!video.hasAttribute('src')) video.src = video.dataset.ovfSrc;
    else if (video.readyState > 0) video.currentTime = 0;
    video.muted = true;
    showPhase('loading');
    playbackTimeout();
    const result = video.play();
    if (result) result.catch(() => { if (ticket === run) original(); });
  }

  command.hidden = false;
  command.addEventListener('click', () => phase === 'original' ? play(true) : original());
  figure.closest('section').querySelectorAll('[data-paper-figure]').forEach(link =>
    link.addEventListener('click', () => original()));
  video.addEventListener('playing', () => {
    if (phase !== 'loading' && phase !== 'playing') return;
    began = true;
    clearTimeout(timeout);
    showPhase('playing');
  });
  video.addEventListener('waiting', () => {
    if (phase === 'playing') playbackTimeout();
  });
  video.addEventListener('ended', () => original());
  video.addEventListener('error', () => original(true));
  video.addEventListener('pause', () => {
    if (phase === 'playing' && video.paused && !video.ended) original();
  });
  function preferencesChanged() {
    if (motion.matches || reserveData()) original(true);
  }
  motion.addEventListener('change', preferencesChanged);
  if (connection) connection.addEventListener('change', preferencesChanged);
  document.addEventListener('visibilitychange', () => { if (document.hidden && phase !== 'original') original(); });
  if ('IntersectionObserver' in window) {
    const nearby = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      nearby.disconnect();
      if (!usedAutomaticEntry && !motion.matches && !reserveData()) readyPoster();
    }, {rootMargin:'220px 0px'});
    nearby.observe(sheet);
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= .46 && !usedAutomaticEntry) play(false);
      if (!entry.isIntersecting && (phase === 'playing' || phase === 'loading')) original();
    }, {threshold:[0,.46]});
    watch.observe(sheet);
  }
})();
