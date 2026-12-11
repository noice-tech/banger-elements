import manifest from '../media.json';

const MEDIA_ORIGIN = 'https://media.banger-elements.dev';

/** The R2 URL of a render, by its path in apps/site/media; `bun run media` uploads new ones. */
export const media = (file: string) => {
	const key = (manifest as Record<string, string>)[file];
	if (!key) throw new Error(`${file} is not uploaded. Render it, then run bun run media.`);
	return `${MEDIA_ORIGIN}/${key}`;
};
