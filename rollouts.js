(() => {
  const section = document.getElementById("hardware");
  if (!section) return;
  const tabs = [...section.querySelectorAll(".rollout-tab")];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));

  function play(video) {
    const playback = video.play();
    if (playback) playback.catch(() => { /* The native play control remains available. */ });
  }

  function selectTask(index, startPlayback) {
    tabs.forEach((tab, position) => {
      const active = position === index;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = panels[position];
      panel.hidden = !active;
      const video = panel.querySelector("video");
      if (!active) video.pause();
      else if (startPlayback) play(video);
    });
  }

  section.addEventListener("reader:rollout", event => selectTask(event.detail.index,event.detail.play));

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectTask(index, true);
    });
    tab.addEventListener("keydown", event => {
      const last = tabs.length - 1;
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + last) % tabs.length,
        Home: 0,
        End: last
      }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        selectTask(next, false);
        tabs[next].focus();
      } else if (event.key === " ") {
        event.preventDefault();
        selectTask(index, true);
      }
    });
  });

  panels.forEach(panel => {
    const video = panel.querySelector("video");
    const cue = panel.querySelector("[data-rollout-seek]");
    cue.addEventListener("click", () => {
      video.currentTime = Number(cue.dataset.rolloutSeek);
      play(video);
    });
  });
})();
