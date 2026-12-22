// Loads the files in data/ and ties them together. Every page uses this.

const load = async (name) => {
  const res = await fetch(`data/${name}.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`data/${name}.json: ${res.status}`);
  try { return await res.json(); } catch (err) { throw new Error(`data/${name}.json has a mistake: ${err.message}`); }
};

export async function loadData() {
  const [artists, releases, videos, home] = await Promise.all(["artists", "releases", "videos", "home"].map(load));
  const artist = new Map(artists.map((a) => [a.id, a]));
  const release = new Map(releases.map((r) => [r.id, r]));
  const video = new Map(videos.map((v) => [v.youtube, v]));

  // a song can point at one on another release: { "from": "release-id", "song": "Title" }
  for (const r of releases) {
    r.songs = (r.songs ?? []).map((s) => {
      if (!s.from) return s;
      const original = release.get(s.from)?.songs?.find((o) => o.title === s.song);
      return original && { ...original, copy: true };
    }).filter(Boolean);
  }
  const by = (list, id) => list.filter((x) => x.artists.includes(id));
  // no picture of the artist: the cover of something they made
  for (const a of artists) a.image ??= by(releases, a.id).find((r) => r.image)?.image;
  return {
    artists, releases, videos, home, artist, release, video,
    releasesBy: (id) => by(releases, id),
    videosBy: (id) => by(videos, id),
    // releases by other people that credit this artist on a song
    guestOn: (id) => releases.filter((r) => !r.artists.includes(id) && r.songs.some((s) => s.credits?.some((c) => c.artist === id))),
    names: (x) => x.artists.map((id) => artist.get(id)?.name ?? id).join(" and "),
  };
}

// Dropbox share links, as something the browser can play or show…
export const media = (url) => dropbox(url, "raw", "dl");
// …or save: where a song's download button goes
export function saveLink(song) {
  const direct = song.download || song.audio.includes("dropbox.com");
  return { href: dropbox(song.download ?? song.audio, "dl", "raw"), target: direct ? null : "_blank" };
}
function dropbox(url, want, not) {
  if (!url?.includes("dropbox.com")) return url;
  const u = new URL(url);
  u.searchParams.delete(not);
  u.searchParams.set(want, "1");
  return u.href;
}

export const thumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const time = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

// el("a.card", { href }, child, "text", …)
export function el(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split(".");
  const node = document.createElement(name || "div");
  if (classes.length) node.className = classes.join(" ");
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

// The little formatting descriptions use: **bold**, *italic*, [text](link), bare
// links, > quotes, and an empty line between paragraphs.
export function prose(lines) {
  const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const inline = (s) => escape(s)
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<]+)/g, (_, text, href, bare) => `<a href="${(href ?? bare).replace(/\*/g, "%2A")}" target="_blank" rel="noopener">${text ?? bare.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}</a>`)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
  const box = el("div.prose");
  box.innerHTML = [lines ?? []].flat().join("\n").split(/\n\s*\n/).filter((p) => p.trim())
    .map((p) => (p.startsWith(">") ? `<blockquote>${inline(p.replace(/^>\s?/gm, ""))}</blockquote>` : `<p>${inline(p)}</p>`)).join("");
  return box;
}
