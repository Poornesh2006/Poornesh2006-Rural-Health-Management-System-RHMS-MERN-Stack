// Links printed in the first guide pointed to /guide/#film-name.
if (location.hash.startsWith("#film-") && !location.pathname.includes("/videos")) location.replace("videos/#" + location.hash.slice(6));
// Someone who scanned a QR code wants that film: start it (they have no sound).
const wanted = location.pathname.includes("/videos") && document.getElementById(location.hash.slice(1))?.querySelector("video");
if (wanted) { wanted.muted = true; wanted.play().catch(() => {}); }
// The chapter being read is marked in the side menu.
const links = new Map([...document.querySelectorAll(".side a")].map((link) => [link.hash.slice(1), link]));
if (links.size) {
  const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    links.forEach((link) => link.classList.remove("now"));
    links.get(entry.target.id).classList.add("now");
  }), { rootMargin: "-20% 0px -75% 0px" });
  document.querySelectorAll(".chap").forEach((chapter) => seen.observe(chapter));
}
// Search and level buttons above the questions.
const filter = document.querySelector(".filter");
if (filter) {
  filter.hidden = false;
  let level = "";
  const questions = [...document.querySelectorAll(".qa")];
  const apply = () => {
    const words = filter.querySelector("input").value.toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const item of questions) {
      const text = item.textContent.toLowerCase();
      item.hidden = Boolean(level && item.dataset.level !== level) || !words.every((word) => text.includes(word));
      if (!item.hidden) count += 1;
    }
    filter.querySelector("[role=status]").textContent = count + " of " + questions.length + " questions";
  };
  filter.addEventListener("input", apply);
  filter.addEventListener("click", (event) => {
    if (!event.target.dataset || event.target.dataset.level === undefined) return;
    level = event.target.dataset.level;
    filter.querySelectorAll("button").forEach((button) => button.setAttribute("aria-pressed", String(button === event.target)));
    apply();
  });
  apply();
}
