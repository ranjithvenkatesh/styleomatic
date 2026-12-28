#!/bin/sh
# Start an image the way the server does and check what it serves.
# Usage: docker/smoke-test.sh IMAGE [BASE_PATH]
set -eu
image=$1
base=${2:-/styleomatic/}
url=http://127.0.0.1:18080

id=$(docker run -d --rm --read-only --tmpfs /tmp:uid=101,gid=101,mode=0700 --cap-drop ALL \
  --security-opt no-new-privileges:true --memory 128m -p 127.0.0.1:18080:8080 "$image")
trap 'docker stop "$id" >/dev/null' EXIT

for _ in 1 2 3 4 5 6 7 8 9 10; do
  curl -fs "$url${base}healthz" >/dev/null && break
  sleep 1
done

status() { curl -s -o /dev/null -w '%{http_code}' "$url$1"; }
header() { curl -sI --compressed "$url$1" | tr -d '\r' | grep -i "^$2:" || true; }
expect() { case "$2" in *"$3"*) echo "ok   $1" ;; *) echo "FAIL $1: got '$2', wanted '$3'"; exit 1 ;; esac; }

script=$(curl -fs "$url$base" | grep -o "${base}assets/[^\"]*\.js" | head -1)
expect "health check" "$(curl -fs "$url${base}healthz")" ok
expect "app page" "$(status "$base")" 200
expect "script" "$(status "$script")" 200
expect "script is cached" "$(header "$script" cache-control)" immutable
expect "page is checked on each visit" "$(header "$base" cache-control)" no-cache
expect "security policy" "$(header "$base" content-security-policy)" "default-src 'none'"
expect "service worker" "$(status "${base}sw.js")" 200
expect "service worker is checked on each visit" "$(header "${base}sw.js" cache-control)" no-cache
expect "manifest" "$(header "${base}manifest.webmanifest" content-type)" application/manifest+json
expect "catalogue" "$(status "${base}catalogue/catalogue.json")" 200
expect "missing item" "$(status "${base}catalogue/items/none.json")" 404
expect "missing legal page" "$(status "${base}legal/impressum")" 404
[ "$base" = / ] || expect "outside the app" "$(status /)" 40

# The log must not say who visited.
log=$(docker logs "$id" 2>/dev/null)
expect "log is written" "$log" "GET ${base}index.html 200"
if echo "$log" | grep -Eq '([0-9]{1,3}\.){3}[0-9]{1,3}|curl'; then
  echo "FAIL the log holds an address or browser details"
  exit 1
fi
echo "ok   log holds no address or browser details"
