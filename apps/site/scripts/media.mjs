import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile, readdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const media = path.join(workspace, 'media');
const manifestFile = path.join(workspace, 'src/media.json');
const BUCKET = 'banger-elements-media';
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONTENT_TYPES = {
	'.webm': 'video/webm',
	'.webp': 'image/webp',
	'.jpg': 'image/jpeg',
	'.mp3': 'audio/mpeg',
};
const SHARE_SIZE = [1200, 630];
const wranglerArgs = process.argv.slice(2);
const wrangler = path.join(
	path.dirname(createRequire(import.meta.url).resolve('wrangler/package.json')),
	'bin/wrangler.js',
);

const files = (await readdir(media, {recursive: true}))
	.map((file) => file.replaceAll('\\', '/'))
	.filter((file) => path.extname(file) in CONTENT_TYPES)
	.sort();
if (files.length === 0) throw new Error('No renders in media/. Run the render scripts first.');

const manifest = JSON.parse(await readFile(manifestFile, 'utf8'));
let uploaded = 0;
for (const file of files) {
	const body = await readFile(path.join(media, file));
	if (file.startsWith('share/')) {
		const {width, height} = await sharp(body).metadata();
		if (width !== SHARE_SIZE[0] || height !== SHARE_SIZE[1])
			throw new Error(`${file} is ${width}x${height}; share images must be 1200x630`);
	}
	const extension = path.extname(file);
	const hash = createHash('sha256').update(body).digest('hex').slice(0, 10);
	const key = `${file.slice(0, -extension.length)}.${hash}${extension}`;
	if (manifest[file] === key) continue;
	console.log(`Uploading ${key}`);
	const result = spawnSync(
		process.execPath,
		[
			wrangler,
			'r2',
			'object',
			'put',
			`${BUCKET}/${key}`,
			`--file=${path.join(media, file)}`,
			`--content-type=${CONTENT_TYPES[extension]}`,
			`--cache-control=${CACHE_CONTROL}`,
			'--remote',
			...wranglerArgs,
		],
		{cwd: workspace, stdio: ['ignore', 'ignore', 'inherit']},
	);
	if (result.status !== 0) process.exit(result.status ?? 1);
	manifest[file] = key;
	uploaded++;
	await writeFile(
		manifestFile,
		`${JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, '\t')}\n`,
	);
}
console.log(`Uploaded ${uploaded} of ${files.length} renders; src/media.json is up to date.`);
