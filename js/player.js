// The bar at the bottom. It stays put while pages change, so music keeps playing.
import { el, media, saveLink, time } from "./data.js";

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const PLAY = icon("M8 5v14l11-7z");
export const PAUSE = icon("M6 5h4v14H6zm8 0h4v14h-4z");
export const DOWNLOAD = icon("M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z");
export const LINK = icon("M3.9 12c0-1.7 1.4-3.1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12zM8 13h8v-2H8zm9-6h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10z");
const PREV = icon("M6 6h2v12H6zm3.5 6 8.5 6V6z");
const NEXT = icon("M16 6h2v12h-2zM6 18l8.5-6L6 6z");
const LOOP = icon("M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z");
const LOUD = icon("M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z");
const MUTED = icon("M3 9v6h4l5 5V4L7 9zm18.5.9-1.4-1.4-2.1 2.1-2.1-2.1-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2.1-2.1z");

const audio = new Audio(), next = new Audio();
audio.preload = "none";
audio.volume = 0.8;
let queue = [], at = -1, dragging = false, startAt = 0, tracks = null, failed = 0;

// parts of the page that follow the music; one that has left the page is dropped
const watchers = { change: new Map(), time: new Map() };
const tell = (what) => watchers[what].forEach((f, node) => (node.isConnected ? f() : watchers[what].delete(node)));

export function iconButton(label, svg, onclick, cls = "button.icon") {
  const b = el(cls, { type: "button", "aria-label": label, title: label, onclick });
  b.innerHTML = svg;
  return b;
}
const art = el("img", { alt: "" });
const title = el("a.player-title"), sub = el("span");
const toggle = iconButton("Play", PLAY, () => (audio.paused ? resume() : audio.pause()), "button.icon.big");
const loop = iconButton("Repeat this song", LOOP, () => { audio.loop = !audio.loop; loop.setAttribute("aria-pressed", audio.loop); });
loop.setAttribute("aria-pressed", "false");
const save = el("a.icon", { "aria-label": "Download this song", title: "Download this song" });
save.innerHTML = DOWNLOAD;
const seek = el("input", { type: "range", min: 0, max: 1000, value: 0, "aria-label": "Position in song" });
const mute = iconButton("Mute", LOUD, () => { audio.muted = !audio.muted; });
const volume = el("input", { type: "range", min: 0, max: 100, value: 80, "aria-label": "Volume" });
const now = el("time", {}, "0:00"), total = el("time", {}, "0:00");
const bar = el("div.player", { role: "region", "aria-label": "Music player", hidden: true },
  el("div.player-song", {}, art, el("div", {}, title, sub)),
  el("div.player-buttons", {}, iconButton("Previous song", PREV, () => go(audio.currentTime > 4 ? at : at - 1)), toggle, iconButton("Next song", NEXT, () => go(at + 1))),
  el("div.player-seek", {}, now, seek, total, el("div.player-more", {}, loop, save), el("div.player-volume", {}, mute, volume)));
document.body.append(bar);

// a browser may refuse to start sound before the visitor has clicked anything:
// the song is then ready and waiting in the bar
const resume = () => audio.play().catch(() => {});
const shuffled = () => tracks.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const moment = () => queue[at]?.song.timestamps?.findLastIndex((t) => t.time <= audio.currentTime) ?? -1;

function describe() {
  const { song, release, by } = queue[at], m = song.timestamps?.[moment()];
  const place = [m?.movement, m?.label].filter(Boolean).join(" · ") || (song.title === release.title ? "" : release.title);
  const text = [tracks && "Radio", by, place].filter(Boolean).join(" · ");
  if (sub.textContent !== text) sub.textContent = text;
}

function go(i, seconds = 0) {
  if (tracks && i >= queue.length) { queue = shuffled(); i = 0; }
  if (i < 0) i = 0;
  if (i >= queue.length) return;
  at = i;
  const { song, release, by } = queue[i];
  startAt = seconds;
  audio.src = media(song.audio);
  now.textContent = total.textContent = "0:00";
  seek.value = 0;
  title.textContent = song.title;
  title.href = `release.html?id=${release.id}`;
  const { href, target } = saveLink(song);
  save.href = href;
  save.target = target ?? "";
  save.hidden = release.downloads === false;
  const image = media(song.image || release.image);
  art.hidden = !image;
  if (image) art.src = image;
  bar.hidden = false;
  document.body.classList.add("playing");
  describe();
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: by, album: release.title, artwork: image ? [{ src: new URL(image, location.href).href }] : [] });
  resume();
  tell("change");
}

audio.addEventListener("loadedmetadata", () => { failed = 0; if (startAt) audio.currentTime = startAt; startAt = 0; total.textContent = time(audio.duration); });
audio.addEventListener("timeupdate", () => {
  now.textContent = time(audio.currentTime);
  if (!dragging && audio.duration) seek.value = (audio.currentTime / audio.duration) * 1000;
  if (!audio.error && at >= 0) describe();
  // fetch the next song shortly before it's needed
  const coming = queue[at + 1];
  if (coming && audio.duration - audio.currentTime < 20 && next.src !== media(coming.song.audio)) { next.preload = "auto"; next.src = media(coming.song.audio); }
  tell("time");
});
for (const e of ["play", "pause"]) audio.addEventListener(e, () => {
  toggle.innerHTML = audio.paused ? PLAY : PAUSE;
  toggle.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
  toggle.title = audio.paused ? "Play" : "Pause";
  tell("change");
});
audio.addEventListener("ended", () => go(at + 1));
audio.addEventListener("error", () => {
  sub.textContent = "This song couldn’t be loaded. Try again later.";
  // the radio moves on by itself, unless nothing loads
  const broken = at;
  if (tracks && ++failed < 4) setTimeout(() => { if (tracks && at === broken && audio.error) go(at + 1); }, 2000);
});
audio.addEventListener("volumechange", () => { mute.innerHTML = audio.muted || !audio.volume ? MUTED : LOUD; mute.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute"); });
volume.addEventListener("input", () => { audio.volume = volume.value / 100; audio.muted = false; });
seek.addEventListener("input", () => { dragging = true; });
seek.addEventListener("change", () => { if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration; dragging = false; });
if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("previoustrack", () => go(at - 1));
  navigator.mediaSession.setActionHandler("nexttrack", () => go(at + 1));
}

export const player = {
  // play a release from song number `i`; the same song again pauses it
  toggle(release, by, i) {
    if (this.isOn(release, i)) return audio.paused ? resume() : audio.pause();
    this.play(release, by, i);
  },
  play(release, by, i = 0, seconds = 0) {
    if (this.isOn(release, i) && audio.duration && !tracks) { audio.currentTime = seconds; return resume(); }
    tracks = null;
    queue = release.songs.map((song, n) => ({ song, release, by, i: n }));
    go(i, seconds);
  },
  // every song there is, in a random order, for ever
  startRadio(all) { tracks = all; failed = 0; queue = shuffled(); go(0); },
  stopRadio() { tracks = null; audio.pause(); queue = queue.slice(0, at + 1); describe(); tell("change"); },
  get radio() { return tracks ? { now: queue[at], next: queue.slice(at + 1, at + 5) } : null; },
  pause: () => audio.pause(),
  isOn: (release, i) => queue[at]?.release === release && (i == null || queue[at].i === i),
  isPlaying(release, i) { return this.isOn(release, i) && !audio.paused; },
  moment,
  // call f when the song or its play state changes ("change"), or as it plays ("time")
  follow(node, f, what = "change") { watchers[what].set(node, f); f(); return node; },
};
