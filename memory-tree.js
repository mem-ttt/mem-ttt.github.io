(() => {
  const board = document.querySelector("[data-memory-tree]");
  if (!board) return;

  const svg = board.querySelector("[data-mt-svg]");
  const range = board.querySelector("[data-mt-time]");
  const play = board.querySelector("[data-mt-play]");
  const count = board.querySelector("[data-mt-count]");
  count.setAttribute("aria-live", "off");
  const streamButtons = [...board.querySelectorAll("[data-mt-stream]")];
  const jumpButtons = [...board.querySelectorAll("[data-mt-jump]")];
  const nudges = [...board.querySelectorAll("[data-mt-nudge]")];
  const cellPicker = board.querySelector("[data-mt-anchor]");
  const cellButtons = [];
  const levels = [
    {name: "Writes", span: 1, size: 0},
    {name: "Short-4", span: 4, size: 17},
    {name: "Long-16", span: 16, size: 26},
    {name: "Long-64", span: 64, size: 35}
  ];
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let write = motionPreference.matches ? Number(range.value) : 0;
  let playbackIntent = "auto";
  let inView = !("IntersectionObserver" in window);
  let cell = 6;
  let stream = "visual";
  let playing = false;
  let playTimer;
  let animation;
  let compact;
  let layers = [];
  let curves = [];
  let tracers;

  function element(tag, attributes, parent) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent.append(node);
    return node;
  }

  function position(level, index) {
    const fraction = (index + 0.5) / (64 / levels[level].span);
    return compact
      ? {x: [29, 103, 202, 291][level], y: 37 + fraction * 292}
      : {x: 111 + fraction * 861, y: [29, 85, 154, 221][level]};
  }

  function connector(from, to) {
    if (compact) {
      const middle = (from.x + to.x) / 2;
      return 'M' + from.x + ' ' + from.y + ' C' + middle + ' ' + from.y + ' ' + middle + ' ' + to.y + ' ' + to.x + ' ' + to.y;
    }
    const middle = (from.y + to.y) / 2;
    return 'M' + from.x + ' ' + from.y + ' C' + from.x + ' ' + middle + ' ' + to.x + ' ' + middle + ' ' + to.x + ' ' + to.y;
  }

  function anchorPosition(node) {
    const unit = node.size / 4;
    node.mark.setAttribute("x", -node.size / 2 + (cell % 4) * unit + .4);
    node.mark.setAttribute("y", -node.size / 2 + Math.floor(cell / 4) * unit + .4);
  }

  function drawNode(level, index, parent) {
    const {x, y} = position(level, index);
    const group = element("g", {transform: 'translate(' + x + ',' + y + ')', class: "mt-node", "data-level": levels[level].span}, parent);
    if (level === 0) {
      const tick = element("rect", {x: compact ? -3.4 : -2.3, y: compact ? -1.3 : -4, width: compact ? 6.8 : 4.6, height: compact ? 2.6 : 8, rx: 1, class: "mt-write"}, group);
      return {group, tick};
    }
    const size = compact && level === 1 ? 13 : levels[level].size;
    const half = size / 2;
    element("rect", {x: -half, y: -half, width: size, height: size, rx: 1.7, class: "mt-node-box"}, group);
    let lines = "";
    for (let i = 1; i < 4; i++) {
      const p = -half + size * i / 4;
      lines += 'M' + p + ' ' + -half + 'V' + half + ' M' + -half + ' ' + p + 'H' + half + ' ';
    }
    element("path", {d: lines, class: "mt-node-lines"}, group);
    const mark = element("rect", {width: size / 4 - .8, height: size / 4 - .8, class: "mt-node-anchor"}, group);
    const node = {group, mark, size};
    anchorPosition(node);
    return node;
  }

  function stopTracers() {
    cancelAnimationFrame(animation);
    if (tracers) tracers.replaceChildren();
    svg.querySelectorAll(".mt-receiving").forEach(group => group.classList.remove("mt-receiving"));
  }

  function buildDiagram() {
    stopTracers();
    svg.replaceChildren();
    svg.setAttribute("viewBox", compact ? "0 0 324 346" : "0 0 1000 260");
    const background = element("g", {}, svg);
    const links = element("g", {}, svg);
    const nodes = element("g", {}, svg);
    tracers = element("g", {"aria-hidden": "true"}, svg);
    curves = [];
    layers = levels.map((level, row) => {
      const center = position(row, 0);
      const label = element("text", compact
        ? {x: center.x, y: 17, "text-anchor": "middle", class: "mt-layer-label", style: "font-size:12px"}
        : {x: 0, y: center.y + 5, class: "mt-layer-label"}, background);
      label.textContent = level.name;
      element("path", {d: compact ? 'M' + center.x + ' 31V331' : 'M100 ' + center.y + 'H991', class: "mt-axis-rule"}, background);
      const layer = [];
      for (let i = 0; i < 64 / level.span; i++) {
        layer.push(drawNode(row, i, nodes));
        if (row === levels.length - 1) continue;
        const parent = Math.floor(i / 4);
        const path = element("path", {d: connector(position(row, i), position(row + 1, parent)), class: "mt-link"}, links);
        curves.push({path, level: row, boundary: (parent + 1) * levels[row + 1].span});
      }
      return layer;
    });
    render(false);
  }

  function animateBoundary() {
    if (!write || motionPreference.matches) return;
    const activeCurves = curves.filter(curve => curve.boundary === write);
    if (activeCurves.length === 0) return;
    const start = performance.now();
    const transit = 390;
    const receivers = [];
    for (let row = 1; row < levels.length; row++) {
      const {span} = levels[row];
      if (write % span === 0) {
        const receiver = layers[row][write / span - 1].group;
        receiver.classList.add("mt-receiving");
        receivers.push({receiver, time: row * transit});
      }
    }
    const particles = activeCurves.map(({path, level}) => ({
      path, length: path.getTotalLength(), delay: level * transit,
      point: element("circle", {r: compact ? 2.1 : 3, class: "mt-dot", visibility: "hidden"}, tracers)
    }));
    function frame(now) {
      let remaining = false;
      for (const {receiver, time} of receivers) {
        if (now - start >= time) receiver.classList.remove("mt-receiving");
      }
      for (const {path, length, delay, point} of particles) {
        const t = (now - start - delay) / transit;
        remaining ||= t < 1;
        point.setAttribute("visibility", t >= 0 && t <= 1 ? "visible" : "hidden");
        if (t < 0 || t > 1) continue;
        const coordinate = path.getPointAtLength(length * (t * t * (3 - 2 * t)));
        point.setAttribute("cx", coordinate.x);
        point.setAttribute("cy", coordinate.y);
      }
      if (remaining) animation = requestAnimationFrame(frame);
      else tracers.replaceChildren();
    }
    animation = requestAnimationFrame(frame);
  }

  function describe() {
    if (write === 0) return "The writer starts from its learned initial weights.";
    if (write === 64) return "Long-64 covers writes 1–64.";
    if (write % 16 === 0) return "Long-16 covers writes " + (write - 15) + "–" + write + ".";
    if (write % 4 === 0) return "Short-4 covers writes " + (write - 3) + "–" + write + ".";
    const first = write - (write - 1) % 4;
    return "Updating Short window " + first + "–" + (first + 3) + ".";
  }

  function render(animate) {
    stopTracers();
    count.value = String(write);
    range.value = String(write);
    range.setAttribute("aria-valuetext", 'Write ' + write + ' of 64');
    const event = describe();
    board.querySelector("[data-mt-event]").textContent = event;
    svg.setAttribute("aria-label", stream + ' stream, write ' + write + ' of 64. ' + event);
    for (const [row, nodes] of layers.entries()) {
      nodes.forEach(({group, tick}, i) => {
        const lastWrite = (i + 1) * levels[row].span;
        const ready = lastWrite <= write;
        group.classList.toggle("is-ready", ready);
        group.classList.toggle("is-new", lastWrite === write);
        if (tick) tick.classList.toggle("is-ready", ready);
      });
    }
    curves.forEach(({path, boundary}) => path.classList.toggle("is-ready", boundary <= write));
    for (const button of jumpButtons) {
      if (Number(button.dataset.mtJump) === write) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
    nudges[0].disabled = write === 0;
    nudges[1].disabled = write === 64;
    if (!playing) board.querySelector("[data-mt-play-text]").textContent = write === 64 ? "Replay" : "Play";
    if (animate) animateBoundary();
  }

  function stop(finishMerge = false) {
    clearTimeout(playTimer);
    if (!finishMerge) stopTracers();
    playing = false;
    play.dataset.playing = "false";
    board.querySelector("[data-mt-play-text]").textContent = write === 64 ? "Replay" : "Play";
  }

  function manualWrite(value, animate) {
    playbackIntent = "pause";
    stop();
    write = Math.max(0, Math.min(64, value));
    render(animate);
    board.querySelector("[data-mt-announce]").textContent = 'Write ' + write + '. ' + describe();
  }

  function advance() {
    if (!playing) return;
    write++;
    render(true);
    if (write === 64) {
      stop(true);
      board.querySelector("[data-mt-announce]").textContent = "All 64 writes are complete. One Long-64 summary covers the entire window.";
      return;
    }
    const dwell = write % 16 === 0 ? 1050 : write % 4 === 0 ? 580 : 110;
    playTimer = setTimeout(advance, dwell);
  }

  function syncPlayback() {
    const requested = playbackIntent === "play" || (playbackIntent === "auto" && !motionPreference.matches);
    if (!inView || document.hidden || !requested) {
      stop();
    } else if (!playing && write < 64) {
      playing = true;
      play.dataset.playing = "true";
      board.querySelector("[data-mt-play-text]").textContent = "Pause";
      playTimer = setTimeout(advance, 150);
    }
  }

  function selectCell(value, focus) {
    cell = value;
    cellButtons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === cell));
      button.tabIndex = i === cell ? 0 : -1;
    });
    if (focus) cellButtons[cell].focus();
    for (const nodes of layers.slice(1)) for (const node of nodes) anchorPosition(node);
    board.querySelector("[data-mt-anchor-label]").textContent = 'Row ' + (Math.floor(cell / 4) + 1) + ' · Column ' + (cell % 4 + 1);
  }

  for (let i = 0; i < 16; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", 'Row ' + (Math.floor(i / 4) + 1) + ', column ' + (i % 4 + 1));
    button.addEventListener("click", () => selectCell(i, false));
    button.addEventListener("keydown", event => {
      let next = i;
      if (event.key === "ArrowLeft") next = i % 4 === 0 ? i + 3 : i - 1;
      else if (event.key === "ArrowRight") next = i % 4 === 3 ? i - 3 : i + 1;
      else if (event.key === "ArrowUp") next = (i + 12) % 16;
      else if (event.key === "ArrowDown") next = (i + 4) % 16;
      else return;
      event.preventDefault();
      selectCell(next, true);
    });
    cellPicker.append(button);
    cellButtons.push(button);
  }
  selectCell(cell, false);

  streamButtons.forEach(button => button.addEventListener("click", () => {
    stream = button.dataset.mtStream;
    board.dataset.stream = stream;
    for (const item of streamButtons) item.setAttribute("aria-pressed", String(item === button));
    render(false);
  }));
  nudges.forEach(button => button.addEventListener("click", () => manualWrite(write + Number(button.dataset.mtNudge), true)));
  jumpButtons.forEach(button => button.addEventListener("click", () => manualWrite(Number(button.dataset.mtJump), true)));
  range.addEventListener("input", () => manualWrite(Number(range.value), false));
  range.addEventListener("pointerdown", () => {
    playbackIntent = "pause";
    stop();
  });
  range.addEventListener("change", animateBoundary);
  play.addEventListener("click", () => {
    playbackIntent = playing ? "pause" : "play";
    if (write === 64) { write = 0; render(false); }
    syncPlayback();
  });
  function resize() {
    const narrow = svg.parentElement.clientWidth < 585;
    if (compact === narrow) return;
    compact = narrow;
    buildDiagram();
  }
  resize();
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(svg.parentElement);
  else window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) inView = false;
      else if (entry.intersectionRatio >= .2) inView = true;
      syncPlayback();
    }, {threshold: [0, .2]}).observe(board.querySelector(".mt-instrument"));
  } else {
    playbackIntent = "pause";
  }
  document.addEventListener("visibilitychange", syncPlayback);
  motionPreference.addEventListener("change", () => {
    if (motionPreference.matches) stopTracers();
    syncPlayback();
  });
})();
