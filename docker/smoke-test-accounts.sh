#!/bin/sh
# Start both images together and check that the app's server reaches the account service.
# It sends no email. The test account is written straight into the database.
# Usage: docker/smoke-test-accounts.sh APP_IMAGE ACCOUNTS_IMAGE
set -eu
network=styleomatic-smoke-$$
url=http://127.0.0.1:18082/styleomatic/account/
app='' accounts=''
trap 'docker stop $app $accounts >/dev/null; docker volume rm "$network" >/dev/null; docker network rm "$network" >/dev/null' EXIT

expect() { case "$2" in *"$3"*) echo "ok   $1" ;; *) echo "FAIL $1: got '$2', wanted '$3'"; exit 1 ;; esac; }
send() {
  method=$1 path=$2
  shift 2
  curl -s -i -X "$method" -H 'Content-Type: application/json' -H 'X-Forwarded-For: 192.0.2.7' "$@" "$url$path"
}
start() {
  accounts=$(docker run -d --rm --network "$network" --network-alias accounts --read-only --cap-drop ALL \
    --security-opt no-new-privileges:true --memory 256m -v "$network:/data" \
    -e SMTP_HOST=smtp.invalid -e SMTP_USER=none -e SMTP_PASSWORD=none -e MAIL_FROM=none@example.com "$1")
  for _ in $(seq 40); do
    ready=$(curl -s "$url")
    case "$ready" in *ready*) break ;; esac
    sleep 1
  done
  expect "service is found once it runs" "$ready" '{"ready":true}'
}

docker network create "$network" >/dev/null
docker volume create "$network" >/dev/null
app=$(docker run -d --rm --network "$network" --read-only --tmpfs /tmp:uid=101,gid=101,mode=0700 \
  --cap-drop ALL --memory 128m -p 127.0.0.1:18082:8080 "$1")
sleep 2
expect "app runs without the service" "$(curl -s -o /dev/null -w '%{http_code}' "${url%account/}healthz")" 200
expect "no accounts without the service" "$(curl -s -o /dev/null -w '%{http_code}' "$url")" 502
expect "missing settings are named" "$(docker run --rm "$2" 2>&1 || true)" SMTP_HOST

start "$2"
expect "a failed email is not a success" "$(send POST code -d '{"email":"smoke@example.com","register":true}')" ' 502'
expect "nothing without signing in" "$(send POST sync -d '{"since":0,"changes":[]}')" ' 401'

docker exec "$accounts" node -e "
  const { createHash } = require('node:crypto')
  const db = new (require('node:sqlite').DatabaseSync)('/data/accounts.db')
  const hash = createHash('sha256').update('secret').digest('hex')
  db.exec(\"INSERT INTO accounts (id, email, created) VALUES ('1', 'smoke@example.com', 0)\")
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash, '1', Date.now() + 1e9)"
change='{"kind":"avatar","id":"avatar","at":"2026-01-01T00:00:00Z","value":{"shape":"e","skin":"skin-2","face":"face-grin"}}'
saved=$(send POST sync -H 'Cookie: styleomatic_account=secret' -d "{\"since\":0,\"changes\":[$change]}")
expect "changes are stored" "$saved" ' 200'
expect "the cookie is only for this app" "$saved" 'Path=/styleomatic/;'

docker stop "$accounts" >/dev/null
start "$2"
expect "data survives a restart" "$(send POST sync -H 'Cookie: styleomatic_account=secret' -d '{"since":0,"changes":[]}')" '"shape":"e"'
expect "the account can be deleted" "$(send DELETE '' -H 'Cookie: styleomatic_account=secret')" ' 200'
expect "and is gone" "$(send POST sync -H 'Cookie: styleomatic_account=secret' -d '{"since":0,"changes":[]}')" ' 401'
for _ in $(seq 20); do last=$(send POST session -d '{"request":"x","code":"1"}'); done
expect "guessing codes is stopped" "$last" ' 429'

if docker logs "$app" 2>&1 | grep -E 'smoke@|192\.0\.2\.7' || docker logs "$accounts" 2>&1 | grep -E 'smoke@|192\.0\.2\.7'; then
  echo "FAIL the log holds something about the person"
  exit 1
fi
echo "ok   logs hold nothing about the person"
