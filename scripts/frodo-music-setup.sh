#!/usr/bin/env bash
# Serve Loonatic's music from this machine at https://music.loonaticproductions.com:
#   sudo ./frodo-music-setup.sh
# Files go in /srv/loonatic-music (user frodo can write there). Safe to run again.
set -euo pipefail
NAME=music.loonaticproductions.com
DIR=/srv/loonatic-music
SITE=/etc/caddy/sites/loonatic-music.caddy
[ "$(id -u)" = 0 ] || { echo "run it with sudo"; exit 1; }
# asking for a certificate before the name exists gets us locked out for an hour
[ "$(getent ahostsv4 $NAME | awk 'NR==1{print $1}')" ] || { echo "$NAME isn't in DNS yet. Try again in a few minutes."; exit 1; }
grep -q '^import sites/\*.caddy' /etc/caddy/Caddyfile || { echo "Caddy doesn't read /etc/caddy/sites"; exit 1; }
install -d -m 755 -o frodo -g frodo "$DIR"
[ -f "$SITE" ] && cp "$SITE" /root/loonatic-music.caddy.before
cat > "$SITE" <<CADDY
# Loonatic Productions' songs: only audio files, no listing
$NAME {
	# HTTP/1.1 only: over HTTP/2, skipping a few songs could leave the next one waiting
	# for seconds behind the skipped ones, which share its connection
	tls {
		alpn http/1.1
	}
	header {
		-Alt-Svc
		defer
	}
	root * $DIR
	@other not path *.mp3 *.wav
	respond @other 404
	@master path *.wav
	header @master Content-Disposition attachment
	header Cache-Control "public, max-age=604800"
	header X-Content-Type-Options nosniff
	file_server
}
CADDY
if ! caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true
  if [ -f /root/loonatic-music.caddy.before ]; then cp /root/loonatic-music.caddy.before "$SITE"; else rm "$SITE"; fi
  echo "Caddy rejected it. Nothing changed."; exit 1
fi
systemctl reload caddy
echo "ready: https://$NAME serves $DIR"
