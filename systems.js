(() => {
  const board = document.querySelector("[data-systems]");
  if (!board) return;
  const buttons = [...board.querySelectorAll("[data-sys-mode]")];
  const panels = [...board.querySelectorAll("[data-profile]")];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const reveal = () => {
    const active = panels.find(panel => !panel.hidden);
    for (const mark of active.querySelectorAll(".sys-rail i")) {
      for (const animation of mark.getAnimations()) animation.cancel();
      if (!reduceMotion.matches) {
        mark.animate([{transform:"scaleX(0)"},{transform:"scaleX(1)"}],
          {duration:820,easing:"cubic-bezier(.22,.68,.25,1)"});
      }
    }
  };
  buttons.forEach(button => button.addEventListener("click", () => {
    panels.forEach(panel => { panel.hidden = panel.dataset.profile !== button.dataset.sysMode; });
    buttons.forEach(control => control.setAttribute("aria-pressed",String(control===button)));
    reveal();
  }));
  reduceMotion.addEventListener("change",reveal);
  board.querySelector("[data-sys-replay]").addEventListener("click", reveal);
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { reveal(); observer.disconnect(); }
  },{threshold:.2});
  observer.observe(board);
})();
