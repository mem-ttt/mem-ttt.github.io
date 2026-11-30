(() => {
  const chapter = document.querySelector('[data-mot-chapter]');
  if (!chapter) return;

  const stage = chapter.querySelector('.mot-stage');
  const beats = [...chapter.querySelectorAll('.mot-beat')];
  const captions = beats.map(beat => beat.querySelector('.mot-caption').textContent.trim());
  const readingCaption = document.createElement('p');
  readingCaption.className = 'mot-reading';
  chapter.querySelector('.mot-copy').append(readingCaption);
  const controls = chapter.querySelector('.mot-steps');
  const buttons = [...controls.querySelectorAll('button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Each layer reveals the next pair of photographs over the preceding pair.
  // Its position and velocity survive a reversal, including a jump over a stage.
  const layers = beats.slice(1).map(() => ({position: 0, velocity: 0}));
  let active = -1, caption = -1, pinned = false, topOffset = 0, travel = 0;
  let scrollFrame = 0, motionFrame = 0, lastTime = 0;
  let buttonBounds = [];

  function paint() {
    const current = layers.map(layer => layer.position);
    let left = buttonBounds[0].left, width = buttonBounds[0].width;
    let textIndex = 0, largest = 1 - current[0];
    current.forEach((position, i) => {
      const index = i + 1;
      beats[index].style.setProperty('--mot-mask', (100 * (1 - position)).toFixed(3) + '%');
      left += position * (buttonBounds[index].left - buttonBounds[i].left);
      width += position * (buttonBounds[index].width - buttonBounds[i].width);
      const weight = position - (current[index] || 0);
      if (weight > largest) { textIndex = index; largest = weight; }
    });
    controls.style.setProperty('--mot-marker-x', left.toFixed(2) + 'px');
    controls.style.setProperty('--mot-marker-scale', width.toFixed(5));
    if (textIndex !== caption) {
      caption = textIndex;
      readingCaption.textContent = captions[caption];
      beats.forEach((beat, i) => beat.toggleAttribute('data-mot-caption', i === caption));
    }
  }

  function settle() {
    cancelAnimationFrame(motionFrame);
    motionFrame = 0;
    layers.forEach((layer, i) => {
      layer.position = active > i ? 1 : 0;
      layer.velocity = 0;
    });
    paint();
  }

  function tick(time) {
    const dt = Math.max(0, (time - lastTime) / 1000);
    lastTime = time;
    let moving = false;
    layers.forEach((layer, i) => {
      if (stepCriticalSpring(layer, active > i ? 1 : 0, 27, dt)) moving = true;
    });
    paint();
    motionFrame = moving ? requestAnimationFrame(tick) : 0;
  }

  function show(index, animate = true) {
    if (active === index && animate) return;
    active = index;
    beats.forEach((beat, i) => {
      beat.toggleAttribute('data-mot-active', i === index);
      beat.setAttribute('aria-hidden', String(pinned && i !== index));
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
    if (!pinned || reduced.matches || !animate || document.hidden) {
      settle();
    } else if (!motionFrame) {
      lastTime = performance.now();
      motionFrame = requestAnimationFrame(tick);
    }
  }

  function update(animate = true) {
    if (pinned) {
      const passed = (topOffset - chapter.getBoundingClientRect().top) / travel;
      show(passed < .31 ? 0 : passed < .67 ? 1 : 2, animate);
    } else {
      const line = innerHeight * .5;
      const next = beats.findIndex(beat => beat.getBoundingClientRect().bottom > line);
      show(next < 0 ? beats.length - 1 : next, animate);
    }
  }
  function queueUpdate() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; update(); });
  }
  function measure() {
    chapter.removeAttribute('data-mot-linear');
    const height = stage.getBoundingClientRect().height;
    const masthead = document.querySelector('.site-header');
    const headerHeight = Math.ceil(masthead?.getBoundingClientRect().height || 0);
    const available = innerHeight - headerHeight;
    pinned = height + 6 <= available;
    chapter.toggleAttribute('data-mot-linear', !pinned);
    chapter.toggleAttribute('data-mot-sticky', pinned);
    topOffset = headerHeight + Math.max(0, (available - height) / 2);
    travel = Math.round(Math.min(1300, Math.max(560, innerHeight * 1.18)));
    chapter.style.setProperty('--mot-top', topOffset + 'px');
    chapter.style.setProperty('--mot-travel', travel + 'px');
    chapter.style.setProperty('--mot-track-height', Math.ceil(height + travel) + 'px');
    const barWidth = controls.clientWidth || 1;
    buttonBounds = buttons.map(button => ({left: button.offsetLeft, width: button.offsetWidth / barWidth}));
    update(false);
  }
  function select(index) {
    if (pinned) {
      if (index === active) return;
      const chapterY = chapter.getBoundingClientRect().top + scrollY;
      const fractions = [.13, .49, .83];
      window.scrollTo({top: chapterY - topOffset + travel * fractions[index], behavior: 'instant'});
    } else {
      beats[index].scrollIntoView({block: 'center', behavior: 'instant'});
    }
    show(index);
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index));
    button.addEventListener('keydown', event => {
      const last = buttons.length - 1;
      const next = {ArrowLeft: Math.max(0,index-1), ArrowRight: Math.min(last,index+1), Home: 0, End: last}[event.key];
      if (next === undefined || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      buttons[next].focus({preventScroll: true});
      select(next);
    });
  });
  controls.hidden = false;
  chapter.setAttribute('data-mot-ready', '');
  measure();
  window.addEventListener('scroll', queueUpdate, {passive:true});
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);
  reduced.addEventListener('change', () => { if (reduced.matches) settle(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
  if (document.fonts) document.fonts.ready.then(measure);
  if ('ResizeObserver' in window) {
    let width = stage.clientWidth;
    new ResizeObserver(() => {
      if (stage.clientWidth !== width) { width = stage.clientWidth; measure(); }
    }).observe(stage);
  }
})();
