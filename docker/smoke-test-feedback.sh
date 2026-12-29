#!/bin/sh
# Start both images together and check that the app's server reaches the feedback service.
# It sends nothing to GitHub: the only message is one the service refuses.
# Usage: docker/smoke-test-feedback.sh APP_IMAGE FEEDBACK_IMAGE
set -eu
network=styleomatic-smoke-$$
url=http://127.0.0.1:18081/styleomatic/feedback
app='' feedback=''
secret=$(mktemp)
printf none | MAIL_KEY=smoke openssl enc -aes-256-cbc -pbkdf2 -a -pass env:MAIL_KEY -out "$secret"
chmod 644 "$secret"
trap 'rm -f "$secret"; docker stop $app $feedback >/dev/null; docker network rm "$network" >/dev/null' EXIT

expect() { case "$2" in *"$3"*) echo "ok   $1" ;; *) echo "FAIL $1: got '$2', wanted '$3'"; exit 1 ;; esac; }
send() {
  curl -s -w ' %{http_code}' -H 'Content-Type: application/json' -H 'X-Forwarded-For: 192.0.2.7' \
    -d '{"name":"Smoke","email":"smoke@example.com","message":"Call 0170 1234567"}' "$url"
}

docker network create "$network" >/dev/null
app=$(docker run -d --rm --network "$network" --read-only --tmpfs /tmp:uid=101,gid=101,mode=0700 \
  --cap-drop ALL -p 127.0.0.1:18081:8080 "$1")
sleep 2
expect "app runs without the service" "$(curl -s -o /dev/null -w '%{http_code}' "${url%feedback}healthz")" 200
expect "no form without the service" "$(curl -s -o /dev/null -w '%{http_code}' "$url")" 502

expect "missing settings are named" "$(docker run --rm "$2" 2>&1 || true)" MAIL_KEY
expect "a missing token file is named" "$(docker run --rm -e MAIL_KEY=smoke "$2" 2>&1 || true)" github-token.enc
feedback=$(docker run -d --rm --network "$network" --network-alias feedback --read-only --cap-drop ALL \
  --security-opt no-new-privileges:true --memory 128m -e GITHUB_REPO=example/none -v "$secret:/run/github-token.enc:ro" \
  -e SMTP_HOST=smtp.invalid -e SMTP_USER=none -e MAIL_KEY=smoke -v "$secret:/run/mail-password.enc:ro" -e MAIL_FROM=none@example.com "$2")
ready=''
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40; do
  ready=$(curl -s "$url")
  case "$ready" in *ready*) break ;; esac
  sleep 1
done
expect "service is found once it runs" "$ready" '{"ready":true}'
expect "phone number is refused" "$(send)" '{"problem":"contact"} 422'
for _ in 1 2 3 4 5 6; do last=$(send); done
expect "too many tries are stopped" "$last" ' 429'

if docker logs "$app" 2>&1 | grep -E 'smoke@|0170|192\.0\.2\.7' || docker logs "$feedback" 2>&1 | grep -E 'smoke@|0170|192\.0\.2\.7'; then
  echo "FAIL the log holds something about the sender"
  exit 1
fi
echo "ok   logs hold nothing about the sender"
