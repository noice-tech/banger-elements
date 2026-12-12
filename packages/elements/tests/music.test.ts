import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {loadHelpers} from './helpers';

const shaders = [
	'basic',
	'cathedral',
	'chrome',
	'city',
	'downfall',
	'eye',
	'flowers',
	'fractals',
	'hyperloop',
	'kaleidoscope',
	'liquid',
	'matrix',
	'moon',
	'mushrooms',
	'neuron',
	'rail',
	'rooftop',
];
const controls = {
	inputGainDb: 0,
	responsive: 1,
	impact: 1,
	responseSmoothness: 0.5,
	detail: 1,
	dynamics: 0.6,
};
function tone(hz: number, sampleRate = 44100, amplitude = 0.4) {
	const samples = Float32Array.from({length: 3 * sampleRate}, (_, i) =>
		i < sampleRate || i >= 2 * sampleRate
			? 0
			: amplitude * Math.sin((2 * Math.PI * hz * i) / sampleRate),
	);
	return {channelWaveforms: [samples], durationInSeconds: 3, sampleRate};
}

type Analyzer = {
	analyze: (
		audio: ReturnType<typeof tone> | null,
		offset: number,
		time: number,
		settings: typeof controls,
	) => Float32Array;
};
const {music} = loadHelpers('cathedral', ['music']) as {music: Analyzer};
const frame = (audio: ReturnType<typeof tone>, time: number, props = controls) =>
	music.analyze(audio, 0, time, props);

test('standalone shader sources include the same impulse history, without any local imports', () => {
	const input = tone(75);
	const expected = [...frame(input, 1.05)];
	for (const slug of shaders) {
		const source = readFileSync(`src/elements/${slug}/${slug}.tsx`, 'utf8');
		assert.doesNotMatch(source, /(?:from\s+|import\s*\(?\s*)['"]\./);
		const {music: local, fragmentShader} = loadHelpers(slug, ['music', 'fragmentShader']) as {
			music: Analyzer;
			fragmentShader: string;
		};
		assert.deepEqual([...local.analyze(input, 0, 1.05, controls)], expected, slug);
		assert.match(fragmentShader, /uniform vec4 iMusic\[12\]/);
	}
});

for (const rate of [44100, 48000]) {
	test(`musical bands at ${rate} Hz: sustained notes are not repeated onsets`, () => {
		for (const [hz, index] of [
			[40, 3],
			[95, 0],
			[220, 4],
			[1000, 1],
			[3100, 5],
			[8000, 12],
			[13500, 6],
		]) {
			const sound = tone(hz, rate);
			const steady = frame(sound, 1.6);
			assert.ok(steady[index] > 0.4, `${hz} Hz: ${steady[index]}`);
			assert.ok(steady[8] < 0.04 && steady[9] < 0.04, `${hz} Hz retriggered`);
			if (hz >= 1000) assert.ok(steady[0] < 0.01);
			if (hz <= 220) assert.ok(steady[2] < 0.01);
		}
	});
}

test('kick and percussion travel independently, with history at absolute audio time', () => {
	const kick = tone(80),
		hat = tone(8500);
	const onset = frame(kick, 1.033333);
	assert.ok(onset[8] > 0.6 && onset[9] < 0.1);
	assert.ok(frame(hat, 1.033333)[9] > 0.6);
	const wave = frame(kick, 1.233333);
	assert.ok(wave[8] < 0.15 && wave[28] > 0.6);
	assert.deepEqual([...frame(kick, 1.033333)], [...onset]);
	const shifted = {...kick, channelWaveforms: [kick.channelWaveforms[0].slice(22050)]};
	assert.deepEqual([...music.analyze(shifted, 0.5, 1.233333, controls)], [...wave]);
	const right = {
		...kick,
		channelWaveforms: [new Float32Array(3 * 44100), kick.channelWaveforms[0]],
	};
	assert.ok(frame(right, 1.033333)[8] > 0.5);
});

test('silence, master bypass and track end leave no residual modulation', () => {
	const input = tone(65);
	for (const values of [
		frame(input, 0.8),
		frame(input, 1.05, {...controls, responsive: 0}),
		frame(input, 3),
		music.analyze(null, 0, 0, controls),
	])
		assert.ok(values.every((x) => x === 0));
	const noImpacts = frame(input, 1.05, {...controls, impact: 0});
	assert.ok(noImpacts[0] > 0 && noImpacts[8] === 0 && noImpacts.slice(16).every((x) => x === 0));
	const quiet = tone(200, 44100, 0.025);
	assert.ok(frame(quiet, 1.5, {...controls, inputGainDb: 10})[4] > frame(quiet, 1.5)[4]);
});
