# Styleomatic

Styleomatic is a web app for trying out outfits on a drawn avatar. It is made
for teens from 13 to 17. The app is in German and English.

| Make your avatar | Mix clothes | Look at the result | Draw your own |
| --- | --- | --- | --- |
| <img src="docs/screenshots/avatar.png" width="200" alt="Choosing a body shape, skin tone and face"> | <img src="docs/screenshots/mix.png" width="200" alt="Changing the top of an outfit"> | <img src="docs/screenshots/look.png" width="200" alt="The finished outfit in a park"> | <img src="docs/screenshots/draw.png" width="200" alt="Getting a template and adding a drawing"> |

## What you can do

- Choose a body shape, a skin tone and a face.
- Change hair, scarf, accessories, top, trousers or skirt, socks and shoes.
- Shuffle an outfit, and lock the parts you want to keep.
- Save outfits and compare two of them.
- Draw your own clothes on a template and wear them.
- Install the app on a phone and use it without internet.
- Save everything in one zip file and open it on a new phone.
- Use the app in German or English. It starts in the language of the phone, and
  you can change it.
- Create an account to have everything on several devices, if the server has that
  turned on.
- Send feedback, if the server has that turned on.

## Privacy

There are no ads and no tracking. Without an account, outfits and drawings stay on
the person's own device, and the server only sends the app's files.

Accounts are optional, for the server and for each person. With one, the server
stores the email address, a hash of the password, outfits, drawings and avatar. People under 16 are told
that they need a parent's consent. The app does not check this. Deleting
everything in the settings also deletes the account.

If the feedback form is on, the message becomes a public GitHub
issue. The name and the email address are used only for one email with the link
to that issue. They are not published, stored or logged by the app.

## Test it on your computer

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 26.
Version 22.22 or later also works.

1. Get the code and install what it needs:

   ```sh
   git clone https://github.com/ranjithvenkatesh/styleomatic.git
   cd styleomatic
   npm ci
   ```

2. Start the app:

   ```sh
   npm run dev
   ```

3. Open <http://localhost:5173/styleomatic/>. The page updates when you change
   the code.

Offline use and installing do not work in this mode. To try them, run
`npm run build` and `npm run preview`, then open
<http://localhost:4173/styleomatic/>.

### Run the tests

```sh
npm test                                     # quick tests of the rules
npx playwright install chromium webkit       # only once
npm run build
npm run test:e2e                             # tests in real browsers
```

The browser tests use the last build, so build again after a change.

## Host it yourself with Docker

You need [Docker](https://docs.docker.com/get-docker/) with Docker Compose.

### Try it first

This builds the app and starts it on your computer:

```sh
docker build -t styleomatic .
docker run --rm -p 8080:8080 styleomatic
```

Open <http://localhost:8080/styleomatic/>. Press Ctrl+C to stop.

### Put it on a server

You need a web server that handles HTTPS, such as Caddy. Without HTTPS, phones
cannot install the app or use it offline.

1. Make a folder on the server, for example `/opt/styleomatic`. Copy
   `compose.example.yaml` into it as `compose.yaml`, and `.env.example` as `.env`.
2. Open `.env`. Set `VERSION` to a version from the
   [releases](https://github.com/ranjithvenkatesh/styleomatic/tags), without the
   `v`. Set `PORT` to a free port.

   Is there no release yet, or did you change the code? Then build the image on
   the server with
   `docker build -t ghcr.io/ranjithvenkatesh/styleomatic:0.1.1 .` and set
   `VERSION=0.1.1`.
3. Start the app:

   ```sh
   docker compose up -d
   ```

4. Send the path `/styleomatic/` from your web server to the app. In Caddy, add
   these lines inside the block of your domain:

   ```caddyfile
   redir /styleomatic /styleomatic/
   handle /styleomatic/* {
       reverse_proxy 127.0.0.1:8090
   }
   ```

   Use the port from `.env`. Run `caddy validate`, then reload Caddy.
5. Open `https://your-domain/styleomatic/healthz`. It should say `ok`.

### Turn on the feedback form

Without this step the app works as before and does not show the form. With it,
the settings get a form that creates a GitHub issue and emails its link to the
person who wrote it.

1. On GitHub, [create a fine-grained token](https://github.com/settings/personal-access-tokens/new).
   Give it access to only this repository, and only the permission **Issues: Read
   and write**. GitHub shows the token's owner as the author of each issue, and
   does not notify people about their own issues. To get notified, use a token
   from a second account that has access to the repository.
2. Copy `feedback.env.example` to the server as `feedback.env`. Fill in the token
   and the mailbox that sends the emails, then run `chmod 600 feedback.env`.
3. In `.env`, remove the `#` before `COMPOSE_PROFILES=feedback`.
4. Run `docker compose up -d`, then send yourself some feedback from the app.
   If something goes wrong, look at `docker compose logs feedback`.

Each visitor can send a few messages in a row and then two a minute. All visitors
together can send 50 a day. Messages with an email address or a phone number in
them are refused. Nobody checks a message before it is public, so look at new
issues regularly. When the token runs out, the form stops working until you put
in a new one.

### Turn on accounts

Without this step the app works as before and does not offer accounts. With it,
people can sign up with their email address. They get a link by email to choose a
password, and another one if they forget it.

1. Copy `accounts.env.example` to the server as `accounts.env`. Fill in the
   address of the app and the mailbox that sends the links, then run `chmod 600 accounts.env`.
2. In `.env`, set `COMPOSE_PROFILES=accounts`, or
   `COMPOSE_PROFILES=feedback,accounts` for both.
3. Run `docker compose up -d`, then create an account in the app. If something
   goes wrong, look at `docker compose logs accounts`.

You now store personal data of young people. Back it up every day, and keep the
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

At most 300 emails are sent in a day, and 3 in an hour to one address. A link
works once, within 7 days. After 10 wrong passwords, a person has to wait 15
minutes. An account
holds up to 100 MB.

### Update

Set the new `VERSION` in `.env`, then run:

```sh
docker compose pull && docker compose up -d
```

People keep the old version until they accept the update message in the app.

### Go back to an older version

Set the old `VERSION` and run the same command. First check that `UPGRADES` in
`src/storage/db.ts` has the same number of steps in both versions. If the newer
version has more, do not go back: the old app cannot open the newer data.

### Keep it running well

- Let a monitoring service check the `healthz` address and the HTTPS certificate.
- Install a new version about once a month to get security updates.
- Keep a copy of the server folder somewhere else.

### Use another path

The app expects the path `/styleomatic/`. For another path, build your own image:

```sh
docker build --build-arg BASE_PATH=/style/ -t styleomatic .
```

## Change the app

| Path | What is in it |
| --- | --- |
| `catalogue/catalogue.json` | Clothes, colours, skin tones, faces and ready-made outfits |
| `catalogue/drawings/` | One picture for each item, body shape and view |
| `illustrations/` | Python code that makes the pictures |
| `src/domain/` | The rules: outfits, shuffle, undo, filters and style notes |
| `src/own/` | Own drawings: cleaning them and fitting them to each body shape |
| `src/backup/` | The zip file |
| `src/storage/` | Saving on the device |
| `feedback/` | The small service that turns feedback into GitHub issues |
| `accounts/` | The small service that stores accounts and what is in them |
| `src/sync.ts` | Keeping the device and the account the same |
| `src/text/` | All text in the app, one file for each language |

### Add a piece of clothing

You do not need to change the app's code.

1. Add 12 pictures to `catalogue/drawings/`, named `<id>_<shape>_<view>.svg`. The
   shapes are `a` to `f`, and the views are `front` and `back`. Each picture is
   400 × 860. Hair can also have a part behind the body, named
   `<id>-under_<shape>_front.svg`.
2. Write colours as variables with a default, such as `var(--main,#e8705a)`.
3. Add the item to `catalogue/catalogue.json`, with its name in German and English. If something is missing, the build
   tells you what.

You can also draw the item once in `illustrations/items.py` and run
`npm run drawings`. This makes the pictures for all six body shapes.

### Add a language

1. Add its code to `LANGUAGES` in `src/domain/types.ts`.
2. Copy `src/text/en.ts`, translate it, and add it to `src/text.ts`.
3. Add its button in `src/components/LanguageChoice.tsx`, and each name in
   `catalogue/catalogue.json`.
4. Add its emails in `feedback/mail.ts` and `accounts/mail.ts`, and accept its code
   in `feedback/check.ts` and `accounts/check.ts`.

`npm run build` tells you what is still missing.

### Make a release

Push a tag such as `v1.0.0`. GitHub runs all tests, checks the image for known
security problems, and publishes it as
`ghcr.io/ranjithvenkatesh/styleomatic:1.0.0`, and the two services as
`ghcr.io/ranjithvenkatesh/styleomatic-feedback:1.0.0` and
`ghcr.io/ranjithvenkatesh/styleomatic-accounts:1.0.0`.

Never change or remove an old step in `UPGRADES` in `src/storage/db.ts`. People
would lose their saved outfits. The same goes for `UPGRADES` in
`accounts/store.ts`.

## Licence

The code is under the [MIT licence](LICENSE). You may not reuse the drawings:
[all rights reserved](LICENSE-DRAWINGS.md).
