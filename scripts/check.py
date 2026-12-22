#!/usr/bin/env python3
"""Checks the files in data/ before you push: python3 scripts/check.py"""
import json, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
problems = []
data = {}
for name in ("artists", "releases", "videos", "home"):
    text = (ROOT / f"data/{name}.json").read_text(encoding="utf-8")
    try:
        data[name] = json.loads(text)
    except json.JSONDecodeError as e:
        lines = text.splitlines()
        near = "\n".join(f"    {n + 1}: {lines[n]}" for n in range(max(0, e.lineno - 2), min(len(lines), e.lineno)))
        print(f"data/{name}.json, line {e.lineno}: {e.msg}. Often a missing or extra comma just before this:\n{near}")
        sys.exit(1)

def bad(where, what):
    problems.append(f"{where}: {what}")

def need(where, item, *keys):
    for k in keys:
        if not item.get(k):
            bad(where, f'needs "{k}"')

def image(where, path):
    if path and not path.startswith("https://") and not (ROOT / path).is_file():
        bad(where, f'no picture at "{path}"')

def links(where, item):
    for k, u in (item.get("links") or {}).items():
        if not str(u).startswith("https://"):
            bad(where, f'link "{k}" should start with https://')

artists = {a.get("id") for a in data["artists"]}
releases = {r.get("id"): r for r in data["releases"]}
videos = {v.get("youtube") for v in data["videos"]}
for name, key in (("artists", "id"), ("releases", "id"), ("videos", "youtube")):
    for value, n in Counter(x.get(key) for x in data[name]).items():
        if n > 1:
            bad(f"data/{name}.json", f'"{value}" is there {n} times')

for value, n in Counter(r["oldTunesNumber"] for r in data["releases"] if "oldTunesNumber" in r).items():
    if n > 1:
        bad("data/releases.json", f'oldTunesNumber {value} is there {n} times. A new release doesn\'t need one: take it out')

def known(where, ids):
    for i in ids or []:
        if i not in artists:
            bad(where, f'no artist "{i}" in artists.json')

for a in data["artists"]:
    w = f'artist "{a.get("id") or a.get("name")}"'
    need(w, a, "id", "name"); image(w, a.get("image")); links(w, a)
for r in data["releases"]:
    w = f'release "{r.get("id") or r.get("title")}"'
    need(w, r, "id", "title", "type", "artists"); known(w, r.get("artists")); image(w, r.get("image")); links(w, r)
    if not re.fullmatch(r"[a-z0-9-]+", r.get("id") or ""):
        bad(w, "the id should be lowercase letters, numbers and dashes")
    for p in [*r.get("art", []), {"image": r.get("artBackground"), "text": "-"}]:
        image(w, p.get("image")); need(f"{w}, art", p, "text")
    for s in r.get("songs", []):
        if "from" in s:
            if not any(o.get("title") == s.get("song") for o in releases.get(s["from"], {}).get("songs", [])):
                bad(w, f'no song "{s.get("song")}" on "{s["from"]}"')
            continue
        ws = f'{w}, song "{s.get("title")}"'
        need(ws, s, "title", "audio"); image(ws, s.get("image"))
        for k in ("audio", "download"):
            if s.get(k) and not s[k].startswith("https://"): bad(ws, f'"{k}" should start with https://')
        known(ws, [c["artist"] for c in s.get("credits", []) if "artist" in c])
for v in data["videos"]:
    w = f'video "{v.get("title")}"'
    need(w, v, "youtube", "title", "artists"); known(w, v.get("artists"))
    if v.get("release") and v["release"] not in releases:
        bad(w, f'no release "{v["release"]}"')
h = data["home"]
known("home.json artists", h["artists"])
for i in h["music"] + [x for b in h["banner"] for x in [b.get("release"), *b.get("fan", [])] if x]:
    if i not in releases: bad("home.json", f'no release "{i}"')
for i in h["videos"] + [b["video"] for b in h["banner"] if "video" in b]:
    if i not in videos: bad("home.json", f'no video "{i}" in videos.json')

if problems:
    print("\n".join(problems)); sys.exit(1)
songs = sum("audio" in s for r in data["releases"] for s in r.get("songs", []))
print(f"All good: {len(artists)} artists, {len(releases)} releases, {songs} songs, {len(videos)} videos.")
