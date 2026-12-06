import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import sharp from 'sharp';

const workspace = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOLD = 30;
const TOLERANCE = 1;
const gl = process.env.REMOTION_GL ?? 'swangle';
const id = process.argv[2] ?? 'WorldJump';
const inputProps = {cards: true};

const serveUrl = await bundle({
	entryPoint: path.join(workspace, 'src/lab/world-jump-root.tsx'),
	publicDir: path.join(workspace, '../site/static'),
});
const browser = await openBrowser('chrome', {chromiumOptions: {gl}});
const composition = await selectComposition({
	serveUrl,
	id,
	inputProps,
	puppeteerInstance: browser,
});
const last = composition.durationInFrames - HOLD;
const still = async (frame) => {
	const {buffer} = await renderStill({
		serveUrl,
		composition,
		inputProps,
		frame,
		puppeteerInstance: browser,
		chromiumOptions: {gl},
		logLevel: 'error',
	});
	return buffer;
};

const pixels = async (frame) =>
	sharp(await still(frame))
		.raw()
		.toBuffer();
const compare = (a, b) => {
	let max = 0;
	let count = 0;
	for (let index = 0; index < a.length; index++) {
		const difference = Math.abs(a[index] - b[index]);
		if (difference > 0) count++;
		max = Math.max(max, difference);
	}
	return {max, count};
};

const checks = [
	['scene A', HOLD - 1, 'first transition frame', HOLD],
	['last transition frame', last - 1, 'scene B', last],
];
let failed = false;
for (const [beforeName, before, afterName, after] of checks) {
	const {max, count} = compare(await pixels(before), await pixels(after));
	const verdict = max === 0 ? 'exact' : `max ${max}/255 on ${count} channel values`;
	console.log(
		`${max <= TOLERANCE ? 'ok  ' : 'FAIL'} ${beforeName} (${before}) vs ${afterName} (${after}): ${verdict}`,
	);
	failed ||= max > TOLERANCE;
}
await browser.close({silent: true});
process.exit(failed ? 1 : 0);
