import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {StudioProtocolInternals} from '@remotion/studio-protocol';
import {configuredPayload, type SourcePayload} from '../src/components/configured-source';
import {examples, DEMO_SONG_AUDIO} from '../src/components/preview/examples';
import {lookFor} from '../src/components/preview/gallery-look';
import {sourceSettings} from '../../../packages/elements/scripts/source-settings';
import {catalog} from '../../../packages/elements/src/catalog';

test('each element generates source defaults directly from its preview settings', () => {
	for (const {slug, category} of catalog) {
		const example = examples[slug as keyof typeof examples];
		const template: SourcePayload = JSON.parse(
			readFileSync(
				new URL(`../../../packages/elements/dist/payloads/${slug}.json`, import.meta.url),
				'utf8',
			),
		);
		const props = {
			...example.props,
			width: example.width,
			height: example.height,
			...(category === 'effects'
				? {}
				: {
						audioSrc: DEMO_SONG_AUDIO,
						playAudio: false,
					}),
		};
		const fills = category === 'shaders';
		const sourceProps = Object.fromEntries(
			Object.entries(props).filter(([key]) => !fills || (key !== 'width' && key !== 'height')),
		);
		for (const key of Object.keys(sourceProps))
			assert.ok(template.sourceSettings[key], `${slug}: ${key}`);
		const result = configuredPayload(template, props);
		const defaults = sourceSettings(result.element.sourceCode);
		for (const [key, value] of Object.entries(sourceProps))
			assert.equal(defaults[key].value, value, `${slug}: ${key}`);
		assert.deepEqual(
			result.element.dimensions,
			fills ? null : {width: example.width, height: example.height},
		);
		if (fills) {
			assert.equal(template.sourceSettings.width, undefined, `${slug}: width`);
			const sized = configuredPayload(template, {...props, width: 1080, height: 1920});
			assert.deepEqual(sized.element.dimensions, {width: 1080, height: 1920});
			assert.equal(sized.element.initialProps?.width, 1080);
			assert.equal(sized.element.initialProps?.height, 1920);
			assert.equal(sized.element.sourceCode, result.element.sourceCode);
		}
		assert.equal(
			configuredPayload({...template, element: result.element, sourceSettings: defaults}, props)
				.element.sourceCode,
			result.element.sourceCode,
		);
		if (category === 'effects') {
			assert.equal(
				configuredPayload(template, {...props, audioSrc: 'blob:local', playAudio: true}).element
					.sourceCode,
				result.element.sourceCode,
			);
		} else {
			assert.throws(
				() => configuredPayload(template, {...props, audioSrc: 'blob:local'}),
				/hosted/,
			);
		}
	}
});

test('each downloaded asset stays in the payload until the user replaces it in the preview', () => {
	for (const {slug, category} of catalog) {
		if (category === 'effects') continue;
		const template: SourcePayload = JSON.parse(
			readFileSync(
				new URL(`../../../packages/elements/dist/payloads/${slug}.json`, import.meta.url),
				'utf8',
			),
		);
		const downloaded = Object.keys(template.element.initialProps ?? {});
		assert.ok(downloaded.includes('audioSrc'), slug);
		const example = examples[slug as keyof typeof examples];
		const base = {
			...example.props,
			width: example.width,
			height: example.height,
			...Object.fromEntries(
				downloaded.map((prop) => [prop, template.sourceSettings[prop]!.value as string]),
			),
		};
		assert.deepEqual(configuredPayload(template, base).element.assets, template.element.assets);

		for (const prop of downloaded) {
			const url = template.sourceSettings[prop]!.value;
			const asset = template.element.assets.find(
				(entry) => entry.type === 'url' && entry.url === url,
			);
			assert.ok(asset, `${slug}: ${prop} has a download`);
			assert.deepEqual(template.element.initialProps?.[prop], {
				__remotion_element_asset: asset.path,
			});

			const own = configuredPayload(template, {...base, [prop]: `https://example.com/${prop}`});
			const label: string = `${slug}: ${prop}`;
			assert.deepEqual(
				own.element.assets,
				template.element.assets.filter((entry) => entry !== asset),
				label,
			);
			assert.equal(own.element.initialProps?.[prop], undefined, label);
			assert.ok(own.element.sourceCode.includes(`"https://example.com/${prop}"`), label);
			StudioProtocolInternals.assertElementAssetReferences({
				assets: own.element.assets,
				initialProps: own.element.initialProps,
			});
		}
	}
});

test('installing from a gallery tile ships the look the tile shows', () => {
	for (const {slug} of catalog) {
		const template: SourcePayload = JSON.parse(
			readFileSync(
				new URL(`../../../packages/elements/dist/payloads/${slug}.json`, import.meta.url),
				'utf8',
			),
		);
		const size = template.element.dimensions ?? {width: 1280, height: 720};
		const result = configuredPayload(template, {...lookFor(slug), ...size});
		const defaults = sourceSettings(result.element.sourceCode);
		for (const [key, value] of Object.entries(lookFor(slug)))
			assert.equal(defaults[key]?.value, value, `${slug}: ${key}`);
		assert.deepEqual(result.element.dimensions, template.element.dimensions, slug);
	}
});
