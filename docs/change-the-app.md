# Change the app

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

## Add a piece of clothing

You do not need to change the app's code.

1. Add 12 pictures to `catalogue/drawings/`, named `<id>_<shape>_<view>.svg`. The
   shapes are `a` to `f`, and the views are `front` and `back`. Each picture is
   400 × 860. Hair can also have a part behind the body, named
   `<id>-under_<shape>_front.svg`.
2. Write colours as variables with a default, such as `var(--main,#e8705a)`.
3. Add the item to `catalogue/catalogue.json`, with its name in German and English.
   If something is missing, the build tells you what.

You can also draw the item once in `illustrations/items.py` and run
`npm run drawings`. This makes the pictures for all six body shapes.

## Add a language

1. Add its code to `LANGUAGES` in `src/domain/types.ts`.
2. Copy `src/text/en.ts`, translate it, and add it to `src/text.ts`.
3. Add its button in `src/components/LanguageChoice.tsx`, and each name in
   `catalogue/catalogue.json`.
4. Add its emails in `feedback/mail.ts` and `accounts/mail.ts`, and accept its code
   in `feedback/check.ts` and `accounts/check.ts`.

`npm run build` tells you what is still missing.

## Make a release

Set the version in `package.json`, then publish a release on GitHub with a new tag
such as `v1.0.0`. GitHub runs all tests, checks the images for known security
problems, and updates all three packages. Each gets the tags `1.0.0` and `latest`:

- `ghcr.io/ranjithvenkatesh/styleomatic`
- `ghcr.io/ranjithvenkatesh/styleomatic-accounts`
- `ghcr.io/ranjithvenkatesh/styleomatic-feedback`

Never change or remove an old step in `UPGRADES` in `src/storage/db.ts`. People
would lose their saved outfits. The same goes for `UPGRADES` in
`accounts/store.ts`.
