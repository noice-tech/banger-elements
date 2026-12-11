# Banger Elements Site

React Router showcase for audio-reactive Remotion elements from [banger.show](https://banger.show).

## Development

From the repository root:

```bash
bun install
bun run dev
```

Open http://localhost:3300.

## Structure

- `src/routes.ts` and `src/routes/` — React Router routes: home, collections, `/elements/:slug`, plus the Markdown and `llms.txt` resource routes. `react-router.config.ts` prerenders all of them (`ssr: false`), and `scripts/build.ts` copies the static output to `dist/` with each Element's source (`/elements/<slug>.tsx`), payload (`/elements/<slug>.json`), `_redirects` from the old flat URLs and `sitemap.xml`.
- `src/root.tsx` — document shell, head tags and Studio mode
- `src/components/` — previews, controls, navigation, and Studio integration
- `src/components/scenes/` — the home page scenes: data the live player renders and prints as code. `scripts/scenes.mjs` refreshes their posters and waveforms. The first two scenes use [“Rocket” by Kevin MacLeod](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100568) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), credited in `static/audio/CREDITS.txt` and in the copied code
- `src/components/wrap/` — the "Wrap anything" demos: each effect over plain children, rendered stacked on the unwrapped children so the page can split them. `scripts/wrap.mjs` renders them to `static/wrap/`
- `static/` — branding, fonts and the demo audio, deployed with the site
- `media/` (gitignored) — rendered preview loops, posters, share images and the hero video. They are served from the `banger-elements-media` R2 bucket at `media.banger-elements.dev`, and `src/media.json` maps each file to its uploaded copy

`bun run --filter @banger-elements/site posters` converts the `bun run smoke` renders in `out/` into `media/posters/`, so run smoke first. Those fixtures use only the hosted demo audio and no artwork; never make these posters from local media. `previews`, `share-images` and `hero-word` also render into `media/`.

To publish renders, run `bun run --filter @banger-elements/site media` with Wrangler signed in to the account that owns banger-elements.dev, or with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` set for it. The bucket is `banger-elements-media`. It uploads each new or changed file under a content-hashed name with a one-year immutable cache and updates `src/media.json`; commit that file. Files you have not rendered keep their current entries.
