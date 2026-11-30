(() => {
  const root = document.querySelector('#diagnostics .dg-shell');
  if (!root) return;
  const controls = root.querySelector('.dg-controls');
  const tabs = [...root.querySelectorAll('[data-dg-tab]')];
  const panels = [...root.querySelectorAll('[data-dg-panel]')];
  const replay = root.querySelector('.dg-replay');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let seen = false;

  function play() {
    const panel = panels[active];
    panel.classList.remove('dg-play');
    if (reduceMotion.matches) return;
    panel.getBoundingClientRect();
    panel.classList.add('dg-play');
  }

  function select(index, focus = false) {
    active = index;
    panels.forEach((panel, i) => {
      panel.classList.remove('dg-play');
      panel.hidden = i !== index;
      tabs[i].tabIndex = i === index ? 0 : -1;
      tabs[i].setAttribute('aria-selected', String(i === index));
    });
    if (focus) tabs[index].focus();
    if (seen) play();
  }

  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[index].id);
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const targets = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!(event.key in targets)) return;
      event.preventDefault();
      select(targets[event.key], true);
    });
  });
  root.querySelector('.dg-tabs').setAttribute('role', 'tablist');
  root.dataset.dgReady = '';
  controls.hidden = false;
  select(0);
  replay.addEventListener('click', play);
  function motionChanged() {
    replay.hidden = reduceMotion.matches;
    if (reduceMotion.matches) panels.forEach(panel => panel.classList.remove('dg-play'));
  }
  motionChanged();
  reduceMotion.addEventListener('change', motionChanged);
  if ('IntersectionObserver' in window) {
    const entry = new IntersectionObserver(entries => {
      if (!entries.some(item => item.isIntersecting)) return;
      seen = true;
      play();
      entry.disconnect();
    }, { threshold: 0 });
    entry.observe(controls);
  } else {
    seen = true;
    play();
  }
})();
