# Styleomatic

Styleomatic is a web app where teens try out outfits on a drawn avatar. Pick
hair, clothes, shoes and accessories, mix them, and see how the look turns out.
It is made for ages 13 to 17, and it is in English and German.

| Make your avatar | Mix clothes | See the look |
| --- | --- | --- |
| <img src="docs/screenshots/avatar.png" width="230" alt="Choosing a body shape, skin tone and face"> | <img src="docs/screenshots/mix.png" width="230" alt="Changing the top of an outfit"> | <img src="docs/screenshots/look.png" width="230" alt="The finished outfit in a park"> |
| **Save and compare** | **Draw your own clothes** | **Create an account** |
| <img src="docs/screenshots/looks.png" width="230" alt="Saved looks, with buttons to open, rename, copy and delete them"> | <img src="docs/screenshots/draw.png" width="230" alt="Downloading a template and choosing a drawing"> | <img src="docs/screenshots/account.png" width="230" alt="Choosing a password, with a note that people under 16 need a parent's consent"> |

## What you can do

- **Make an avatar:** choose a body shape, a skin tone and a face.
- **Mix an outfit:** change each part yourself, or shuffle and keep the parts you like.
- **Save your looks** and compare two of them.
- **Draw your own clothes** on a template and wear them.
- **Use it like an app:** put it on your home screen. It also works without internet.
- **Keep your looks:** save them all in one zip file, or create an account to have them on all your devices.

## Your data

There are no ads and no tracking. Without an account, your looks and drawings stay
on your device.

If you create an account, the server also stores your email address, a scrambled
form of your password, your looks, drawings and avatar. If you are under 16, you
need a parent's consent. **Delete everything** in the settings also deletes the
account.

If you send feedback, your message becomes public on GitHub. Your name and email
address do not.

## For developers

### Test it on your computer

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.22 or
newer.

```sh
git clone https://github.com/ranjithvenkatesh/styleomatic.git
cd styleomatic
npm ci
npm run dev
```

Open <http://localhost:5173/styleomatic/>. The page updates when you change the
code. Accounts and feedback need a server, so they do not show up here.

Run the tests:

```sh
npm test                                  # quick tests
npx playwright install chromium webkit    # only the first time
npm run build
npm run test:e2e                          # tests in real browsers
```

[Change the app](docs/change-the-app.md) explains the code, and how to add clothes
or a language.

### Host it yourself with Docker

You need a Linux server with [Docker](https://docs.docker.com/engine/install/), a
domain, and a web server with HTTPS such as [Caddy](https://caddyserver.com).

**1. Get the files**

```sh
mkdir styleomatic && cd styleomatic
from=https://raw.githubusercontent.com/ranjithvenkatesh/styleomatic/main
curl -fo compose.yaml $from/compose.example.yaml
curl -fo .env $from/.env.example
```

`compose.yaml` tells Docker Compose what to run. You do not need to change it.

**2. Change the settings in `.env`**

| Setting | What it is |
| --- | --- |
| `VERSION` | The [release](https://github.com/ranjithvenkatesh/styleomatic/releases) to run, without the `v` |
| `PORT` | A free port on your server |
| `COMPOSE_PROFILES` | The extras to turn on: `accounts`, `feedback`, or `accounts,feedback`. Remove the `#` in front to use it. Without it you get the app alone |

**3. Set up email**

Skip this step if you turned on neither extra. Both send emails, so they need a
mailbox. Get the file for each extra you use:

```sh
curl -fo accounts.env $from/accounts.env.example
curl -fo feedback.env $from/feedback.env.example
chmod 600 .env *.env
```

Your email provider tells you the values for the mailbox. They go in both files:

| Setting | What it is |
| --- | --- |
| `SMTP_HOST` | The mail server, such as `smtp.example.com` |
| `SMTP_PORT` | `587` or `465`. The connection is always encrypted |
| `SMTP_USER` and `SMTP_PASSWORD` | The sign-in for the mailbox |
| `MAIL_FROM` | The sender people see, such as `Styleomatic <hello@example.com>` |

Each file also needs its own settings:

- **`accounts.env`:** set `PUBLIC_URL` to the full address of the app, such as
  `https://example.com/styleomatic/`. The links in the emails start with it.
- **`feedback.env`:** set `GITHUB_REPO` to the repository that gets the feedback.
  Set `GITHUB_TOKEN` to a [fine-grained token](https://github.com/settings/personal-access-tokens/new)
  for only that repository, with only the permission **Issues: Read and write**.

Never put these files on GitHub.

**4. Start it**

```sh
docker compose up -d
```

**5. Connect Caddy**

Add this to the block of your domain in the Caddyfile. Use the port from `.env`:

```caddyfile
example.com {
    redir /styleomatic /styleomatic/
    handle /styleomatic/* {
        reverse_proxy 127.0.0.1:8090
    }
}
```

Reload Caddy, for example with `sudo systemctl reload caddy`. It takes care of
HTTPS.

**6. Check it**

Open `https://example.com/styleomatic/`. If you turned on accounts, create one in
the settings. If no email arrives, run `docker compose logs accounts`.

Accounts hold personal data of young people, so back them up and keep them safe.
[Look after your server](docs/hosting.md) explains backups, updates and going back
to an older version.

## Licence

The code is under the [MIT licence](LICENSE). You may not reuse the drawings:
[all rights reserved](LICENSE-DRAWINGS.md).
