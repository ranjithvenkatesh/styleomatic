#!/bin/sh
# Start both images together and check that the app's server reaches the account service.
# It sends no email. The link from the email is written straight into the database.
# Usage: docker/smoke-test-accounts.sh APP_IMAGE ACCOUNTS_IMAGE
set -eu
network=styleomatic-smoke-$$
url=http://127.0.0.1:18082/styleomatic/account/
app='' accounts=''
secret=$(mktemp)
printf none | MAIL_KEY=smoke openssl enc -aes-256-cbc -pbkdf2 -a -pass env:MAIL_KEY -out "$secret"
chmod 644 "$secret"
trap 'rm -f "$secret"; docker stop $app $accounts >/dev/null; docker volume rm "$network" >/dev/null; docker network rm "$network" >/dev/null' EXIT

expect() { case "$2" in *"$3"*) echo "ok   $1" ;; *) echo "FAIL $1: got '$2', wanted '$3'"; exit 1 ;; esac; }
send() {
  method=$1 path=$2
  shift 2
  curl -s -i -X "$method" -H 'Content-Type: application/json' -H 'X-Forwarded-For: 192.0.2.7' "$@" "$url$path"
}
start() {
  accounts=$(docker run -d --rm --network "$network" --network-alias accounts --read-only --cap-drop ALL \
    --security-opt no-new-privileges:true --memory 384m -v "$network:/data" \
    -e PUBLIC_URL=https://example.com/styleomatic/ -e SMTP_HOST=smtp.invalid -e SMTP_USER=none -e MAIL_KEY=smoke -v "$secret:/run/mail-password.enc:ro" -e MAIL_FROM=none@example.com "$1")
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
expect "a missing password file is named" "$(docker run --rm -e MAIL_KEY=smoke "$2" 2>&1 || true)" mail-password.enc

start "$2"
expect "a failed email is not a success" "$(send POST email-link -d '{"email":"smoke@example.com"}')" ' 502'
expect "nothing without signing in" "$(send POST sync -d '{"since":0,"changes":[]}')" ' 401'

docker exec "$accounts" node -e "
  const { createHash } = require('node:crypto')
  const db = new (require('node:sqlite').DatabaseSync)('/data/accounts.db')
  const hash = (token) => createHash('sha256').update(token).digest('hex')
  db.prepare('INSERT OR REPLACE INTO links VALUES (?, ?, 0, ?)').run(hash('link'), 'smoke@example.com', Date.now() + 1e9)"
opened=$(send POST link/use -d '{"token":"link","password":"smoke test password"}')
expect "a link creates an account" "$opened" ' 201'
expect "the cookie is only for this app" "$opened" 'Path=/styleomatic/;'
signed_in=$(send POST session -d '{"email":"smoke@example.com","password":"smoke test password"}')
expect "the password signs in" "$signed_in" ' 201'
cookie="Cookie: $(echo "$signed_in" | grep -o 'styleomatic_account=[^;]*')"
id=$(echo "$signed_in" | grep -o '"id":"[^"]*"' | cut -d '"' -f 4)
nothing="{\"account\":\"$id\",\"since\":0,\"changes\":[]}"
change='{"kind":"avatar","id":"avatar","at":"2026-01-01T00:00:00Z","value":{"shape":"e","skin":"skin-2","face":"face-grin"}}'
saved=$(send POST sync -H "$cookie" -d "{\"account\":\"$id\",\"since\":0,\"changes\":[$change]}")
expect "changes are stored" "$saved" ' 200'

docker stop "$accounts" >/dev/null
start "$2"
expect "data survives a restart" "$(send POST sync -H "$cookie" -d "$nothing")" '"shape":"e"'
expect "the account can be deleted" "$(send DELETE '' -H "$cookie")" ' 200'
expect "and is gone" "$(send POST sync -H "$cookie" -d "$nothing")" ' 401'
for _ in $(seq 12); do last=$(send POST session -d '{"email":"smoke@example.com","password":"x"}'); done
expect "guessing passwords is stopped" "$last" ' 429'

if docker logs "$app" 2>&1 | grep -E 'smoke@|192\.0\.2\.7' || docker logs "$accounts" 2>&1 | grep -E 'smoke@|192\.0\.2\.7'; then
  echo "FAIL the log holds something about the person"
  exit 1
fi
echo "ok   logs hold nothing about the person"
