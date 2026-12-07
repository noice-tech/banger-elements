import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {catalog} from '../src/catalog';
import {loadHelpers} from './helpers';

const require = createRequire(import.meta.url);
const React = require('react') as typeof import('react');
const Remotion = require('remotion') as typeof import('remotion');
const {Thumbnail} = require('@remotion/player') as typeof import('@remotion/player');
const {renderToStaticMarkup} = require('react-dom/server') as typeof import('react-dom/server');

type Timing = {from?: number; trimBefore?: number; durationInFrames?: number};
type Heard = {clip: number; media: number | null};

const fps = 30;
const compositionFrames = 300;

function loadElement(slug: string, name: string, saved: Timing) {
	const heard: Heard[] = [];
	const Audio = ({from = 0, trimBefore = 0, durationInFrames}: Timing) => {
		const clip = Remotion.useCurrentFrame();
		const {durationInFrames: available} = Remotion.useVideoConfig();
		const end = Math.min(available, from + (durationInFrames ?? Infinity));
		heard.push({clip, media: clip >= from && clip < end ? clip - from + trimBefore : null});
		return null;
	};
	const withSchema = (options: {componentName?: string}) => {
		const Component = Remotion.Interactive.withSchema(
			options as Parameters<typeof Remotion.Interactive.withSchema>[0],
		) as React.ComponentType<object>;
		return options.componentName === '<Audio>'
			? (props: object) => React.createElement(Component, {...props, ...saved})
			: Component;
	};
	const Element = (
		loadHelpers(slug, [], {
			remotion: {...Remotion, Interactive: {...Remotion.Interactive, withSchema}},
			'@remotion/media': {Audio},
			'@remotion/media-utils': require('@remotion/media-utils'),
		}) as Record<string, React.ComponentType<Record<string, unknown>>>
	)[name]!;
	return (frame: number, audioOffsetInSeconds: number, elementTrim = 0): Heard => {
		heard.length = 0;
		renderToStaticMarkup(
			React.createElement(Thumbnail, {
				component: Element,
				inputProps: {audioSrc: 'song.mp3', audioOffsetInSeconds, trimBefore: elementTrim},
				noSuspense: true,
				frameToDisplay: frame,
				durationInFrames: compositionFrames,
				fps,
				compositionWidth: 1280,
				compositionHeight: 720,
			} as React.ComponentProps<typeof Thumbnail>),
		);
		assert.equal(heard.length, 1);
		return heard[0]!;
	};
}

for (const {slug, name} of catalog.filter(({category}) => category !== 'effects')) {
	for (const offsetSeconds of [0, 1]) {
		test(`${name}: start trims keep a ${offsetSeconds}s audio offset in sync`, () => {
			const offset = offsetSeconds * fps;
			let hear = loadElement(slug, name, {});
			assert.equal(hear(0, offsetSeconds).media, offset);
			assert.equal(hear(299, offsetSeconds).media, 299 + offset);
			assert.equal(hear(299, offsetSeconds, 90).media, 299 + 90 + offset);

			let start = 0;
			for (const drag of [15, 30]) {
				const {clip, media} = hear(start, offsetSeconds);
				start += drag;
				hear = loadElement(slug, name, {
					from: clip + drag,
					trimBefore: media! + drag,
					durationInFrames: compositionFrames - start,
				});
				assert.equal(hear(start - 1, offsetSeconds).media, null);
				assert.equal(hear(start, offsetSeconds).media, start + offset);
				assert.equal(hear(299, offsetSeconds).media, 299 + offset);
			}
		});
	}
}
