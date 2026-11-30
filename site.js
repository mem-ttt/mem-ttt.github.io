if (window.MEM_TTT_ARXIV_URL) {
  document.getElementById("paper-resource").href = window.MEM_TTT_ARXIV_URL;
}

const dialog = document.getElementById("architecture-dialog");
document.querySelectorAll("#open-architecture, [data-paper-figure], .ms-caption a[href='assets/architecture.png']").forEach(link => {
  link.addEventListener("click", event => {
    if (!dialog.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const title = link.dataset.paperFigure || "Mem-TTT architecture";
    const diagram = dialog.querySelector("img");
    diagram.src = link.href;
    diagram.alt = link.dataset.paperFigure
      ? "Paper overview showing the episode timeline, four fast-weight writes, VLA integration, and success and training cost."
      : "Complete architecture showing recall-supervised training and hierarchical online inference.";
    document.getElementById("diagram-title").textContent = title;
    dialog.querySelector(".original").href = link.href;
    dialog.showModal();
  });
});
dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});

const film = document.getElementById("film-player");
// Browsers restrict external WebVTT requests when index.html is opened from disk.
if (location.protocol === "file:") {
  const localTracks = document.createElement("script");
  localTracks.src = "assets/local-captions.js";
  document.head.append(localTracks);
} else {
  for (const track of film.querySelectorAll("track")) track.src = track.dataset.src;
}
film.tabIndex = -1;
document.querySelectorAll("[data-play]").forEach(link => {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    film.currentTime = Number(link.dataset.play);
    const playback = film.play();
    film.scrollIntoView({block: "center", behavior: "instant"});
    film.focus({preventScroll: true});
    // The native player stays available if the browser requires a second gesture.
    if (playback) playback.catch(() => {});
  });
});

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const allVideos = Array.from(document.querySelectorAll("video"));
allVideos.forEach(video => {
  video.addEventListener("play", () => {
    if (video.id === "cue-video" && !film.paused) {
      video.pause();
      return;
    }
    for (const other of allVideos) if (other !== video && !other.paused) other.pause();
  });
});
function tryPlaying(video) {
  // Safari and browsers in power-saving mode may require the viewer to press Play.
  video.play().catch(() => {});
}

const chapters = [...document.querySelectorAll(".chapters [data-play]")];
film.addEventListener("timeupdate", () => {
  const current = chapters.filter(ch => Number(ch.dataset.play) <= film.currentTime).at(-1);
  chapters.forEach(ch => ch.classList.toggle("is-current", ch === current));
});
const trial = document.getElementById("cue-video");
const trialToggle = document.getElementById("cue-toggle");
const trialStages = [...document.querySelectorAll(".cue-shots [data-cue]")];
const cueHighlight = document.querySelector(".cue-highlight");
let trialInView = false;
let trialUserPreference = null;
let pendingTrialTime = Number(trialStages[0].dataset.cue);
let activeTrial = -1;
const cueSpring = {position:0, velocity:0};
let cueFrame = 0;
let cueFrameTime = 0;

function paintCuePosition() {
  cueHighlight.style.transform = "translateX(" + (cueSpring.position * 100) + "%)";
}

function moveCueHighlight(now) {
  const dt = Math.max(0, (now - cueFrameTime) / 1000);
  cueFrameTime = now;
  const moving = stepCriticalSpring(cueSpring, activeTrial, 23, dt);
  cueFrame = moving ? requestAnimationFrame(moveCueHighlight) : 0;
  paintCuePosition();
}

function syncCueHighlight() {
  if (reduceMotion.matches || document.hidden || !trialInView) {
    cancelAnimationFrame(cueFrame);
    cueFrame = 0;
    cueSpring.velocity = 0;
    cueSpring.position = activeTrial;
    paintCuePosition();
  } else if (!cueFrame && cueSpring.position !== activeTrial) {
    cueFrameTime = performance.now();
    cueFrame = requestAnimationFrame(moveCueHighlight);
  }
}

function selectTrialAt(time) {
  // These cuts straddle six-frame dissolves, including the return to the first shot.
  const index = time < 4.35 || time >= 11.84 ? 0 : time < 7.94 ? 1 : 2;
  if (index === activeTrial) return;
  activeTrial = index;
  trial.dataset.shot = ["match","blocks","press"][index];
  syncCueHighlight();
  trialStages.forEach((button,i) => button.setAttribute("aria-pressed",String(i === index)));
}
function seekTrial() {
  if (pendingTrialTime !== null && trial.readyState >= HTMLMediaElement.HAVE_METADATA) {
    trial.currentTime = pendingTrialTime;
    pendingTrialTime = null;
  }
}

function syncTrialPlayback() {
  const wantsPlayback = trialUserPreference ?? !reduceMotion.matches;
  if (!trialInView || !wantsPlayback || document.hidden || !film.paused) {
    trial.pause();
    return;
  }
  if (trial.paused && allVideos.every(video => video === trial || video.paused)) {
    seekTrial();
    tryPlaying(trial);
  }
}

function updateTrial() {
  const playing = !trial.paused && !trial.ended;
  trialToggle.classList.toggle("is-playing",playing);
  const command = playing ? "Pause clips" : "Play clips";
  if (trialToggle.title !== command) {
    trialToggle.title = command;
    trialToggle.setAttribute("aria-label", command);
  }
  selectTrialAt(pendingTrialTime ?? trial.currentTime);
}
trial.addEventListener("loadedmetadata",seekTrial);
["play","pause","timeupdate","seeked","ended"].forEach(event => trial.addEventListener(event,updateTrial));
if ("requestVideoFrameCallback" in trial) {
  function followPresentedFrame(now, frame) {
    if (!trial.seeking) selectTrialAt(frame.mediaTime);
    trial.requestVideoFrameCallback(followPresentedFrame);
  }
  trial.requestVideoFrameCallback(followPresentedFrame);
}
trialToggle.addEventListener("click", () => {
  trialUserPreference = trial.paused;
  syncTrialPlayback();
});
trialStages.forEach(button => button.addEventListener("click", () => {
  pendingTrialTime = Number(button.dataset.cue);
  selectTrialAt(pendingTrialTime);
  if (trial.readyState === HTMLMediaElement.HAVE_NOTHING) {
    trial.preload = "auto";
    if (trial.networkState === HTMLMediaElement.NETWORK_EMPTY) trial.load();
  } else seekTrial();
  syncTrialPlayback();
}));
trialStages.forEach((button, index) => button.addEventListener("keydown", event => {
  const last = trialStages.length - 1;
  const next = {ArrowLeft:(index + last) % trialStages.length, ArrowRight:(index + 1) % trialStages.length, Home:0, End:last}[event.key];
  if (next === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  trialStages[next].focus({preventScroll:true});
  trialStages[next].click();
}));
new IntersectionObserver(([entry]) => {
  trialInView = entry.isIntersecting && entry.intersectionRatio >= .08;
  syncTrialPlayback();
}, {threshold:0.08}).observe(trial);
document.addEventListener("visibilitychange",syncTrialPlayback);
reduceMotion.addEventListener("change", event => {
  syncCueHighlight();
  if (event.matches && trialUserPreference === true) trialUserPreference = null;
  syncTrialPlayback();
});
film.addEventListener("pause",syncTrialPlayback);
film.addEventListener("ended",syncTrialPlayback);
updateTrial();

const menuLinks = [...document.querySelectorAll(".mast nav a")];
const menuTargets = menuLinks.map(link => [
  document.querySelector(link.hash),
  ...document.querySelectorAll('[data-nav-section="' + link.hash.slice(1) + '"]')
]);
const mast = document.querySelector(".site-header");
const opening = document.getElementById("opening");
const heroBackdrop = opening.querySelector(".hero-backdrop");
const themeColor = document.querySelector('meta[name="theme-color"]');
const paperColor = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
const cinemaColor = themeColor.content;
let lastHeroExit;
function sizeOpening() {
  document.documentElement.style.setProperty("--mast-height", mast.getBoundingClientRect().height + "px");
}
sizeOpening();
new ResizeObserver(sizeOpening).observe(mast);
let scrollFrame = 0;
function updateNavigation() {
  scrollFrame = 0;
  const scrollY = window.scrollY;
  const progress = scrollY / Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
  mast.style.setProperty("--read-progress", String(Math.max(0,Math.min(1,progress))));
  const mastHeight = mast.offsetHeight;
  const hero = opening.getBoundingClientRect();
  const onPaper = hero.bottom <= mastHeight;
  if (mast.hasAttribute("data-on-paper") !== onPaper) {
    mast.toggleAttribute("data-on-paper", onPaper);
    themeColor.content = onPaper ? paperColor : cinemaColor;
  }
  // Finish framing the film while it and the next chapter are both in view.
  const exitDistance = Math.max(1, (hero.height - mastHeight) * .6);
  const exit = Math.max(0, Math.min(1, -hero.top / exitDistance));
  const easedExit = (exit * exit * (3 - 2 * exit)).toFixed(3);
  if (easedExit !== lastHeroExit) {
    heroBackdrop.style.setProperty("--hero-exit",easedExit);
    lastHeroExit = easedExit;
  }
  const boundary = mastHeight+Math.min(165,window.innerHeight*.2);
  let current=-1;
  menuTargets.forEach((sections, i) => {
    if (sections.some(section => {
      const rect = section.getBoundingClientRect();
      return rect.top <= boundary && rect.bottom > boundary;
    })) current = i;
  });
  menuLinks.forEach((link,i) => i === current ? link.setAttribute("aria-current","location") : link.removeAttribute("aria-current"));
}
function scheduleNavigation() { if (!scrollFrame) scrollFrame=requestAnimationFrame(updateNavigation); }
window.addEventListener("scroll",scheduleNavigation,{passive:true});
window.addEventListener("resize",scheduleNavigation);
window.addEventListener("pageshow",scheduleNavigation);
updateNavigation();
