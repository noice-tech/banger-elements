# Banger Elements

Audio-reactive visualizers, shaders and effects for [Remotion](https://remotion.dev). From the makers of [banger.show](https://banger.show).

**[Browse and preview them at banger-elements.dev](https://banger-elements.dev)**

## Use

Click **Use** on any element page to use it in your Remotion video, or run:

```bash
# One element
npx remotion elements use https://banger-elements.dev/halo --composition MyComposition

# The whole collection, in Studio's Browse Elements panel
npx remotion elements add-library https://banger-elements.dev
```

Each element page lists its props, requirements and render flags. Coding agents can read [llms.txt](https://banger-elements.dev/llms.txt).

## Develop

You need Node.js 24.22.3 and Bun 1.3.8.

```bash
bun install
bun run dev    # site at localhost:3300, plus Remotion Studio
bun run check  # format, lint, types, tests
bun run smoke  # render each Studio fixture to out/
```

- `packages/elements` has the element source and the collection build.
- `apps/site` has the showcase site ([README](apps/site/README.md)).
- `apps/studio` has the compositions used for smoke tests and renders.

## License

[MIT](LICENSE) © 2026 Noice Tech
