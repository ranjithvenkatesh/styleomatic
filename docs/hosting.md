# Look after your server

This is for people who already [host Styleomatic with Docker](../README.md#host-it-yourself-with-docker).
Run all commands in the folder with `compose.yaml`.

## Update

This gets the newest release, unless you set `VERSION` in `.env`:

```sh
docker compose pull && docker compose up -d
```

People keep the old version until they accept the update message in the app.

## Change the mail password or the GitHub token

Paste the helper from [Encrypt the passwords](../README.md#host-it-yourself-with-docker)
and run its `encrypt` command for that file again. Then run `docker compose restart`.

## Go back to an older version

Set `VERSION` in `.env` to the old version and run the same command. First check that `UPGRADES` in
`src/storage/db.ts` has the same number of steps in both versions. If the newer
version has more, do not go back: the old app cannot open the newer data.

## Keep it running well

- Let a monitoring service check the `healthz` address and the HTTPS certificate.
- Install a new version about once a month to get security updates.
- Keep a copy of the server folder somewhere else, but keep `.env` apart
  from the `.enc` files. Together they give away your passwords.

## Use another path

The app expects the path `/styleomatic/`. For another path, build your own image:

```sh
docker build --build-arg BASE_PATH=/style/ -t styleomatic .
```

## Back up the accounts

Accounts hold personal data of young people. Back them up every day, and keep the
copies as safe as the server:

```sh
docker compose exec accounts node -e "new (require('node:sqlite').DatabaseSync)('/data/accounts.db').exec(\"VACUUM INTO '/data/copy.db'\")"
docker compose cp accounts:/data/copy.db accounts-backup.db
docker compose exec accounts rm /data/copy.db
```

To put a copy back, run `docker compose stop accounts`, then:

```sh
docker compose run --rm --no-deps -v ./accounts-backup.db:/copy.db:ro accounts \
  sh -c 'rm -f /data/accounts.db*; cat /copy.db > /data/accounts.db'
docker compose up -d
```

## Limits

**Accounts**

- At most 300 emails are sent in a day, and 3 in an hour to one address.
- A link in an email works once, within 7 days.
- After 10 wrong passwords, a person has to wait 15 minutes.
- An account holds up to 100 MB.

**Feedback**

- Each visitor can send a few messages in a row, and then two a minute.
- All visitors together can send 50 messages a day.
- Messages with an email address or a phone number in them are refused.
- Nobody checks a message before it is public, so look at new issues regularly.
- When the GitHub token runs out, the form stops working until you put in a new one.
- GitHub shows the token's owner as the author of each issue, and does not notify
  them about it. To get notified, use a token from a second account that has access
  to the repository.
