# Editing the site

Everything on the site comes from four files. After an edit, run `python3 scripts/check.py`: it finds missing commas, misspelled ids and missing pictures.

| File | What's in it |
|---|---|
| `artists.json` | Each artist once: name, picture, bio, links |
| `releases.json` | Albums, singles and sessions, with their songs |
| `videos.json` | YouTube videos |
| `home.json` | What the home page shows, and in what order |

Artists and releases have an `id`. Other files use it to point at them. Don't change an id later: it's in the page's address.

## Add an artist

```json
{
  "id": "new-artist",
  "name": "New Artist",
  "fullName": "Optional Full Name",
  "image": "img/artists/new-artist.jpg",
  "bio": "Optional.",
  "links": { "spotify": "https://…", "instagram": "https://…" }
}
```

Only `id` and `name` are needed. Without a picture, the artist gets one of their covers, or their initials.

## Add an album or single

```json
{
  "id": "new-album",
  "title": "New Album",
  "type": "album",
  "artists": ["the-raj", "jesse"],
  "image": "img/new-album.jpg",
  "links": { "spotify": "https://…" },
  "description": ["First paragraph with **bold** and a [link](https://…).", "", "Second paragraph."],
  "songs": [
    { "title": "Song One", "audio": "https://music.loonaticproductions.com/new-album/01-song-one.mp3",
      "download": "https://music.loonaticproductions.com/new-album/01-song-one.wav" },
    { "title": "Song Two", "audio": "https://music.loonaticproductions.com/new-album/02-song-two.mp3",
      "credits": [{ "artist": "joe-moran", "role": "Guitar" }, { "name": "Someone Else", "role": "Drums" }] }
  ]
}
```

- `type`: `album`, `single`, `sessions`, `podcast` or `score`.
- `image`, `links`, `description` and `songs` are optional. Without a cover, one is drawn from the title.
- A single that's also on an album points at the album's song: `"songs": [{ "from": "new-album", "song": "Song One" }]`.
- `"downloads": false` takes the download buttons off a release. Leave out its `download` links too.
- `art` shows more pictures on the release's page: `"art": [{ "image": "img/new-album/back.webp", "text": "Back cover" }]`. `artBackground` is an optional picture behind them.
- `audio` is what plays and `download` (optional) is what the download button saves. A Dropbox share link works in both, but Dropbox blocks links that get a lot of plays.

To put songs on the music server, save the WAVs as `~/Music/loonatic-masters/new-album/01-song-one.wav` and so on, then run `python3 scripts/music.py new-album`. It makes the MP3s, uploads everything and prints the `songs` to paste.

A few more notes:

- `oldTunesNumber` keeps old Tunes links working. New releases don't need it.

It shows up on the artist's page and in Tunes by itself. To put it on the home page, add its id to `music` in `home.json`.

## Add a video

```json
{ "youtube": "Sy7VqNvyaII", "title": "Cream Puffs", "artists": ["jono", "the-raj"], "release": "love-with-your-phone" }
```

`youtube` is the part after `watch?v=`. `release` is optional and shows the video on that release's page. For the home page, add the YouTube id to `videos` in `home.json`.

## The banner

`banner` in `home.json` is a list of slides:

- `{ "release": "new-album" }`
- `{ "video": "Sy7VqNvyaII" }`
- `{ "title": "Big words", "text": "Smaller words", "button": "Listen", "link": "#music", "fan": ["era-of-women", "purple-tears"] }`, where `fan` is the covers to spread out, or use `"image": "img/…"`.

A release or video slide can also have its own `title`, `text` and `label`.
