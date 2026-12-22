# Loonatic Productions

The site at www.loonaticproductions.com. HTML, CSS and JavaScript on GitHub Pages, with no build step: edit a file and push.

- `data/`: artists, music, videos and the home page. **Most edits happen here**: see [data/README.md](data/README.md).
- `index.html`, `artist.html`, `release.html`, `loonatic-tunes.html`: the pages, filled in by `js/`. Going from one to another only swaps the middle, so music keeps playing.
- Other `.html` files send old addresses to the new pages.
- Songs are on Frodo, at music.loonaticproductions.com. `scripts/music.py` adds more; `scripts/frodo-music-setup.sh` set it up.
- `img/`: keep existing file names. rmaitra.github.io/loonatic-tunes.html uses some of them.

Check your edits: `python3 scripts/check.py`

Preview: `python3 -m http.server 8000`, then open http://localhost:8000
