(() => {
  const board = document.querySelector(".rc-board");
  if (!board) return;

  const steps = [...board.querySelectorAll("[data-probe-step]")];
  const scenes = [...board.querySelectorAll("[data-rc-scene]")];
  function select(step) {
    for (const scene of scenes) scene.hidden = scene.dataset.rcScene !== step;
    for (const button of steps) {
      button.setAttribute("aria-pressed", String(button.dataset.probeStep === step));
    }
    board.dataset.activeStep = step;
  }
  steps.forEach((button, i) => {
    button.addEventListener("click", () => select(button.dataset.probeStep));
    button.addEventListener("keydown", event => {
      const next = {
        ArrowLeft: (i + steps.length - 1) % steps.length,
        ArrowRight: (i + 1) % steps.length,
        Home: 0,
        End: steps.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      steps[next].focus({preventScroll: true});
      steps[next].click();
    });
  });
  select(steps[0].dataset.probeStep);
})();
