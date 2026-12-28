# Styleomatic

A web app for mixing and matching outfits on an illustrated avatar. Change
hair, shawl, accessories, top, bottoms, socks and shoes, then look at the whole
outfit. The interface is in German.

Teens can add their own drawings, which only they can see. The app can be
installed on a phone and works offline after one visit.

There are no accounts and no server-side data. Looks and drawings stay in the
browser, and the server only hands out files. A zip file in the settings moves
everything to another phone.

## Develop

Needs Node 26 (22.22 or later also works).

```sh
npm ci
npm run dev        # http://localhost:5173/styleomatic/
npm test           # unit tests
npm run build
npx playwright install chromium webkit
npm run test:e2e   # browser tests, run against the build
```

The app lives under `/styleomatic/`. To build it for another path, set
`BASE_PATH`, for example `BASE_PATH=/ npm run build`.

## Where things are

| Path | Contents |
| --- | --- |
| `catalogue/catalogue.json` | Items, colours, stacking order, skin tones, faces, ready-made looks |
| `catalogue/drawings/` | One SVG per item, body shape and view |
| `illustrations/` | Python code that makes the drawings |
| `src/domain/` | The rules: outfits, shuffle, undo, filters, style notes |
| `src/own/` | Own drawings: cleaning, trimming and fitting to every body shape |
| `src/backup/` | The zip file: writing it, and checking it before anything changes |
| `src/storage/` | Saved looks, drawings and settings in IndexedDB |
| `src/text.ts` | All interface text |
| `build/pack-catalogue.ts` | Checks the catalogue and packs each item into one file |

## Add an item

No code change is needed.

1. Add twelve drawings to `catalogue/drawings/`, named `<id>_<shape>_<view>.svg`.
   Shapes are `a` to `f`, views are `front` and `back`, and the canvas is
   400 × 860. Hair can also have parts behind the body, named
   `<id>-under_<shape>_front.svg`.
2. Write colours as variables with a default, such as `var(--main,#e8705a)`.
   Shades can use `color-mix`.
3. Add an entry to `catalogue/catalogue.json`. The build names any field or
   drawing that is missing.

To have the drawings fitted to all six body shapes for you, draw the item once in
`illustrations/items.py` and run `npm run drawings`.

## Run with Docker

```sh
docker build -t styleomatic .
docker run --rm -p 8080:8080 styleomatic   # http://localhost:8080/styleomatic/
```

## Put it on a server

The setup expects a web server that already handles HTTPS, such as Caddy.

1. Make a folder on the server. Copy `compose.example.yaml` to it as
   `compose.yaml`, and `.env.example` as `.env`. Set the version and a free port.
2. Add a `legal/` folder with `impressum.html`, `datenschutz.html` and any files
   they need. They hold contact details, so they are not in this repository. The
   security policy allows style sheets in files only, not inside the page.
3. Run `docker compose up -d`.
4. Let the web server pass on the full path, including `/styleomatic`. For Caddy,
   inside the block of the domain and before any general rule:

   ```caddyfile
   redir /styleomatic /styleomatic/
   handle /styleomatic/* {
       reverse_proxy 127.0.0.1:8090
   }
   ```

   Run `caddy validate` before reloading.
5. Open `/styleomatic/healthz`. It answers `ok`.

### Update and roll back

```sh
# Set the new VERSION in .env, then:
docker compose pull && docker compose up -d
```

To roll back, set the old version and run the same command. This is safe only if
the number of steps in `UPGRADES` in `src/storage/db.ts` did not change between
the two versions: an older app cannot open a newer database.

Visitors keep the version they have until they accept the update message.

### Keep it healthy

- Let an outside service check `/styleomatic/healthz` and the certificate's expiry date.
- Release again about once a month, so the image gets security updates.
- Keep a private copy of the folder on the server and of the web server's settings.

## Release

Push a tag such as `v1.0.0`. GitHub Actions runs all tests, scans the image and
publishes it for Intel and ARM as `ghcr.io/ranjithvenkatesh/styleomatic:1.0.0`.

Saved data must survive updates: `src/storage/db.ts` explains the rule.

## Licence

The code is under the [MIT licence](LICENSE). The drawings are
[all rights reserved](LICENSE-DRAWINGS.md).
