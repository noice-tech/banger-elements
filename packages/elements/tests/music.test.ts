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
	'space',
	'synthwave',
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
		defaultResponse?: number,
	) => Float32Array;
};
const {music} = loadHelpers('cathedral', ['music']) as {music: Analyzer};
const frame = (audio: ReturnType<typeof tone>, time: number, props = controls) =>
	music.analyze(audio, 0, time, props);

test('standalone shader sources include the same impulse history, without any local imports', () => {
	const input = tone(75);
	const expected = [...frame(input, 1.05)];
	const reactive = {...controls, responsive: 3};
	const expectedReactive = [...frame(input, 1.05, reactive)];
	for (const slug of shaders) {
		const source = readFileSync(`src/elements/${slug}/${slug}.tsx`, 'utf8');
		assert.doesNotMatch(source, /(?:from\s+|import\s*\(?\s*)['"]\./);
		const {music: local, fragmentShader} = loadHelpers(slug, ['music', 'fragmentShader']) as {
			music: Analyzer;
			fragmentShader: string;
		};
		const signals = local.analyze(input, 0, 1.05, controls);
		assert.equal(signals.length, expected.length + (slug === 'synthwave' ? 20 : 0), slug);
		assert.deepEqual([...signals.subarray(0, expected.length)], expected, slug);
		const louder = local.analyze(input, 0, 1.05, reactive).subarray(0, expected.length);
		assert.deepEqual([...louder], expectedReactive, `${slug} at responsive 3`);
		assert.match(fragmentShader, /uniform vec4 iMusic\[12\]/);
	}
});

test('audio reactivity multiplies every signal, relative to the shader default', () => {
	const input = tone(75);
	const base = frame(input, 1.05);
	assert.ok(base[0] > 0.1 && base[8] > 0.1, 'the tone drives bass and kick');
	const close = (actual: Float32Array, scale: number, label: string) =>
		base.forEach((value, i) =>
			assert.ok(Math.abs(actual[i] - value * scale) <= 1e-6 * Math.max(1, value * scale), label),
		);
	for (const responsive of [0.5, 2, 3, 10])
		close(frame(input, 1.05, {...controls, responsive}), responsive, `responsive ${responsive}`);
	const doubled = music.analyze(input, 0, 1.05, {...controls, responsive: 4}, 2);
	close(doubled, 2, 'responsive 4 on a shader whose default is 2');
});

for (const rate of [44100, 48000]) {
	test(`Synthwave maps distinct notes to independent ridges at ${rate} Hz`, () => {
		const {music: synth} = loadHelpers('synthwave', ['music']) as {music: Analyzer};
		for (const [hz, band] of [
			[90, 1],
			[680, 7],
			[1250, 9],
			[7300, 16],
		]) {
			const input = tone(hz, rate, 0.1);
			const ridge = (time: number, settings = controls) =>
				synth.analyze(input, 0, time, settings).slice(48);
			const note = ridge(1.6);
			assert.equal(note.indexOf(Math.max(...note)), band, `${hz} Hz`);
			assert.ok(note[band] > 0.25);
			assert.ok(ridge(1.6, {...controls, responsive: 0}).every((v) => v === 0));
			assert.ok(ridge(2.8)[band] < 0.01);
			assert.deepEqual(ridge(1.6), note);
		}
	});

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

test('a loud entry after silence has distinct impact, section and release envelopes', () => {
	const sound = tone(85, 48000, 0.21);
	const samples = sound.channelWaveforms[0];
	for (const hz of [220, 950, 3300, 7500]) {
		const layer = tone(hz, 48000, 0.14).channelWaveforms[0];
		for (let i = 0; i < samples.length; i++) samples[i] += layer[i];
	}
	const hit = frame(sound, 1.05);
	const sustain = frame(sound, 1.75);
	assert.ok(hit[10] > 0.4 && hit[10] > sustain[10]);
	assert.ok(sustain[7] > hit[7] && sustain[7] > frame(sound, 2.95)[7]);
	assert.ok(sustain[0] > 0.3 && sustain[8] < 0.04);
	assert.ok(
		frame(sound, 2.1, {...controls, responseSmoothness: 1})[0] >
			frame(sound, 2.1, {...controls, responseSmoothness: 0})[0],
	);
	assert.equal(frame(sound, 1.75, {...controls, detail: 0})[2], 0);
	const quiet = tone(950, 48000, 0.015);
	assert.ok(
		frame(quiet, 1.8, {...controls, dynamics: 1})[1] <
			frame(quiet, 1.8, {...controls, dynamics: 0})[1],
	);
});

test('common frame times agree at 24, 30 and 60 fps, including a decoded window change', () => {
	const rate = 44100;
	const samples = new Float32Array(23 * rate);
	samples.set(tone(82, rate).channelWaveforms[0], 19 * rate);
	const sound = {sampleRate: rate, channelWaveforms: [samples], durationInSeconds: 23};
	const windowed = {...sound, channelWaveforms: [samples.slice(15 * rate)]};
	for (const tick of [119, 120, 121, 122, 123]) {
		const expected = [...frame(sound, tick / 6)];
		for (const fps of [24, 30, 60]) {
			const frameNumber = (tick * fps) / 6;
			assert.deepEqual([...music.analyze(windowed, 15, frameNumber / fps, controls)], expected);
		}
	}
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
