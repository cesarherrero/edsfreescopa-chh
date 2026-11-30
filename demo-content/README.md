# Demo content

Snapshot of the Fréscopa site in da.live (`jorgerzt/edsfrescopa`), exported with `npm run export:content`. Seed it into a new da.live site with `ORG=<org> SITE=<site> npm run seed:content`. See the main [README](../README.md#use-this-repo-as-a-template-code--demo-content).

This folder is excluded from the code bus (`.hlxignore`). Do not edit it by hand: edit in da.live and export again.

## Bankinter Luxembourg (`lu/`)

The 54 pages of bankinter.lu (`es`, `pt`, `en`) built with the blocks ported from `aem-cti-commons`,
generated from the live site with `node tools/web-to-da/import-lu.mjs` (needs `npm i --no-save playwright`
and Chrome): pages in `lu/<language>/` (the home is `lu/<language>/index.html`), images in `lu/imgs/`, PDFs
in `lu/docs/`, header and footer in `lu/<language>/{nav,footer}.html`. Page tree, slugs and metadata come
from `tools/web-to-da/lu-pages.json`; the live slugs are redirects in `redirects.json` and the inherited
metadata (`site-root`, `breadcrumbs`) is in `metadata.json`.

Install it in a da.live site whose code is this repository:

1. Query index of the site tree: `AEM_TOKEN=<token> node tools/search-config/apply-config.mjs <org> <site>`.
2. Content, preview included: `ORG=<org> SITE=<site> npm run seed:content -- --only=/lu,/metadata.json,/redirects.json`
   (only those paths are written; `metadata.json` and `redirects.json` replace the ones of the site).
3. Publish: `curl -X POST -H "Authorization: Bearer <token>" -H "Content-Type: application/json"
   -d '{"paths":["/lu/*","/metadata.json","/redirects.json"]}' https://admin.hlx.page/live/<org>/<site>/main/*`.
