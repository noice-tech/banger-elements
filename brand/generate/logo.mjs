// Generates the current Banger Elements logo (3x3 meter grid + Geist wordmark)
// in every variant, into the folder given as the first argument.
import opentype from 'opentype.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const out = process.argv[2];
mkdirSync(out, {recursive: true});

const WEIGHT = 600;
const b = readFileSync(new URL(`./node_modules/@fontsource/geist/files/geist-latin-${WEIGHT}-normal.woff`, import.meta.url));
const font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

const INK = '#050812', PAPER = '#f2f0f5', RING = '#22232e';
const LEVELS = ['#2400ff', '#9333ea', '#ee1aff'];
const LIT = [2, 3, 1];
const n = (v) => +v.toFixed(2);

// The grid fills a 100-unit square: three cells and two gaps of a third of a cell.
const grid = (unlit) => {
	const s = 100 / (3 + 2 / 3), gap = s / 3;
	let cells = '';
	for (let c = 0; c < 3; c++) {
		for (let r = 0; r < 3; r++) {
			const level = 2 - r;
			cells += `<rect x="${n(c * (s + gap))}" y="${n(r * (s + gap))}" width="${n(s)}" height="${n(s)}" rx="${n(s / 4)}" fill="${level < LIT[c] ? LEVELS[level] : unlit}"/>`;
		}
	}
	return cells;
};
const DARK_UNLIT = '#1b1c26', LIGHT_UNLIT = '#dcdae3';

const LS = -0.035;
const path = (t, x, y, size) => font.getPath(t, x, y, size, {letterSpacing: LS}).toPathData(2);
const adv = (t, size) => font.getAdvanceWidth(t, size, {letterSpacing: LS}) - LS * size;

const stacked = (fill, unlit) => {
	const size = 54, x = 130, base1 = 4 + 0.73 * size, base2 = base1 + 0.98 * size;
	const w = Math.ceil(x + Math.max(adv('banger', size), adv('elements', size)));
	return {w, body: `<g id="symbol">${grid(unlit)}</g>\n<path id="wordmark" d="${path('banger', x, base1, size)}${path('elements', x, base2, size)}" fill="${fill}"/>`};
};
const horizontal = (fill, unlit) => {
	const size = 82, x = 136, base = 50 + 0.262 * size;
	const w = Math.ceil(x + adv('banger elements', size));
	return {w, body: `<g id="symbol">${grid(unlit)}</g>\n<path id="wordmark" d="${path('banger elements', x, base, size)}" fill="${fill}"/>`};
};
const tile = (scale) => {
	const o = n((100 - 100 * scale) / 2);
	return `<rect width="100" height="100" rx="22" fill="${RING}"/><rect x="1.6" y="1.6" width="96.8" height="96.8" rx="20.4" fill="${INK}"/><g transform="translate(${o} ${o}) scale(${scale})">${grid(DARK_UNLIT)}</g>`;
};

const write = (name, w, h, body, attrs = '') =>
	writeFileSync(join(out, name), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 100" width="${Math.round((w * h) / 100)}" height="${h}"${attrs}>\n${body}\n</svg>\n`);
const titled = ' role="img" aria-label="Banger Elements"';

write('symbol.svg', 100, 256, `<g id="symbol">${grid(LIGHT_UNLIT)}</g>`, titled);
write('symbol-dark.svg', 100, 256, `<g id="symbol">${grid(DARK_UNLIT)}</g>`, titled);
write('icon.svg', 100, 256, tile(0.62), titled);
write('icon-small.svg', 100, 256, tile(0.7), titled);
for (const [name, make] of [['stacked', stacked], ['horizontal', horizontal]]) {
	const light = make(INK, LIGHT_UNLIT), dark = make(PAPER, DARK_UNLIT);
	write(`lockup-${name}.svg`, light.w, 256, light.body, titled);
	write(`lockup-${name}-dark.svg`, dark.w, 256, dark.body, titled);
}
// What the site header and footer use: the wordmark takes the page's text colour.
const site = stacked('currentColor', DARK_UNLIT);
write('lockup-site.svg', site.w, 30, site.body);
