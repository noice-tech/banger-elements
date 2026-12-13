// Generates the Banger Elements banner (2400 x 1260, the 1200 x 630 card ratio)
// as an SVG, into the folder given as the first argument. It reads the stacked
// dark lockup from ../logo, so run logo.mjs first if the logo changed.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const out = process.argv[2];
mkdirSync(out, {recursive: true});

const W = 2400, H = 1260;
const INK = '#050812';
const LEVELS = ['#2400ff', '#9333ea', '#ee1aff'];
const n = (v) => +v.toFixed(2);

// A spectrum on a horizon: thin bars standing on a shallow arc, as on a
// circular visualizer seen from very close. Mirrored about the centre.
const R = 3600, CX = W / 2, CY = 1052 + R;
const BARS = 151, SPREAD = 0.345, BAR_W = 9, MAX = 270;
const hash = (i) => {
	const v = Math.sin(i * 127.1 + 3.7) * 43758.5453;
	return v - Math.floor(v);
};
const level = (i) => {
	const u = Math.abs(i - (BARS - 1) / 2) / ((BARS - 1) / 2);
	const k = Math.round(u * (BARS - 1) / 2);
	const wave = 0.42 + 0.24 * Math.sin(u * 7.4 + 0.9) + 0.16 * Math.sin(u * 19.3 + 2.2) + 0.1 * Math.sin(u * 41 + 1.1);
	return Math.max(0.05, Math.min(1, wave * (0.55 + 0.9 * hash(k)) * (1 - 0.35 * u * u)));
};
let bars = '';
for (let i = 0; i < BARS; i++) {
	const a = ((i / (BARS - 1)) * 2 - 1) * SPREAD;
	const sin = Math.sin(a), cos = Math.cos(a);
	const r1 = R + 14, r2 = r1 + 10 + level(i) * MAX;
	bars += `M${n(CX + sin * r1)} ${n(CY - cos * r1)}L${n(CX + sin * r2)} ${n(CY - cos * r2)}`;
}

const lockup = readFileSync(new URL('../logo/lockup-stacked-dark.svg', import.meta.url), 'utf8');
const lockupW = +lockup.match(/viewBox="0 0 (\d+) 100"/)[1];
const body = lockup.slice(lockup.indexOf('>') + 1, lockup.lastIndexOf('</svg>')).trim().replaceAll(' id="', ' data-part="');
const scale = 3.5;
const lx = n((W - lockupW * scale) / 2), ly = n(430 - 50 * scale);

writeFileSync(
	join(out, 'banner.svg'),
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Banger Elements">
<defs>
<radialGradient id="glow"><stop offset="0" stop-color="#9333ea" stop-opacity="0.5"/><stop offset="0.45" stop-color="#2400ff" stop-opacity="0.16"/><stop offset="1" stop-color="#2400ff" stop-opacity="0"/></radialGradient>
<radialGradient id="spectrum" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${R + MAX + 24}"><stop offset="${n(R / (R + MAX + 24))}" stop-color="${LEVELS[0]}"/><stop offset="${n((R + MAX * 0.4) / (R + MAX + 24))}" stop-color="${LEVELS[1]}"/><stop offset="${n((R + MAX * 0.85) / (R + MAX + 24))}" stop-color="${LEVELS[2]}"/></radialGradient>
<radialGradient id="ground" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${R}"><stop offset="${n((R - 220) / R)}" stop-color="#0b0620"/><stop offset="1" stop-color="#1a0a3d"/></radialGradient>
<filter id="blur" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="${INK}"/>
<ellipse cx="${CX}" cy="${H - 150}" rx="${n(W * 0.62)}" ry="${n(H * 0.5)}" fill="url(#glow)"/>
<path d="${bars}" stroke="url(#spectrum)" stroke-width="${BAR_W * 2}" stroke-linecap="round" fill="none" opacity="0.55" filter="url(#blur)"/>
<path d="${bars}" stroke="url(#spectrum)" stroke-width="${BAR_W}" stroke-linecap="round" fill="none"/>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#ground)"/>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#9333ea" stroke-opacity="0.55" stroke-width="3"/>
<g transform="translate(${lx} ${ly}) scale(${scale})">
${body}
</g>
</svg>
`,
);
