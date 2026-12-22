// Builds the pages from the files in data/. Each page has its own .html file, so its
// address works by itself, but going from one to another only swaps <main>: the
// player isn't interrupted.
import { loadData, el, media, saveLink, thumb, time, prose } from "./data.js";
import { player, iconButton, PLAY, PAUSE, DOWNLOAD, LINK } from "./player.js";

const main = document.querySelector("main");
let params = new URLSearchParams(location.search);
const LINKS = { spotify: "Spotify", soundcloud: "SoundCloud", youtube: "YouTube", instagram: "Instagram", bandcamp: "Bandcamp", website: "Website", stream: "Streaming services", links: "All links" };
const TYPES = { album: "Album", single: "Single", sessions: "Sessions", podcast: "Podcast", score: "Score" };
let data;

// ---------- pieces ----------

const releaseUrl = (r) => `release.html?id=${encodeURIComponent(r.id)}`;
const artistUrl = (id) => `artist.html?id=${encodeURIComponent(id)}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const external = (href, text, cls = "a.pill") => el(cls, { href, target: "_blank", rel: "noopener" }, text);
const linkPills = (links) => Object.entries(links ?? {}).map(([k, href]) => external(href, LINKS[k] ?? k));

// no cover: a pattern made from the title, always the same one
function pattern(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  const next = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0) >>> 0) / 2 ** 32;
  const c = document.createElement("canvas"), n = 16, g = c.getContext("2d"), hue = 260 + next() * 110;
  c.width = c.height = n;
  g.fillStyle = `hsl(${hue} 35% 13%)`; g.fillRect(0, 0, n, n);
  g.fillStyle = `hsl(${hue + 20} 45% 42%)`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n / 2; x++) if (next() > 0.55) { g.fillRect(x, y, 1, 1); g.fillRect(n - 1 - x, y, 1, 1); }
  return c.toDataURL();
}
const cover = (r) => el(r.image ? "img" : "img.pixels", { src: r.image ? media(r.image) : pattern(r.title), alt: "", loading: "lazy" });

function playButton(release, i, cls = "button.play") {
  const song = release.songs[i ?? 0];
  const b = el(cls, { type: "button", onclick: (e) => { e.preventDefault(); player.toggle(release, data.names(release), i); } });
  const draw = () => {
    const on = player.isPlaying(release, i);
    b.innerHTML = on ? PAUSE : PLAY;
    b.setAttribute("aria-label", `${on ? "Pause" : "Play"} ${i == null ? release.title : song.title}`);
  };
  return player.follow(b, draw);
}

// a cover with its record sliding out
const sleeve = (r) => el("div.sleeve", {}, el("div.vinyl", {}), cover(r));

function releaseCard(r) {
  const n = r.songs.length;
  return el("article.card", {},
    el("div.card-art", {}, sleeve(r), n > 0 && playButton(r)),
    el("h3", {}, el("a.cover-link", { href: releaseUrl(r) }, r.title)),
    el("p", {}, data.names(r)),
    el("small", {}, [TYPES[r.type] ?? r.type, n > 1 && plural(n, "song")].filter(Boolean).join(" · ")));
}

let toastTimer;
function toast(text) {
  const t = document.querySelector(".toast") ?? document.body.appendChild(el("div.toast", { role: "status" }));
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 2000);
}
async function share(r, i) {
  const url = new URL(releaseUrl(r) + (i == null ? "" : `&song=${i + 1}`), location.href).href;
  try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { prompt("Copy this link:", url); }
}

// one song: in its release, or among search results
function songRow(r, i, found) {
  const s = r.songs[i];
  const credits = s.credits?.map((c) => `${data.artist.get(c.artist)?.name ?? c.name} (${c.role})`).join(", ");
  const save = r.downloads !== false && el("a.icon", { ...saveLink(s), "aria-label": `Download ${s.title}`, title: "Download" });
  if (save) save.innerHTML = DOWNLOAD;
  const row = el("div.song", { onclick: (e) => { if (!e.target.closest("a, button")) player.toggle(r, data.names(r), i); } },
    playButton(r, i), found && cover({ ...r, image: s.image || r.image }),
    el("div", {}, el("strong", {}, s.title), found ? el("small", {}, data.names(r), " · ", el("a", { href: releaseUrl(r) }, r.title)) : credits && el("small", {}, credits)),
    iconButton(`Copy link to ${s.title}`, LINK, () => share(r, i)), save);
  return player.follow(row, () => row.classList.toggle("on", player.isOn(r, i)));
}

// the parts of a long piece: click one to jump there
function moments(r, i) {
  const list = el("ul.moments", {}, r.songs[i].timestamps.map((t) => el("li", {},
    el("button", { type: "button", onclick: () => player.play(r, data.names(r), i, t.time) }, time(t.time)),
    el("div", {}, el("strong", {}, [t.movement, t.label].filter(Boolean).join(" · ")), el("p", {}, t.text ?? "")))));
  return player.follow(list, () => {
    const m = player.isOn(r, i) ? player.moment() : -1;
    [...list.children].forEach((li, n) => li.classList.toggle("on", n === m));
  }, "time");
}

function artistCard(a) {
  const face = a.image ? el("img", { src: media(a.image), alt: "", loading: "lazy" }) : el("span.initials", {}, a.name.split(/\s+/).filter((w) => !/^(the|and)$/i.test(w)).map((w) => w[0]).slice(0, 2).join(""));
  const counts = [plural(data.releasesBy(a.id).length, "release"), data.videosBy(a.id).length > 0 && plural(data.videosBy(a.id).length, "video")];
  return el("a.artist", { href: artistUrl(a.id) }, face, el("strong", {}, a.name), el("small", {}, counts.filter(Boolean).join(" · ")));
}

function openVideo(v) {
  player.pause();
  const box = el("dialog.video-box", { "aria-label": v.title },
    el("iframe", { src: `https://www.youtube-nocookie.com/embed/${v.youtube}?autoplay=1&rel=0`, title: v.title, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" }),
    el("div", {}, el("strong", {}, v.title), external(`https://www.youtube.com/watch?v=${v.youtube}`, "Open in YouTube"), el("button.pill", { type: "button", onclick: () => box.close() }, "Close")));
  box.addEventListener("close", () => box.remove());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  document.body.append(box);
  box.showModal();
}
function openPicture(p) {
  const box = el("dialog.picture-box", { "aria-label": p.text, onclick: () => box.close() }, el("img", { src: p.image, alt: p.text }), el("button.pill", { type: "button" }, "Close"));
  box.addEventListener("close", () => box.remove());
  document.body.append(box);
  box.showModal();
}
function artwork(r) {
  const box = el("div.artwork", {}, r.art.map((p) => el("button", { type: "button", "aria-label": `Enlarge: ${p.text}`, onclick: () => openPicture(p) }, el("img", { src: p.image, alt: "", loading: "lazy" }))));
  if (r.artBackground) box.style.backgroundImage = `url("${r.artBackground}")`;
  return el("section.row", { id: "art" }, el("header", {}, el("h2", {}, "Album art")), box);
}
const watch = (v) => (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); openVideo(v); };

function videoCard(v) {
  const mark = el("span.play", { "aria-hidden": "true" });
  mark.innerHTML = PLAY;
  return el("a.card.video", { href: `https://www.youtube.com/watch?v=${v.youtube}`, onclick: watch(v) },
    el("div.card-art", {}, el("img", { src: thumb(v.youtube), alt: "", loading: "lazy", width: 320, height: 180 }), mark),
    el("h3", {}, v.title), el("p", {}, data.names(v)));
}

const arrow = (label, text, onclick) => el("button.arrow", { type: "button", "aria-label": label, onclick }, text);

// a heading and a row that scrolls sideways
function row(id, title, cards, { all, cls = "" } = {}) {
  if (!cards.length) return null;
  const track = el(`div.track${cls}`, { tabindex: 0, role: "group", "aria-label": title }, cards);
  const move = (d) => track.scrollBy({ left: d * track.clientWidth * 0.85, behavior: "smooth" });
  const prev = arrow(`Back in ${title}`, "‹", () => move(-1)), next = arrow(`More of ${title}`, "›", () => move(1));
  const check = () => {
    prev.disabled = track.scrollLeft < 5;
    next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 5;
    prev.hidden = next.hidden = prev.disabled && next.disabled;
  };
  track.addEventListener("scroll", check, { passive: true });
  new ResizeObserver(check).observe(track);
  return el("section.row", { id },
    el("header", {}, el("h2", {}, title), all && el("a.pill", { href: all }, "View all"), el("div.arrows", {}, prev, next)), track);
}
const grid = (id, title, cards, cls = "") => cards.length > 0 && el("section.row", { id }, el("header", {}, el("h2", {}, title)), el(`div.grid${cls}`, {}, cards));

// ---------- the banner ----------

function slide(s) {
  if (s.release) {
    const r = data.release.get(s.release);
    return el("div.slide.split", {},
      el("div", {}, el("small", {}, s.label ?? TYPES[r.type]), el("h2", {}, s.title ?? r.title), el("p", {}, s.text ?? data.names(r)),
        el("div.buttons", {}, r.songs.length > 0 && el("button.main", { type: "button", onclick: () => player.play(r, data.names(r)) }, "Play"), el("a.pill", { href: releaseUrl(r) }, "Learn more"))),
      sleeve(r));
  }
  if (s.video) {
    const v = data.video.get(s.video);
    return el("div.slide.split", {},
      el("div", {}, el("small", {}, s.label ?? "Music video"), el("h2", {}, s.title ?? v.title), el("p", {}, s.text ?? data.names(v)),
        el("div.buttons", {}, el("a.main", { href: `https://www.youtube.com/watch?v=${v.youtube}`, onclick: watch(v) }, "Watch"))),
      el("img.still", { src: thumb(v.youtube), alt: "", width: 320, height: 180 }));
  }
  const covers = (s.fan ?? []).map((id) => data.release.get(id));
  return el("div.slide.center", {},
    el("div", {}, s.image && el("img.slide-image", { src: s.image, alt: "" }), el("h1", {}, s.title), s.text && el("p", {}, s.text),
      s.button && el("div.buttons", {}, el("a.main", { href: s.link }, s.button), el("a.pill", { href: "#contact" }, "Work with us"))),
    covers.length > 0 && el("div.fan", { "aria-hidden": "true" }, covers.map((r, i) => { const d = el("div", {}, cover(r)); d.style.setProperty("--turn", `${(i - (covers.length - 1) / 2) * (150 / covers.length)}deg`); return d; }), el("div.vinyl", {})));
}

function banner(slides) {
  const track = el("div.banner-track", { tabindex: 0, role: "group", "aria-label": "Highlights" }, slides.map(slide));
  let at = 0, timer;
  const to = (i) => {
    at = (i + slides.length) % slides.length;
    const s = track.children[at];
    track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.clientWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const stop = () => { clearInterval(timer); timer = null; pause.textContent = "Resume"; };
  const start = () => { clearInterval(timer); timer = setInterval(() => { if (!box.isConnected) return clearInterval(timer); if (!document.hidden && !box.matches(":hover, :focus-within")) to(at + 1); }, 7000); pause.textContent = "Pause"; };
  const dots = slides.map((_, i) => el("button.dot", { type: "button", "aria-label": `Highlight ${i + 1} of ${slides.length}`, onclick: () => { stop(); to(i); } }));
  const pause = el("button.pause", { type: "button", onclick: () => (timer ? stop() : start()) }, "Pause");
  const box = el("section.banner", { "aria-label": "Highlights" }, track,
    el("div.banner-nav", {}, dots, pause, el("div.arrows", {}, arrow("Previous highlight", "‹", () => { stop(); to(at - 1); }), arrow("Next highlight", "›", () => { stop(); to(at + 1); }))));
  const mark = () => {
    const middle = track.scrollLeft + track.clientWidth / 2;
    at = [...track.children].reduce((best, s, i, all) => (Math.abs(s.offsetLeft + s.clientWidth / 2 - middle) < Math.abs(all[best].offsetLeft + all[best].clientWidth / 2 - middle) ? i : best), 0);
    dots.forEach((d, i) => d.toggleAttribute("aria-current", i === at));
  };
  track.addEventListener("scroll", mark, { passive: true });
  requestAnimationFrame(mark);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) stop(); else start();
  return box;
}

// ---------- the pages ----------

function radio() {
  const text = el("div", { "aria-live": "polite" });
  const button = el("button.main", { type: "button", onclick: () => (player.radio ? player.stopRadio() : player.startRadio(data.tracks)) });
  const box = el("section.radio", { "aria-label": "Loonatic Radio" }, el("div.vinyl", {}), el("div", {}, el("small", {}, "Loonatic Radio"), text, el("div.buttons", {}, button)));
  return player.follow(box, () => {
    const on = player.radio;
    button.textContent = on ? "Stop radio" : "Tune in";
    box.classList.toggle("on", !!on && player.isPlaying(on.now.release, on.now.i));
    text.replaceChildren(el("h1", {}, on ? on.now.song.title : "Loonatic Tunes"),
      el("p", {}, on ? `${on.now.by} · ${on.now.release.title}` : "Every song in the library, in a random order."),
      on?.next.length ? el("p.next", {}, `Up next: ${on.next.map((t) => t.song.title).join(" · ")}`) : "");
  });
}

const pages = {
  home() {
    document.title = "Loonatic Productions";
    const h = data.home;
    return [
      banner(h.banner),
      row("artists", "Artists", h.artists.map((id) => artistCard(data.artist.get(id))), { all: "artist.html", cls: ".artists" }),
      row("music", "Music", h.music.map((id) => releaseCard(data.release.get(id))), { all: "loonatic-tunes.html" }),
      row("videos", "Videos", h.videos.map((id) => videoCard(data.video.get(id))), { cls: ".videos" }),
      el("section.panel", { id: "about" },
        el("h2", {}, "About"), el("p.lead", {}, h.about.text),
        el("div.services", {}, h.about.services.map((s) => el("div", {}, el("h3", {}, s.title), el("p", {}, s.text)))),
        el("dl.milestones", {}, h.about.milestones.map((m) => el("div", {}, el("dt", {}, m.label), el("dd", {}, String(m.number)))))),
    ];
  },

  tunes() {
    document.title = "Loonatic Tunes | Loonatic Productions";
    const results = el("div");
    const box = el("input", { type: "search", placeholder: "Search artists, songs, albums", "aria-label": "Search artists, songs, albums", value: params.get("q") ?? "" });
    const kinds = [["", "All"], ["album", "Albums"], ["single", "Singles"], ["sessions", "Sessions"]];
    let kind = kinds.some(([k]) => k === params.get("type")) ? params.get("type") : "";
    const filters = kinds.map(([k, label]) => el("button.pill", { type: "button", onclick: () => { kind = kind === k ? "" : k; show(); } }, label));
    const show = () => {
      const q = box.value.trim().toLowerCase(), has = (...texts) => texts.some((t) => t?.toLowerCase().includes(q));
      const people = (ids) => ids.flatMap((id) => { const a = data.artist.get(id); return [a?.name, a?.fullName]; });
      filters.forEach((b, i) => b.setAttribute("aria-pressed", kinds[i][0] === kind));
      const releases = data.releases.filter((r) => (!kind || r.type === kind) && (!q || has(r.title, ...people(r.artists))));
      const songs = q ? data.tracks.filter(({ song, release }) => (!kind || release.type === kind) && has(song.title, ...(song.credits ?? []).flatMap((c) => (c.artist ? people([c.artist]) : [c.name])))) : [];
      const artists = q && !kind ? data.artists.filter((a) => has(a.name, a.fullName)) : [];
      const found = [
        grid("found-artists", "Artists", artists.map(artistCard), ".artists"),
        songs.length > 0 && el("section.row", {}, el("header", {}, el("h2", {}, "Songs")), el("ul.songs", {}, songs.map((t) => el("li", {}, songRow(t.release, t.i, true))))),
        grid("releases", q ? "Releases" : "Library", releases.map(releaseCard)),
      ].filter(Boolean);
      results.replaceChildren(...(found.length ? found : [el("p.empty", {}, `Nothing found for “${box.value.trim()}”.`)]));
      if (!q && !kind) results.querySelector("h2").after(el("small", {}, `${plural(data.releases.length, "release")} · ${plural(data.tracks.length, "song")}`));
      // in the address, so the back button returns to the same results
      const p = new URLSearchParams([["q", box.value.trim()], ["type", kind]].filter(([, v]) => v));
      shown = `tunes?${p}`;
      history.replaceState(null, "", location.pathname + (p.size ? `?${p}` : ""));
    };
    box.addEventListener("input", show);
    show();
    return [radio(), el("div.finder", { role: "search" }, box, el("div", {}, filters)), results];
  },

  artist() {
    const a = data.artist.get(params.get("id"));
    if (!a) {
      document.title = "Artists | Loonatic Productions";
      return [grid("artists", "Artists", data.artists.map(artistCard), ".artists")];
    }
    document.title = `${a.name} | Loonatic Productions`;
    return [
      el("section.top", {}, a.image ? el("img.face", { src: media(a.image), alt: "" }) : null,
        el("div", {}, el("small", {}, "Artist"), el("h1", {}, a.name), a.fullName && el("p", {}, a.fullName), a.bio && prose(a.bio), el("div.buttons", {}, linkPills(a.links)))),
      grid("music", "Music", data.releasesBy(a.id).map(releaseCard)),
      grid("guest", "Also featured on", data.guestOn(a.id).map(releaseCard)),
      grid("videos", "Videos", data.videosBy(a.id).map(videoCard), ".videos"),
    ];
  },

  release() {
    const r = data.release.get(params.get("id"));
    if (!r) return document.title = "Not found | Loonatic Productions", [el("section.top", {}, el("div", {}, el("h1", {}, "Not found"), el("p", {}, "There’s no release at this address."), el("a.main", { href: "index.html#music" }, "See all music")))];
    document.title = `${r.title} by ${data.names(r)} | Loonatic Productions`;
    return [
      el("section.top", {}, sleeve(r),
        el("div", {}, el("small", {}, TYPES[r.type] ?? r.type), el("h1", {}, r.title),
          el("p", {}, r.artists.flatMap((id, i) => [i ? " and " : null, el("a", { href: artistUrl(id) }, data.artist.get(id).name)])),
          el("div.buttons", {}, r.songs.length > 0 && el("button.main", { type: "button", onclick: () => player.play(r, data.names(r)) }, r.songs.length > 1 ? "Play all" : "Play"), linkPills(r.links), el("button.pill", { type: "button", onclick: () => share(r) }, "Share")))),
      r.description && el("section.text", {}, prose(r.description)),
      r.songs.length > 0 && el("section.row", {}, el("header", {}, el("h2", {}, r.songs.length > 1 ? "Songs" : "Listen")),
        el("ol.songs", {}, r.songs.map((s, i) => el("li", {}, songRow(r, i), s.timestamps?.length > 0 && moments(r, i))))),
      r.art?.length > 0 && artwork(r),
      grid("videos", "Videos", data.videos.filter((v) => v.release === r.id).map(videoCard), ".videos"),
    ];
  },
};

// ---------- going from page to page ----------

const NAMES = { "": "home", index: "home", artist: "artist", release: "release", "loonatic-tunes": "tunes" };
const pageOf = (url) => NAMES[url.pathname.split("/").pop().replace(/\.html$/, "")];
const key = (url) => `${pageOf(url)}?${url.searchParams}`;
const jump = (hash) => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
let shown;

function render(url) {
  params = url.searchParams;
  shown = key(url);
  main.replaceChildren(...pages[pageOf(url)]().filter(Boolean));
}

document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a[href]");
  if (!data || !a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download")) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || !pageOf(url)) return;
  e.preventDefault();
  const same = key(url) === shown;
  if (!same || url.hash !== location.hash) history.pushState(null, "", url);
  if (!same) { render(url); main.focus({ preventScroll: true }); }
  if (url.hash.length > 1) jump(url.hash);
  else scrollTo({ top: 0, behavior: same ? "smooth" : "instant" });
});
// back and forward: the browser puts the scroll position back itself
addEventListener("popstate", () => { const url = new URL(location.href); if (data && key(url) !== shown) render(url); });

// Tunes links from before: ?album=<number or id>&song=<counted from 0>
function oldTunesLink(url) {
  const album = url.searchParams.get("album"), song = url.searchParams.get("song");
  const r = pageOf(url) === "tunes" && album && data.releases.find((x) => x.id === album || String(x.oldTunesNumber) === album);
  return r ? new URL(releaseUrl(r) + (/^\d+$/.test(song) ? `&song=${+song + 1}` : ""), url) : url;
}

try {
  data = await loadData();
  data.tracks = data.releases.flatMap((release) => release.songs.map((song, i) => ({ song, release, i, by: data.names(release) })).filter((t) => !t.song.copy));
  const url = oldTunesLink(new URL(location.href));
  if (url.href !== location.href) history.replaceState(null, "", url);
  render(url);
  const { email, links } = data.home.contact;
  document.querySelector("footer .buttons").replaceChildren(el("a.main", { href: `mailto:${email}` }, email), ...linkPills(links));
  if (url.hash.length > 1) jump(url.hash);
  // a link to one song starts it
  const r = pageOf(url) === "release" && data.release.get(params.get("id")), n = params.get("song") - 1;
  if (r && r.songs[n]) player.play(r, data.names(r), n);
} catch (err) {
  console.error(err);
  main.replaceChildren(el("section.top", {}, el("div", {}, el("h1", {}, "Something went wrong"), el("p", {}, "The page couldn’t load. Please try again in a minute."))));
}
