# Styleomatic

A web app for mixing and matching outfits on an illustrated avatar. Change
hair, shawl, accessories, top, bottoms, socks and shoes, then look at the whole
outfit. The interface is in German.

There are no accounts and no server-side data. Looks stay in the browser, and
the server only hands out files.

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
| `src/storage/` | Saved looks and settings in IndexedDB |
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

`compose.example.yaml` and `.env.example` show a locked-down setup for a server
behind an existing web server. That web server must pass on the full path,
including `/styleomatic`. Pages in `legal/` are mounted on the server and are
not part of this repository.

## Release

Push a tag such as `v1.0.0`. GitHub Actions runs all tests, scans the image and
publishes it for Intel and ARM as `ghcr.io/ranjithvenkatesh/styleomatic:1.0.0`.

Saved data must survive updates: `src/storage/db.ts` explains the rule.

## Licence

The code is under the [MIT licence](LICENSE). The drawings are
[all rights reserved](LICENSE-DRAWINGS.md).
