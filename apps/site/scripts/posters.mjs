import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {compositions} from '../../studio/src/fixtures/compositions.ts';
const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await mkdir(path.join(workspace, 'media/posters'), {recursive: true});
for (const {slug, id: name} of compositions) {
	if (!slug || (process.argv[2] && process.argv[2] !== slug)) continue;
	await sharp(path.resolve(workspace, `../../out/${name}.png`))
		.resize({width: 900, withoutEnlargement: true})
		.webp({quality: 85})
		.toFile(path.join(workspace, `media/posters/${slug}.webp`));
}
console.log(
	'Updated posters from maintained generated-source smoke renders (1.6 seconds into the drop).',
);
