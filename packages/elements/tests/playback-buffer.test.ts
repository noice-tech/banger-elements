import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {catalog} from '../src/catalog';
import {loadHelpers} from './helpers';

const require = createRequire(import.meta.url);
const sampleRate = 1000;
const durationInSeconds = 10;
const loaded = {
	audioData: {
		channelWaveforms: [new Float32Array(durationInSeconds * sampleRate)],
		sampleRate,
		durationInSeconds,
		numberOfChannels: 1,
		resultId: 'test',
		isRemote: false,
	},
	dataOffsetInSeconds: 0,
};
const empty = {audioData: null, dataOffsetInSeconds: 0};
const partial = {
	...loaded,
	audioData: {...loaded.audioData, channelWaveforms: [new Float32Array(sampleRate)]},
};

function run(
	slug: string,
	hook: string,
	{result = empty, duration = null, time = 0, premounting = false, isRendering = false}: State,
) {
	let blocks = 0;
	let requestedTime = -1;
	const cleanups: (() => void)[] = [];
	const timeouts: (() => void)[] = [];
	const helpers = loadHelpers(
		slug,
		[hook],
		{
			react: {
				...require('react'),
				useMemo: (factory: () => unknown) => factory(),
				useRef: (current: unknown) => ({current}),
				useId: () => 'test',
				useState: () => [duration, () => {}],
				useContext: () => ({premounting, postmounting: false}),
				useLayoutEffect: (effect: () => void | (() => void)) => {
					const cleanup = effect();
					if (cleanup) cleanups.push(cleanup);
				},
			},
			remotion: {
				...require('remotion'),
				useDelayRender: () => ({delayRender: () => 0, continueRender: () => {}}),
				useRemotionEnvironment: () => ({isRendering}),
				useBufferState: () => ({
					delayPlayback: () => {
						blocks++;
						return {unblock: () => blocks--};
					},
				}),
			},
			'@remotion/media-utils': {
				useWindowedAudioData: ({frame, fps}: {frame: number; fps: number}) => {
					requestedTime = frame / fps;
					return result;
				},
			},
		},
		{
			setTimeout: (callback: () => void) => timeouts.push(callback),
			clearTimeout: () => {},
		},
	) as Record<string, (...args: unknown[]) => unknown>;
	if (hook === 'usePlaybackBuffer') helpers[hook](result.audioData === null);
	else helpers[hook]('test.mp3', time, 30, 2);
	return {
		blocked: () => blocks,
		requestedTime,
		cleanup: () => cleanups.forEach((fn) => fn()),
		expire: () => timeouts.forEach((fn) => fn()),
	};
}

type State = {
	result?: typeof empty | typeof loaded;
	duration?: number | null;
	time?: number;
	premounting?: boolean;
	isRendering?: boolean;
};

for (const {slug, category} of catalog) {
	if (category === 'effects') continue;
	const source = readFileSync(
		new URL(`../src/elements/${slug}/${slug}.tsx`, import.meta.url),
		'utf8',
	);
	const windowed = source.includes('useWindowedAudioData(');
	const hook = windowed ? 'useVisualizerAudio' : 'usePlaybackBuffer';

	test(`${slug}: holds playback only while its audio is loading`, () => {
		const loading = run(slug, hook, {});
		assert.equal(loading.blocked(), 1);
		loading.cleanup();
		assert.equal(loading.blocked(), 0);
		const failed = run(slug, hook, {});
		failed.expire();
		assert.equal(failed.blocked(), 0);
		assert.equal(run(slug, hook, {result: loaded, duration: 10}).blocked(), 0);
		assert.equal(run(slug, hook, {premounting: true}).blocked(), 0);
	});

	if (!windowed) continue;
	test(`${slug}: holds playback after seeking but not past the end of the audio`, () => {
		assert.equal(run(slug, hook, {result: partial, duration: 10}).blocked(), 1);
		assert.equal(run(slug, hook, {duration: 10, time: 5}).blocked(), 1);
		assert.equal(run(slug, hook, {duration: 10, time: 300}).blocked(), 0);
		assert.equal(run(slug, hook, {time: 300}).requestedTime, 0);
		assert.ok(run(slug, hook, {time: 300, isRendering: true}).requestedTime > 25);
	});
}
