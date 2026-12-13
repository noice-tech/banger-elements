import assert from 'node:assert/strict';
import {readFile, readdir, access} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import {ELEMENT_PAYLOAD_MIME_TYPE, StudioProtocolInternals} from '@remotion/studio-protocol';
import {sceneClip, sceneTimings, tracks} from '../src/components/scenes/timing';
import {transitions} from '../src/data/transitions';
import {media} from '../src/lib/media';

const workspace = path.resolve(import.meta.dirname, '..');
const repository = path.resolve(workspace, '../..');
const dist = path.join(workspace, 'dist');
const producer = path.join(repository, 'packages/elements/dist');
const htmlPages = async () =>
	(await readdir(dist, {recursive: true}))
		.map((file) => file.replaceAll('\\', '/'))
		.filter((file) => file.endsWith('.html'));
const elementPage = (slug: string) => `elements/${slug}.html`;
const catalog = JSON.parse(await readFile(path.join(producer, 'catalog.json'), 'utf8')) as {
	slug: string;
	category: string;
}[];

test('site stages producer-owned artifacts byte-for-byte', async () => {
	for (const {slug} of catalog) {
		for (const [source, target] of [
			[`elements/${slug}.tsx`, `elements/${slug}.tsx`],
			[`payloads/${slug}.json`, `elements/${slug}.json`],
		]) {
			assert.deepEqual(
				await readFile(path.join(dist, target)),
				await readFile(path.join(producer, source)),
			);
		}
	}
});

test('each element page embeds only its own Studio payload, so `remotion elements use <url>` works', async () => {
	const scriptPattern = new RegExp(
		`<script type="${ELEMENT_PAYLOAD_MIME_TYPE.replace(/[.+]/g, '\\$&')}">([\\s\\S]*?)</script>`,
		'g',
	);
	for (const {slug} of catalog) {
		const html = await readFile(path.join(dist, elementPage(slug)), 'utf8');
		const scripts = [...html.matchAll(scriptPattern)];
		assert.equal(scripts.length, 1, `${slug}: one embedded payload`);
		const embedded = StudioProtocolInternals.parseStudioElementPayload(JSON.parse(scripts[0]![1]!));
		assert.ok(embedded, `${slug}: embedded payload is valid`);
		const staged = JSON.parse(
			await readFile(path.join(producer, `payloads/${slug}.json`), 'utf8'),
		) as Record<string, unknown>;
		const {sourceSettings, ...protocol} = staged;
		assert.ok(sourceSettings, `${slug}: staged payload keeps site-only source settings`);
		assert.deepEqual(JSON.parse(scripts[0]![1]!), protocol, `${slug}: matches the staged payload`);
	}
	for (const page of ['index', 'visualizers', 'shaders', 'effects']) {
		const html = await readFile(path.join(dist, `${page}.html`), 'utf8');
		assert.ok(!html.includes(ELEMENT_PAYLOAD_MIME_TYPE), `${page}: no embedded payloads`);
	}
});

test('every catalog entry has a detail page with a source link, poster and gallery preview', async () => {
	const galleries = (
		await Promise.all(
			['visualizers', 'shaders', 'effects'].map((category) =>
				readFile(path.join(dist, `${category}.html`), 'utf8'),
			),
		)
	).join('\n');
	const overview = await readFile(path.join(dist, 'index.html'), 'utf8');
	for (const {slug} of catalog) {
		const html = await readFile(path.join(dist, elementPage(slug)), 'utf8');
		assert.ok(
			html.includes(
				`https://github.com/noice-tech/banger-elements/blob/main/packages/elements/src/elements/${slug}/${slug}.tsx`,
			),
			`${slug}: missing GitHub source`,
		);
		assert.ok(galleries.includes(media(`posters/${slug}.webp`)), `${slug}: missing gallery poster`);
		assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${slug}: one page title`);
		assert.ok(galleries.includes(`href="/elements/${slug}"`), `${slug}: missing gallery link`);
		assert.ok(galleries.includes(media(`previews/${slug}.webm`)), `${slug}: missing preview`);
	}
	assert.ok(!/<video[^>]*autoplay/.test(overview + galleries), 'Gallery must not force autoplay');
});

test('only Element pages advertise their own CLI install payload', async () => {
	const pages = new Map(catalog.map(({slug}) => [elementPage(slug), `/elements/${slug}.json`]));
	for (const file of await htmlPages()) {
		const html = await readFile(path.join(dist, file), 'utf8');
		const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/)?.[1] ?? '';
		const links =
			head.match(/<link\b[^>]*\btype="application\/vnd\.remotion\.element\+json"[^>]*>/g) ?? [];
		const payload = pages.get(file);
		assert.equal(links.length, payload ? 1 : 0, `${file}: wrong number of payload links`);
		if (payload) {
			assert.match(links[0]!, /\brel="alternate"/, file);
			assert.ok(links[0]!.includes(`href="${payload}"`), `${file}: wrong payload URL`);
		}
	}
});

test('categories: gallery and navigation group all elements without changing their URLs', async () => {
	const overview = await readFile(path.join(dist, 'index.html'), 'utf8');
	const sectionOf = (html: string, category: string) =>
		new RegExp(`<section[^>]*aria-labelledby="${category}"[^>]*>([\\s\\S]*?)</section>`).exec(
			html,
		)?.[1];
	for (const category of ['visualizers', 'shaders', 'effects']) {
		assert.ok(overview.includes(`href="/${category}"`), `${category}: missing category link`);
		const featured = sectionOf(overview, category);
		assert.ok(featured, `${category}: missing overview section`);
		assert.ok(featured.includes('href="/'), `${category}: features something`);
		const page = sectionOf(await readFile(path.join(dist, `${category}.html`), 'utf8'), category);
		assert.ok(page, `${category}: missing gallery section`);
		for (const entry of catalog) {
			const inCategory = entry.category === category;
			assert.equal(page.includes(`href="/elements/${entry.slug}"`), inCategory, `${category} page`);
			if (!inCategory)
				assert.ok(!featured.includes(`href="/elements/${entry.slug}"`), `${category} overview`);
		}
	}
	const trip = await readFile(path.join(dist, elementPage('trip')), 'utf8');
	assert.ok(trip.includes('href="/shaders"'));
	for (const slug of ['vhs', 'fisheye', 'wet-glass']) {
		const effect = await readFile(path.join(dist, elementPage(slug)), 'utf8');
		assert.ok(effect.includes('href="/effects"'));
		assert.ok(effect.includes('does not automatically wrap selected layers'));
		assert.ok(effect.includes('wrapper is empty until you add children'));
		assert.ok(!effect.includes('No props are required.'));
	}
});

test('static navigation, assets and fragment targets resolve without a backend', async () => {
	for (const file of await htmlPages()) {
		const html = await readFile(path.join(dist, file), 'utf8');
		for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
			const url = new URL(match[1]!, `http://site.test/${file}`);
			if (url.origin !== 'http://site.test') continue;
			let target = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
			if (!path.extname(target)) target += '.html';
			await access(path.join(dist, target));
			if (url.hash && target.endsWith('.html')) {
				const content = await readFile(path.join(dist, target), 'utf8');
				assert.ok(
					content.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`),
					`${file}: broken fragment ${url.href}`,
				);
			}
		}
	}
});

test('static output includes only the intentional demo audio and video assets', async () => {
	const files = await readdir(dist, {recursive: true});
	const clips = [
		...sceneTimings.map((timing) => sceneClip(timing).src.slice(1)),
		...Object.values(tracks).map((track) => track.asset),
		'audio/tuner.mp3',
	];
	const media = files.filter((file) => /\.(mp3|wav|mp4|mov|m4a)$/i.test(file));
	assert.deepEqual(media.map((file) => file.replaceAll('\\', '/')).sort(), clips.sort());
});

test('every page switches to Studio mode before it paints inside Remotion Studio', async () => {
	const pages = (await readdir(dist, {recursive: true})).filter((file) => file.endsWith('.html'));
	assert.ok(pages.length > catalog.length);
	for (const file of pages) {
		const html = await readFile(path.join(dist, file), 'utf8');
		const check = html.indexOf("get('remotion-studio') === 'true' || window.parent !== window");
		assert.ok(check > 0, `${file}: Studio check`);
		assert.ok(check < html.indexOf('</head>'), `${file}: Studio check runs in <head>`);
	}
});

test('every page has an uploaded share image and an extensionless canonical URL', async () => {
	const site = 'https://banger-elements.dev';
	for (const file of await htmlPages()) {
		if (file === '404.html') continue;
		const html = await readFile(path.join(dist, file), 'utf8');
		const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
		assert.ok(image, `${file}: og:image`);
		assert.match(image, /^https:\/\/media\.banger-elements\.dev\/share\/[\w-]+\.\w+\.jpg$/, file);
		const page = file === 'index.html' ? '/' : `/${file.replace(/\.html$/, '')}`;
		assert.match(html, new RegExp(`<link rel="canonical" href="${site}${page}"\\s?/?>`), file);
		const slug = catalog.find((entry) => elementPage(entry.slug) === file)?.slug;
		if (slug) assert.equal(image, media(`share/${slug}.jpg`), file);
	}
});

test('every page has unique search and share text, one title heading and valid structured data', async () => {
	const content = (html: string, key: string) =>
		html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`))?.[1];
	const titles = new Map<string, string>();
	const descriptions = new Map<string, string>();
	for (const file of await htmlPages()) {
		const html = await readFile(path.join(dist, file), 'utf8');
		const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
		const description = content(html, 'description');
		assert.ok(title && description, `${file}: title and description`);
		assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${file}: one h1`);
		if (file === '404.html') {
			assert.equal(content(html, 'robots'), 'noindex', file);
			assert.ok(!html.includes('rel="canonical"'), `${file}: no canonical`);
			continue;
		}
		assert.ok(!titles.has(title), `${file}: same title as ${titles.get(title)}`);
		assert.ok(
			!descriptions.has(description),
			`${file}: same description as ${descriptions.get(description)}`,
		);
		titles.set(title, file);
		descriptions.set(description, file);
		assert.ok(title.length <= 70, `${file}: title is ${title.length} characters`);
		assert.ok(description.length >= 50 && description.length <= 160, `${file}: ${description}`);
		assert.match(title, /Remotion/, file);
		const shareTitle = file === 'index.html' ? title : title.replace(/ \| Banger Elements$/, '');
		assert.ok(file === 'index.html' || shareTitle !== title, `${file}: site name in the title`);
		for (const prefix of ['og', 'twitter']) {
			assert.equal(content(html, `${prefix}:title`), shareTitle, `${file}: ${prefix}:title`);
			assert.equal(
				content(html, `${prefix}:description`),
				description,
				`${file}: ${prefix}:description`,
			);
		}
		assert.equal(content(html, 'twitter:card'), 'summary_large_image', file);
		assert.equal(content(html, 'twitter:image'), content(html, 'og:image'), file);
		const schemas = [
			...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
		];
		assert.ok(schemas.length > 0, `${file}: structured data`);
		for (const [, json] of schemas)
			assert.equal(JSON.parse(json!)['@context'], 'https://schema.org', file);
	}
	const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
	assert.match(robots, /^Sitemap: https:\/\/banger-elements\.dev\/sitemap\.xml$/m);
});

test('coding agents get a Markdown index and a Markdown twin of every page', async () => {
	const site = 'https://banger-elements.dev';
	const llms = await readFile(path.join(dist, 'llms.txt'), 'utf8');
	assert.equal(await readFile(path.join(dist, 'index.md'), 'utf8'), llms);
	const tuning = ['impact', 'responseSmoothness', 'detail', 'dynamics'];
	let tunedShaders = 0;
	for (const {slug} of catalog) {
		const html = await readFile(path.join(dist, elementPage(slug)), 'utf8');
		assert.match(
			html,
			new RegExp(`<link rel="alternate" type="text/markdown" href="/elements/${slug}.md"`),
		);
		const markdown = await readFile(path.join(dist, `elements/${slug}.md`), 'utf8');
		assert.ok(markdown.includes(`\nElement page: ${site}/elements/${slug}\n`), slug);
		assert.ok(markdown.includes(`npx remotion elements use ${site}/elements/${slug} `), slug);
		assert.ok(markdown.includes('| Prop | Type | Default |'), slug);
		assert.ok(llms.includes(`](${site}/elements/${slug}.md)`), `${slug}: listed in llms.txt`);
		const row = (name: string) =>
			markdown.split('\n').find((line) => line.startsWith(`| \`${name}\` |`));
		if (row('impact')) {
			tunedShaders++;
			for (const name of tuning) assert.match(row(name)!, /Code only\./, `${slug}: ${name}`);
			assert.doesNotMatch(row('responsive')!, /Code only/, slug);
			assert.ok(markdown.includes('except the ones marked code only'), slug);
		} else {
			assert.ok(!markdown.includes('Code only'), slug);
			assert.ok(markdown.includes('Studio shows these as controls when you select the Element.'));
		}
	}
	assert.equal(tunedShaders, 19, 'audio tuning props are documented as code only on every shader');
	for (const {slug, minRemotionVersion, packages} of transitions) {
		const html = await readFile(path.join(dist, `transitions/${slug}.html`), 'utf8');
		assert.match(
			html,
			new RegExp(`<link rel="alternate" type="text/markdown" href="/transitions/${slug}.md"`),
		);
		const markdown = await readFile(path.join(dist, `transitions/${slug}.md`), 'utf8');
		assert.ok(markdown.includes(`\nTransition page: ${site}/transitions/${slug}\n`), slug);
		assert.ok(markdown.includes(`-o src/${slug}.tsx ${site}/transitions/${slug}.tsx`), slug);
		assert.ok(markdown.includes(`Remotion ${minRemotionVersion} or later`), slug);
		assert.ok(markdown.includes(`\nnpx remotion add ${packages.join(' ')}\n`), slug);
		assert.ok(markdown.includes('| Option '), `${slug}: options table from the README`);
		assert.ok(llms.includes(`](${site}/transitions/${slug}.md)`), `${slug}: listed in llms.txt`);
	}
	const markdownFiles = [
		...(await readdir(dist)).filter((name) => name.endsWith('.md')),
		...transitions.map(({slug}) => `transitions/${slug}.md`),
	];
	for (const file of [...markdownFiles, 'llms.txt']) {
		const text = await readFile(path.join(dist, file), 'utf8');
		for (const [, href] of text.matchAll(/\]\((https:\/\/banger-elements\.dev[^)\s#]*)/g)) {
			let target = new URL(href!).pathname.slice(1) || 'index.html';
			if (!path.extname(target)) target += '.html';
			await access(path.join(dist, target));
		}
	}
});

test('old flat Element URLs redirect to their /elements/ pages', async () => {
	const rules = new Map(
		(await readFile(path.join(dist, '_redirects'), 'utf8'))
			.trim()
			.split('\n')
			.map((line): [string, string] => {
				const [from = '', to = ''] = line.split(' ');
				return [from, to];
			}),
	);
	for (const {slug} of catalog) {
		for (const from of [`/${slug}`, `/${slug}.html`])
			assert.equal(rules.get(from), `/elements/${slug}`, from);
		assert.equal(rules.get(`/${slug}.md`), `/elements/${slug}.md`);
		await access(path.join(dist, elementPage(slug)));
	}
	for (const [from, to] of [
		['/examples', '/'],
		['/examples.html', '/'],
		['/getting-started', '/'],
		['/getting-started.html', '/'],
		['/getting-started.md', '/llms.txt'],
	])
		assert.equal(rules.get(from), to, from);
});
