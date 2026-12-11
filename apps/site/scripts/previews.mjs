import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {compositions} from '../../studio/src/fixtures/compositions.ts';
import {DEMO_DROP_SECONDS} from '../src/components/scenes/timing.ts';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repository = path.resolve(workspace, '../..');
const studio = path.join(repository, 'apps/studio');
const require = createRequire(import.meta.url);
const cli = path.join(
	path.dirname(require.resolve('@remotion/cli/package.json')),
	'remotion-cli.js',
);
const previews = path.join(workspace, 'media/previews');
const FPS = 30;
const dropFrame = Math.round(DEMO_DROP_SECONDS * FPS);
mkdirSync(previews, {recursive: true});
for (const {slug, id: composition} of compositions) {
	if (!slug || (process.argv[2] && process.argv[2] !== slug)) continue;
	console.log(`Rendering overview preview: ${composition}`);
	const result = spawnSync(
		process.execPath,
		[
			cli,
			'render',
			'src/fixtures/render-root.tsx',
			composition,
			path.join(previews, `${slug}.webm`),
			'--codec=vp9',
			'--pixel-format=yuva420p',
			'--image-format=png',
			`--frames=${dropFrame}-${dropFrame + 4 * FPS - 1}`,
			`--fps=${FPS}`,
			'--scale=0.5',
			'--crf=36',
			'--muted',
			`--gl=${process.env.REMOTION_GL ?? 'angle'}`,
			'--concurrency=1',
			'--log=error',
			`--public-dir=${path.join(repository, 'public')}`,
		],
		{cwd: studio, stdio: 'inherit'},
	);
	if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('Updated overview WebM previews (4 seconds from the drop, 30 FPS).');
