import manifest from '../media.json';

const MEDIA_ORIGIN = 'https://media.banger-elements.dev';

export const media = (file: string) => {
	const key = (manifest as Record<string, string>)[file];
	if (!key) throw new Error(`${file} is not uploaded. Render it, then run bun run media.`);
	return `${MEDIA_ORIGIN}/${key}`;
};
