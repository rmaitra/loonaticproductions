#!/usr/bin/env python3
"""Put a release's songs on the music server (Frodo):

    python3 scripts/music.py new-album

Reads the WAVs in ~/Music/loonatic-masters/new-album/ (01-first-song.wav, …), makes
an MP3 of each for playing, uploads both, and prints the lines for releases.json.
Files already there are skipped. Listeners' browsers keep a song for a week, so give
a new mix a new file name.

Needs ffmpeg and rsync, and once: git config loonatic.musicHost user@address
"""
import json, re, subprocess, sys
from pathlib import Path

URL = "https://music.loonaticproductions.com"
ROOT = Path(__file__).resolve().parent.parent
if len(sys.argv) != 2 or not re.fullmatch(r"[a-z0-9-]+", sys.argv[1]):
    sys.exit(__doc__)
release = sys.argv[1]
folder = Path.home() / "Music/loonatic-masters" / release
host = subprocess.run(["git", "-C", ROOT, "config", "loonatic.musicHost"], capture_output=True, text=True).stdout.strip()
if not host:
    sys.exit("First: git config loonatic.musicHost user@address")
wavs = sorted(folder.glob("*.wav"))
if not wavs:
    sys.exit(f"No .wav files in {folder}")
odd = [w.name for w in wavs if not re.fullmatch(r"[a-z0-9-]+\.wav", w.name)]
if odd:
    sys.exit("Use only lowercase letters, numbers and dashes in file names: " + ", ".join(odd))
for wav in wavs:
    mp3 = wav.with_suffix(".mp3")
    if not mp3.exists() or mp3.stat().st_mtime < wav.stat().st_mtime:
        print("making", mp3.name)
        part = wav.with_suffix(".part.mp3")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-map", "0:a:0", "-c:a", "libmp3lame", "-b:a", "256k", part], check=True)
        part.rename(mp3)
subprocess.run(["rsync", "-t", "-r", "--partial", "--info=progress2", "--exclude=*.part*", "--exclude=*.tmp*",
                "--chmod=D755,F644", f"{folder}/", f"{host}:/srv/loonatic-music/{release}/"], check=True)
print("\nFor data/releases.json:\n")
songs = [{"title": re.sub(r"^\d+-", "", w.stem).replace("-", " ").title(), "audio": f"{URL}/{release}/{w.stem}.mp3", "download": f"{URL}/{release}/{w.name}"} for w in wavs]
print(json.dumps(songs, indent=2))
