(() => {
  const lab = document.querySelector("[data-ab-lab]");
  if (!lab) return;
  const modes = [...lab.querySelectorAll("[data-ab-mode]")];
  const benches = [...lab.querySelectorAll("[data-ab-bench]")];
  const rows = lab.querySelector("[data-ab-rows]");
  const scope = lab.querySelector("[data-ab-scope]");
  const flow = lab.querySelector("[data-ab-flow]");
  const windowView = lab.querySelector("[data-ab-window]");
  const cells = lab.querySelector("[data-ab-cells]");
  const denominator = {rmb: 900, mme: 2400};
  // Counts from the paper and supplement. A missing cohort has no plotted mark.
  const experiments = {
    intervene: {
      full: ["Normal online writes", 712, 832],
      freezeVisual: ["Freeze visual writes", 160, 517],
      freezeAction: ["Freeze action writes", 195, 466],
      zero: ["Zero the summaries", 4, 371],
      swap: ["Use another episode", 230, 286],
      off: ["All writes off", 7, 316]
    },
    components: {
      full: ["Full Mem-TTT", 712, 832],
      visualOnly: ["Visual only", 665, 803],
      actionOnly: ["Action only", 634, 658],
      short: ["Short only", 271, 539],
      none: ["No memory", 211, 439]
    },
    targets: {
      direct: ["1-write direct target", 708, 821],
      median7: ["7-write median", 686, null],
      median13: ["13-write median", 712, 832]
    }
  };
  const variants = {
    full: ["Writing", "Writing", "The policy reads Short and Long summaries from its own episode."],
    freezeVisual: ["Frozen", "Writing", "Only the action writer updates, using executed commands and pooled visual features."],
    freezeAction: ["Writing", "Frozen", "Visual writes continue with the action writer fixed at its initial weights."],
    zero: ["Zeroed", "Zeroed", "The policy receives zeros in place of both summaries."],
    swap: ["Donor", "Donor", "The policy sees the current observation and reads summaries from an unrelated episode."],
    off: ["Frozen", "Frozen", "A zero write learning rate leaves both writers at their initial weights."],
    visualOnly: ["Writing", "Absent", "Cover Blocks succeeds in 95/100 visual-only trials and 23/100 action-only trials.",
      "On Permanence, visual-only success is 28.3% and action-only success is 20.2%."],
    actionOnly: ["Absent", "Writing", "Press Button succeeds in 34/100 action-only trials and 26/100 visual-only trials.",
      "On Counting, action-only success is 58.2% and visual-only success is 55.0%."],
    short: ["Short only", "Short only", "Only the latest four writes remain available."],
    none: ["Absent", "Absent", "The matched backbone uses current inputs alone."]
  };
  const targets = {
    direct: [1, "Frozen visual feature at t", "Each spatial cell has one target from the queried write."],
    median7: [7, "Median over t − 3 through t + 3", "The offline target is a channel-wise median."],
    median13: [13, "Median over t − 6 through t + 6", "The centered window is used only to build training targets. Policy reads remain causal."]
  };
  const initial = {intervene: "freezeVisual", components: "short", targets: "median13"};
  let mode = "intervene", bench = "rmb", selected = initial[mode];
  for (const [key, [writes]] of Object.entries(targets)) {
    const line = document.createElement("div");
    line.className = "ab-slice";
    line.dataset.abSlice = key;
    const name = document.createElement("span");
    name.textContent = writes === 1 ? "1 write" : writes + " writes";
    const strip = document.createElement("div");
    strip.className = "ab-strip";
    for (let i = -6; i <= 6; i++) {
      const cell = document.createElement("i");
      cell.classList.toggle("ab-center", i === 0);
      cell.classList.toggle("ab-in-window", Math.abs(i) <= (writes-1)/2);
      cell.style.setProperty("--distance", Math.abs(i));
      strip.append(cell);
    }
    line.append(name,strip);
    cells.append(line);
  }
  function replay() {
    lab.classList.remove("ab-animate");
    void lab.offsetWidth;
    lab.classList.add("ab-animate");
  }
  function select(key, animate = true) {
    selected = key;
    const [title, rmb, mme] = experiments[mode][key];
    lab.querySelector("[data-ab-title]").textContent = title;
    const count = bench === "rmb" ? rmb : mme;
    lab.querySelector("[data-ab-count]").textContent = count.toLocaleString("en-US") +
      " successes in " + denominator[bench].toLocaleString("en-US") + " episodes";
    for (const row of rows.children) row.setAttribute("aria-pressed", String(row.dataset.abKey === key));
    const isTarget = mode === "targets";
    flow.hidden = isTarget;
    windowView.hidden = !isTarget;
    const finding = lab.querySelector("[data-ab-finding]");
    if (isTarget) {
      const [, label, description] = targets[key];
      for (const line of cells.children) {
        line.classList.toggle("ab-picked", line.dataset.abSlice === key);
        line.hidden = bench === "mme" && line.dataset.abSlice === "median7";
      }
      lab.querySelector("[data-ab-window-label]").textContent = label;
      finding.textContent = description;
    } else {
      const [visual, action, description, mmeDescription] = variants[key];
      flow.querySelectorAll("[data-ab-lane]").forEach((lane, i) => {
        const label = i === 0 ? visual : action;
        lane.dataset.state = {"Writing":"active", "Frozen":"frozen", "Zeroed":"zeroed", "Donor":"donor", "Short only":"short", "Absent":"absent"}[label];
        lane.querySelector("b").textContent = label;
      });
      finding.textContent = bench === "mme" && mmeDescription ? mmeDescription : description;
    }
    if (animate) replay();
  }
  function render(animate = true) {
    modes.forEach(tab => {
      const active = tab.dataset.abMode === mode;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active) lab.querySelector("[role=tabpanel]").setAttribute("aria-labelledby", tab.id);
    });
    benches.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.abBench === bench)));
    const compared = mode === "intervene" ? "Fixed policy weights."
      : mode === "components" ? "Separate 40k-step policy training runs." : "Offline visual recall targets.";
    const cohort = bench === "rmb"
      ? "Nine task-specific GR00T N1.7 policies, 900 episodes per condition. Full Mem-TTT uses the reference run."
      : "One multitask π₀.₅ policy per evaluation, 2,400 test rollouts.";
    scope.textContent = compared + " " + cohort;
    const buttons = [];
    for (const [key, [label, rmb, mme]] of Object.entries(experiments[mode])) {
      const count = bench === "rmb" ? rmb : mme;
      if (count === null) continue;
      const percent = (100 * count / denominator[bench]).toFixed(1) + "%";
      const row = document.createElement("button");
      row.type = "button";
      row.className = "ab-row";
      row.dataset.abKey = key;
      row.style.setProperty("--rate", percent);
      row.style.setProperty("--row", buttons.length);
      const name = document.createElement("span");
      name.textContent = label;
      const bar = document.createElement("i");
      bar.setAttribute("aria-hidden", "true");
      const value = document.createElement("strong");
      value.textContent = percent;
      row.append(name, bar, value);
      buttons.push(row);
    }
    rows.replaceChildren(...buttons);
    select(buttons.some(b => b.dataset.abKey === selected) ? selected : initial[mode], animate);
  }
  function selectMode(tab) {
    mode = tab.dataset.abMode;
    selected = initial[mode];
    render();
  }
  modes.forEach((tab, i) => {
    tab.addEventListener("click", () => selectMode(tab));
    tab.addEventListener("keydown", event => {
      const next = {ArrowLeft:(i+2)%3, ArrowRight:(i+1)%3, Home:0, End:2}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      modes[next].focus();
      selectMode(modes[next]);
    });
  });
  benches.forEach(button => button.addEventListener("click", () => { bench = button.dataset.abBench; render(); }));
  rows.addEventListener("click", event => {
    const row = event.target.closest("[data-ab-key]");
    if (row) select(row.dataset.abKey);
  });
  lab.querySelector("[data-ab-replay]").addEventListener("click", replay);
  render(false);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(item => item.isIntersecting)) return;
      replay();
      observer.disconnect();
    }, {threshold:.2});
    observer.observe(lab);
  }
})();
