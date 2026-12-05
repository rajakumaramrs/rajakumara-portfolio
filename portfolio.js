const rail = document.querySelector("#sidebar");
const layout = document.querySelector(".layout");
const nav = document.querySelector(".side-nav");
const links = [...nav.querySelectorAll("a")];
const sections = links.map(link => document.querySelector(link.hash));
const marker = document.querySelector(".nav-highlight");
const currentLabel = document.querySelector("#current-section");
const dialog = document.querySelector("#mobile-dialog");
const menuButton = document.querySelector(".open-menu");
const closeButton = document.querySelector(".close-menu");
const mobile = matchMedia("(max-width: 780px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const motion = window.Motion;
const easing = [0.22, 1, 0.36, 1];
let currentId = "overview";
let selectedByLink = "";
let markerAnimation;
let drawerAnimation;
let closing = false;
let frame = 0;

function canAnimate() {
  return Boolean(motion) && !reduced.matches;
}

function positionMarker(animate) {
  const active = nav.querySelector("[aria-current]");
  if (!active || !nav.getClientRects().length) return;
  const previousTop = marker.getBoundingClientRect().top;
  const showMotion = animate && !marker.hidden && canAnimate();
  markerAnimation?.stop();
  marker.hidden = false;
  marker.style.top = active.offsetTop + "px";
  marker.style.height = active.offsetHeight + "px";
  marker.style.transform = "none";
  nav.classList.add("animated");
  if (showMotion) {
    const offset = previousTop - active.getBoundingClientRect().top;
    markerAnimation = motion.animate(marker, {
      transform: ["translateY(" + offset + "px)", "translateY(0px)"]
    }, { duration: .27, ease: easing });
  }
}

function markSection(id) {
  if (currentId === id) return;
  currentId = id;
  for (const link of links) {
    if (link.hash === "#" + id) {
      link.setAttribute("aria-current", "location");
      currentLabel.textContent = link.textContent.trim();
    } else {
      link.removeAttribute("aria-current");
    }
  }
  positionMarker(true);
}

function followScroll() {
  frame = 0;
  if (selectedByLink) return;
  const line = document.querySelector(".topbar").offsetHeight + Math.min(innerHeight * .18, 145);
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top > line) break;
    active = section;
  }
  if (scrollY > 0 && Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2) {
    active = sections.at(-1);
  }
  markSection(active.id);
}

function queueScroll() {
  if (!frame) frame = requestAnimationFrame(followScroll);
}

function releaseSelection() {
  selectedByLink = "";
  queueScroll();
}

function chooseSection(hash) {
  const section = sections.find(item => "#" + item.id === hash);
  if (!section) return;
  selectedByLink = section.id;
  markSection(section.id);
  return section;
}

function restorePage() {
  drawerAnimation?.stop();
  closing = false;
  if (dialog.open) dialog.close();
  dialog.style.transform = "";
  document.documentElement.classList.remove("drawer-open");
  menuButton.setAttribute("aria-expanded", "false");
}

async function closeDrawer() {
  if (!dialog.open || closing) return;
  closing = true;
  drawerAnimation?.stop();
  if (canAnimate()) {
    drawerAnimation = motion.animate(dialog, { transform: "translateX(-100%)" },
      { duration: .18, ease: "easeIn" });
    await drawerAnimation;
  }
  if (closing) restorePage();
}

function syncLayout() {
  restorePage();
  const useDrawer = mobile.matches && typeof dialog.showModal === "function";
  if (useDrawer) dialog.append(rail);
  else layout.prepend(rail);
  menuButton.hidden = !useDrawer;
  closeButton.hidden = !useDrawer;
  positionMarker(false);
  queueScroll();
}

menuButton.addEventListener("click", () => {
  dialog.showModal();
  document.documentElement.classList.add("drawer-open");
  menuButton.setAttribute("aria-expanded", "true");
  positionMarker(false);
  closeButton.focus({ preventScroll: true });
  if (canAnimate()) {
    drawerAnimation = motion.animate(dialog, { transform: ["translateX(-100%)", "translateX(0%)"] },
      { duration: .32, ease: easing });
  }
});

closeButton.addEventListener("click", closeDrawer);
dialog.addEventListener("cancel", event => {
  event.preventDefault();
  closeDrawer();
});
dialog.addEventListener("click", event => {
  if (event.target === dialog && event.clientX >= dialog.getBoundingClientRect().right) closeDrawer();
});

document.addEventListener("click", async event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const section = chooseSection(link.hash);
  if (!section || !dialog.open) return;
  event.preventDefault();
  await closeDrawer();
  if (location.hash !== link.hash) location.hash = link.hash;
  else section.scrollIntoView();
  section.focus({ preventScroll: true });
});

window.addEventListener("scroll", queueScroll, { passive: true });
window.addEventListener("wheel", releaseSelection, { passive: true });
window.addEventListener("touchmove", releaseSelection, { passive: true });
window.addEventListener("pointerdown", event => {
  if (event.clientX >= document.documentElement.clientWidth) releaseSelection();
});
window.addEventListener("keydown", event => {
  if (["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(event.key)) releaseSelection();
});
window.addEventListener("hashchange", () => {
  selectedByLink = "";
  if (!chooseSection(location.hash)) queueScroll();
});
window.addEventListener("resize", () => { positionMarker(false); queueScroll(); });
mobile.addEventListener("change", syncLayout);
document.fonts.ready.then(() => positionMarker(false));
syncLayout();
chooseSection(location.hash);

let revealObserver;
let entranceAnimations = [];
function updateMotion() {
  revealObserver?.disconnect();
  for (const animation of entranceAnimations) animation.complete();
  entranceAnimations = [];
  if (!canAnimate()) {
    markerAnimation?.complete();
    drawerAnimation?.complete();
    return;
  }
  if (!location.hash || location.hash === "#overview") {
    entranceAnimations.push(motion.animate(".enter", { opacity: [.68, 1], y: [10, 0] },
      { delay: motion.stagger(.045), duration: .45, ease: easing }));
  }
  if (!("IntersectionObserver" in window)) return;
  revealObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      entranceAnimations.push(motion.animate(target, { opacity: [.7, 1], y: [9, 0] },
        { duration: .36, ease: easing }));
      revealObserver.unobserve(target);
    }
  }, { threshold: .08 });
  document.querySelectorAll("[data-reveal]").forEach(el => revealObserver.observe(el));
}
reduced.addEventListener("change", updateMotion);
updateMotion();

const copyButton = document.querySelector("#copy-email");
const status = document.querySelector("#copy-status");
let resetCopy;
if (navigator.clipboard?.writeText) {
  copyButton.hidden = false;
  copyButton.addEventListener("click", async () => {
    clearTimeout(resetCopy);
    try {
      await navigator.clipboard.writeText(document.querySelector(".email").textContent.trim());
      status.textContent = "Email address copied.";
      copyButton.querySelector("use").setAttribute("href", "#i-check");
    } catch {
      status.textContent = "Select the address to copy it.";
    }
    resetCopy = setTimeout(() => {
      status.textContent = "";
      copyButton.querySelector("use").setAttribute("href", "#i-copy");
    }, 2400);
  });
}
