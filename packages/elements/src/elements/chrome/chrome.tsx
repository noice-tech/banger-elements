import {Audio} from '@remotion/media';
import {useWindowedAudioData, type MediaUtilsAudioData} from '@remotion/media-utils';
import React, {useId, useLayoutEffect, useMemo, useRef, useContext, useState} from 'react';
import {
	cancelRender,
	Interactive,
	Sequence,
	useCurrentFrame,
	useDelayRender,
	useVideoConfig,
	Internals,
	useBufferState,
	useRemotionEnvironment,
	type InteractivitySchema,
} from 'remotion';

type ChromeOptions = {
	readonly width?: number;
	readonly height?: number;
	readonly audioSrc?: string;
	readonly audioOffsetInSeconds?: number;
	readonly playAudio?: boolean;
	readonly inputGainDb?: number;
	readonly impact?: number;
	readonly responseSmoothness?: number;
	readonly detail?: number;
	readonly dynamics?: number;
	readonly color1?: string;
	readonly color2?: string;
	readonly color3?: string;
	readonly textureSrc?: string;
	readonly textureScale?: number;
	readonly textureBlend?: number;
	readonly warpIntensity?: number;
	readonly warpSpeed?: number;
	readonly colorCycle?: number;
	readonly bumpStrength?: number;
	readonly specularPower?: number;
	readonly responsive?: number;
	readonly lightMovement?: number;
	readonly timeOffsetInSeconds?: number;
};
type ChromeProps = Omit<ChromeOptions, 'width' | 'height'>;
const chromeSchema = {
	audioSrc: {
		type: 'asset',
		assetType: 'audio',
		default: 'https://banger-elements.dev/audio/tracks/banger-demo-song.mp3',
		description: 'Audio source',
		keyframable: false,
	},
	audioOffsetInSeconds: {
		type: 'number',
		default: 0,
		min: 0,
		max: 86400,
		step: 0.01,
		description: 'Audio source offset in seconds',
		hiddenFromList: false,
		keyframable: false,
	},
	playAudio: {
		type: 'boolean',
		default: true,
		description: 'Play audio (disable when stacking)',
		keyframable: false,
	},
	impact: {
		type: 'number',
		default: 1,
		min: 0,
		max: 2,
		step: 0.1,
		description: 'Impact',
		hiddenFromList: false,
	},
	responseSmoothness: {
		type: 'number',
		default: 0.5,
		min: 0,
		max: 1,
		step: 0.1,
		description: 'Response smoothness',
		hiddenFromList: false,
	},
	detail: {
		type: 'number',
		default: 1,
		min: 0,
		max: 2,
		step: 0.1,
		description: 'High-frequency detail',
		hiddenFromList: false,
	},
	dynamics: {
		type: 'number',
		default: 0.6,
		min: 0,
		max: 1,
		step: 0.1,
		description: 'Musical dynamics',
		hiddenFromList: false,
	},
	inputGainDb: {
		type: 'number',
		default: 0,
		min: -30,
		max: 30,
		step: 1,
		description: 'Visual gain in dB',
		hiddenFromList: false,
	},
	color1: {type: 'color', default: '#c0c0c0', description: 'Metal Color 1'},
	color2: {type: 'color', default: '#d4af37', description: 'Metal Color 2'},
	color3: {type: 'color', default: '#b87333', description: 'Metal Color 3'},
	textureSrc: {
		type: 'asset',
		assetType: 'image',
		default: '',
		description: 'Custom Texture',
		keyframable: false,
	},
	textureScale: {
		type: 'number',
		default: 1,
		min: 0.5,
		max: 10,
		step: 0.5,
		hiddenFromList: false,
		description: 'Texture Scale (needs texture)',
	},
	textureBlend: {
		type: 'number',
		default: 0.5,
		min: 0,
		max: 1,
		step: 0.1,
		hiddenFromList: false,
		description: 'Texture Blend (needs texture)',
	},
	warpIntensity: {
		type: 'number',
		default: 1,
		min: 0.1,
		max: 3,
		step: 0.1,
		hiddenFromList: false,
		description: 'Warp Intensity',
	},
	warpSpeed: {
		type: 'number',
		default: 1,
		min: 0.1,
		max: 3,
		step: 0.1,
		hiddenFromList: false,
		description: 'Flow Speed',
	},
	colorCycle: {
		type: 'number',
		default: 0.5,
		min: 0,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Color Cycle',
	},
	bumpStrength: {
		type: 'number',
		default: 0.05,
		min: 0.01,
		max: 0.15,
		step: 0.01,
		hiddenFromList: false,
		description: 'Bump Depth',
	},
	specularPower: {
		type: 'number',
		default: 12,
		min: 4,
		max: 32,
		step: 2,
		hiddenFromList: false,
		description: 'Specular Sharpness',
	},
	responsive: {
		type: 'number',
		default: 2,
		min: 0,
		max: 10,
		step: 0.5,
		hiddenFromList: false,
		description: 'Audio Reactivity',
	},
	lightMovement: {
		type: 'number',
		default: 1,
		min: 0,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Light Movement',
	},
	timeOffsetInSeconds: {
		type: 'number',
		default: 0,
		min: 0,
		max: 86400,
		step: 0.01,
		hiddenFromList: false,
		description: 'Animation phase offset (independent of audio trim)',
		keyframable: false,
	},
} as const satisfies InteractivitySchema;
const decodeWindowSeconds = 20;
function bounded(value: number, min: number, max: number, fallback: number) {
	return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
function hasCompleteAudioWindow(audioData: MediaUtilsAudioData, offset: number, time: number) {
	const chunk = Math.floor(time / decodeWindowSeconds);
	const start = Math.max(0, (chunk - 1) * decodeWindowSeconds);
	const end = Math.min(audioData.durationInSeconds, (chunk + 2) * decodeWindowSeconds);
	return (
		Math.abs(offset - start) < 1 / audioData.sampleRate &&
		audioData.channelWaveforms[0].length >= Math.round((end - start) * audioData.sampleRate) - 2
	);
}
function usePlaybackBuffer(waiting: boolean) {
	const buffer = useBufferState();
	const sequence = useContext(Internals.SequenceContext);
	const isOffscreen = sequence?.premounting || sequence?.postmounting;
	const blocked = waiting && !isOffscreen;
	useLayoutEffect(() => {
		if (!blocked) return;
		const handle = buffer.delayPlayback();
		// EXTERNAL: the audio hooks never report a failed load, so playback must not wait forever.
		const timeout = setTimeout(() => handle.unblock(), 15000);
		return () => {
			clearTimeout(timeout);
			handle.unblock();
		};
	}, [blocked, buffer]);
}

function useVisualizerAudio(src: string, time: number, fps: number) {
	const {isRendering} = useRemotionEnvironment();
	const [duration, setDuration] = useState<number | null>(null);
	const audioFrame = Math.max(0, time) * fps;
	const result = useWindowedAudioData({
		src,
		// EXTERNAL: audioData is null while loading and past the end, so learn the duration first.
		frame: duration === null && !isRendering ? 0 : audioFrame,
		fps,
		windowInSeconds: decodeWindowSeconds,
	});
	const instanceId = useId();
	const revision = useRef(0);
	const audioData = useMemo(
		() =>
			result.audioData
				? {...result.audioData, resultId: `${instanceId}:${revision.current++}`}
				: null,
		[result.audioData, instanceId],
	);
	const complete =
		audioData === null || hasCompleteAudioWindow(audioData, result.dataOffsetInSeconds, time);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		if (complete) return;
		const handle = delayRender('Waiting for complete Chrome audio history');
		return () => continueRender(handle);
	}, [complete, delayRender, continueRender]);
	const loadedDuration = result.audioData?.durationInSeconds;
	useLayoutEffect(() => {
		if (loadedDuration !== undefined) setDuration(loadedDuration);
	}, [loadedDuration]);
	const pending = audioData === null && (duration === null || audioFrame / fps < duration);
	usePlaybackBuffer(pending || !complete);
	return {...result, audioData: complete ? audioData : null};
}
type RealFftPlan = {
	size: number;
	window: Float32Array;
	amplitudeGain: number;
	bitReversed: Uint32Array;
	cos: Float64Array;
	sin: Float64Array;
	real: Float64Array;
	imaginary: Float64Array;
};

const plans = new Map<number, RealFftPlan>();

function getPlan(size: number): RealFftPlan {
	const cached = plans.get(size);

	if (cached) {
		return cached;
	}

	const half = size / 2;
	const window = new Float32Array(size);
	let windowSum = 0;

	for (let index = 0; index < size; index++) {
		window[index] = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size);
		windowSum += window[index];
	}

	const bits = Math.log2(half);
	const bitReversed = new Uint32Array(half);

	for (let index = 0; index < half; index++) {
		let reversed = 0;

		for (let bit = 0; bit < bits; bit++) {
			reversed = (reversed << 1) | ((index >> bit) & 1);
		}

		bitReversed[index] = reversed;
	}

	const cos = new Float64Array(half);
	const sin = new Float64Array(half);

	for (let index = 0; index < half; index++) {
		cos[index] = Math.cos((2 * Math.PI * index) / size);
		sin[index] = Math.sin((2 * Math.PI * index) / size);
	}

	const plan = {
		size,
		window,
		amplitudeGain: 2 / windowSum,
		bitReversed,
		cos,
		sin,
		real: new Float64Array(half),
		imaginary: new Float64Array(half),
	};

	plans.set(size, plan);

	return plan;
}

function computeAmplitudeSpectrum({
	samples,
	center,
	size,
}: {
	samples: Float32Array;
	center: number;
	size: number;
}): Float32Array {
	if (size < 4 || (size & (size - 1)) !== 0) {
		throw new TypeError(`FFT size must be a power of two, got ${size}`);
	}

	const plan = getPlan(size);
	const {window, bitReversed, cos, sin, real, imaginary} = plan;
	const half = size / 2;
	const start = center - half;

	for (let index = 0; index < half; index++) {
		const evenIndex = start + 2 * index;
		const oddIndex = evenIndex + 1;
		const target = bitReversed[index];

		real[target] =
			evenIndex >= 0 && evenIndex < samples.length ? samples[evenIndex] * window[2 * index] : 0;

		imaginary[target] =
			oddIndex >= 0 && oddIndex < samples.length ? samples[oddIndex] * window[2 * index + 1] : 0;
	}

	for (let length = 2; length <= half; length <<= 1) {
		const halfLength = length >> 1;
		const stride = size / length;

		for (let offset = 0; offset < half; offset += length) {
			for (let index = 0; index < halfLength; index++) {
				const twiddleReal = cos[index * stride];
				const twiddleImaginary = -sin[index * stride];
				const a = offset + index;
				const b = a + halfLength;

				const productReal = twiddleReal * real[b] - twiddleImaginary * imaginary[b];

				const productImaginary = twiddleReal * imaginary[b] + twiddleImaginary * real[b];

				real[b] = real[a] - productReal;
				imaginary[b] = imaginary[a] - productImaginary;
				real[a] += productReal;
				imaginary[a] += productImaginary;
			}
		}
	}

	const amplitudes = new Float32Array(half);

	for (let bin = 0; bin < half; bin++) {
		const mirror = bin === 0 ? 0 : half - bin;
		const a = real[bin];
		const b = imaginary[bin];
		const c = real[mirror];
		const d = imaginary[mirror];
		const evenReal = (a + c) / 2;
		const evenImaginary = (b - d) / 2;
		const oddReal = (b + d) / 2;
		const oddImaginary = (c - a) / 2;

		const spectrumReal = evenReal + cos[bin] * oddReal + sin[bin] * oddImaginary;

		const spectrumImaginary = evenImaginary + cos[bin] * oddImaginary - sin[bin] * oddReal;

		amplitudes[bin] =
			Math.sqrt(spectrumReal * spectrumReal + spectrumImaginary * spectrumImaginary) *
			plan.amplitudeGain;
	}

	return amplitudes;
}

const SPECTRUM_MIN_FREQUENCY = 20;
const SPECTRUM_MAX_FREQUENCY = 22000;
const SPECTRUM_BARS_COUNT = 308;

const SLOPE_DB_PER_OCTAVE = 4.5;
const SLOPE_PIVOT_FREQUENCY = 1000;

const OUTPUT_GAIN = 3.5;
const SILENCE = 1e-9;

type BandPlan = {
	firstBin: Int32Array;
	endBin: Int32Array;
	interpolatedBin: Float64Array;
	gain: Float64Array;
};

const bandPlans = new Map<string, BandPlan>();

function spectrumPositionToFrequency(position: number): number {
	return (
		SPECTRUM_MIN_FREQUENCY * Math.pow(SPECTRUM_MAX_FREQUENCY / SPECTRUM_MIN_FREQUENCY, position)
	);
}

function getBandPlan(sampleRate: number, fftSize: number, count: number): BandPlan {
	const key = `${sampleRate}:${fftSize}:${count}`;
	const cached = bandPlans.get(key);

	if (cached) {
		return cached;
	}

	const binCount = fftSize / 2;
	const binWidth = sampleRate / fftSize;
	const nyquist = sampleRate / 2;

	const plan = {
		firstBin: new Int32Array(count),
		endBin: new Int32Array(count),
		interpolatedBin: new Float64Array(count),
		gain: new Float64Array(count),
	};

	for (let band = 0; band < count; band++) {
		const low = spectrumPositionToFrequency(band / count);
		const high = spectrumPositionToFrequency((band + 1) / count);
		const center = Math.sqrt(low * high);
		const firstBin = Math.max(1, Math.ceil(low / binWidth));
		const endBin = Math.min(binCount, Math.ceil(high / binWidth));

		plan.firstBin[band] = firstBin;
		plan.endBin[band] = endBin;
		plan.interpolatedBin[band] = endBin > firstBin ? -1 : center / binWidth;

		plan.gain[band] =
			center >= nyquist
				? 0
				: OUTPUT_GAIN *
					Math.pow(10, (SLOPE_DB_PER_OCTAVE * Math.log2(center / SLOPE_PIVOT_FREQUENCY)) / 20);
	}

	if (bandPlans.size >= 32) bandPlans.clear();
	bandPlans.set(key, plan);

	return plan;
}

function computeBars({
	amplitudes,
	sampleRate,
	fftSize,
	outputBarsCount = SPECTRUM_BARS_COUNT,
}: {
	amplitudes: ArrayLike<number>;
	sampleRate: number;
	fftSize: number;
	outputBarsCount?: number;
}): number[] {
	const bars = Array.from({length: outputBarsCount}, () => 0);

	if (amplitudes.length < fftSize / 2 || sampleRate <= 0) {
		return bars;
	}

	const plan = getBandPlan(sampleRate, fftSize, outputBarsCount);

	for (let band = 0; band < outputBarsCount; band++) {
		const gain = plan.gain[band];

		if (gain === 0) {
			continue;
		}

		const position = plan.interpolatedBin[band];
		let amplitude = 0;

		if (position >= 0) {
			const lower = Math.floor(position);

			const bin = Math.max(
				1,
				Math.min(fftSize / 2 - 2, amplitudes[lower + 1] > amplitudes[lower] ? lower + 1 : lower),
			);

			const offset = position - bin;
			const previous = Math.log(amplitudes[bin - 1] + SILENCE);
			const current = Math.log(amplitudes[bin] + SILENCE);
			const next = Math.log(amplitudes[bin + 1] + SILENCE);

			amplitude = Math.max(
				0,
				Math.exp(
					current +
						(offset * (next - previous)) / 2 +
						(offset * offset * (next - 2 * current + previous)) / 2,
				) - SILENCE,
			);
		} else {
			for (let bin = plan.firstBin[band]; bin < plan.endBin[band]; bin++) {
				amplitude = Math.max(amplitude, amplitudes[bin]);
			}
		}

		bars[band] = amplitude * gain;
	}

	return bars;
}

function spectrumBars(audioData: MediaUtilsAudioData, offset: number, time: number, count = 308) {
	if (time < 0 || time >= audioData.durationInSeconds) return Array.from({length: count}, () => 0);
	const size = 16384;
	const amplitudes = computeAmplitudeSpectrum({
		samples: audioData.channelWaveforms[0],
		center: Math.floor((time - offset) * audioData.sampleRate),
		size,
	});
	return computeBars({
		amplitudes,
		sampleRate: audioData.sampleRate,
		fftSize: size,
		outputBarsCount: count,
	});
}
const music = (() => {
	type Controls = {
		inputGainDb: number;
		responsive: number;
		impact: number;
		responseSmoothness: number;
		detail: number;
		dynamics: number;
	};
	const unit = (x: number) => Math.min(1, Math.max(0, x));
	const rate = 60;
	const contextStride = 6;
	const impulseHistory = 30;
	const size = 2048;
	const edges = [25, 60, 150, 400, 2000, 5000, 10000, 16000];
	const anchor = [-9, -9, -14, -15, -20, -23, -29];
	const silence = anchor.map(() => -120);
	const window = Float32Array.from(
		{length: size},
		(_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size),
	);
	const reversed = Uint16Array.from({length: size}, (_, i) => {
		let result = 0;
		for (let bit = 1; bit < size; bit <<= 1) result = (result << 1) | (i & bit ? 1 : 0);
		return result;
	});
	const cos = Float32Array.from({length: size / 2}, (_, i) => Math.cos((2 * Math.PI * i) / size));
	const sin = Float32Array.from({length: size / 2}, (_, i) => -Math.sin((2 * Math.PI * i) / size));
	const real = new Float32Array(size);
	const imag = new Float32Array(size);
	function accumulate(samples: Float32Array, start: number, sampleRate: number, power: number[]) {
		imag.fill(0);
		for (let i = 0; i < size; i++) real[reversed[i]] = (samples[start + i] ?? 0) * window[i];
		for (let span = 2; span <= size; span *= 2) {
			const half = span / 2;
			const stride = size / span;
			for (let block = 0; block < size; block += span) {
				for (let i = 0; i < half; i++) {
					const a = block + i;
					const b = a + half;
					const c = cos[i * stride],
						s = sin[i * stride];
					const re = real[b] * c - imag[b] * s;
					const im = real[b] * s + imag[b] * c;
					real[b] = real[a] - re;
					imag[b] = imag[a] - im;
					real[a] += re;
					imag[a] += im;
				}
			}
		}
		for (let b = 0; b < power.length; b++) {
			const lo = (edges[b] * size) / sampleRate,
				hi = (edges[b + 1] * size) / sampleRate;
			for (let i = Math.max(1, Math.round(lo)); i < Math.min(size / 2, hi + 0.5); i++) {
				const weight = Math.min(hi, i + 0.5) - Math.max(lo, i - 0.5);
				power[b] += weight * (real[i] ** 2 + imag[i] ** 2);
			}
		}
	}
	const windows = new WeakMap<Float32Array[], Map<number, number[]>>();
	function analyze(
		audio: MediaUtilsAudioData | null,
		offset: number,
		time: number,
		controls: Controls,
		defaultResponse = 1,
	) {
		const values = new Float32Array(16 + impulseHistory + 2);
		if (!audio || time < 0 || time >= audio.durationInSeconds || !controls.responsive)
			return values;
		const {channelWaveforms: channels, sampleRate} = audio;
		const cache = windows.get(channels) ?? new Map<number, number[]>();
		windows.set(channels, cache);
		const now = Math.floor(time * rate + 1e-6);
		const origin = Math.round(offset * sampleRate);
		function read(age: number) {
			if (age > now) return silence;
			const center = Math.round(((now - age) * sampleRate) / rate) - origin;
			const hit = cache.get(center);
			if (hit) return hit;
			const power = anchor.map(() => 0);
			const count = Math.min(channels.length, 2);
			for (let i = 0; i < count; i++) accumulate(channels[i], center - size / 2, sampleRate, power);
			const levels = power.map((p) => 10 * Math.log10(1e-12 + (p * 16) / (size * size * count)));
			if (cache.size >= 2048) cache.delete(cache.keys().next().value!);
			cache.set(center, levels);
			return levels;
		}
		const gain = bounded(controls.inputGainDb, -30, 30, 0);
		const smooth = bounded(controls.responseSmoothness, 0, 1, 0.5);
		const impact = bounded(controls.impact, 0, 2, 1);
		const detail = bounded(controls.detail, 0, 2, 1);
		const dynamics = bounded(controls.dynamics, 0, 1, 0.6);
		const response = bounded(controls.responsive, 0, 10, defaultResponse) / defaultResponse;
		const strength = response > 1 ? 1 + 0.7 * (1 - 1 / response) : response;
		const peaks = anchor.map((db) => db - 18);
		const past: number[][] = [];
		const contextPhase = now % contextStride;
		for (let age = contextPhase; age < 4 * rate; age += contextStride) {
			const levels = read(age);
			past.push(levels);
			const penalty = age / 45 + Math.max(0, 12 - age) + Math.max(0, age - 222);
			for (let b = 0; b < edges.length - 1; b++) peaks[b] = Math.max(peaks[b], levels[b] - penalty);
		}
		const reference = peaks.map((p, b) => anchor[b] + (p - anchor[b]) * (1 - 0.7 * dynamics));
		function level(db: number, b: number) {
			const x = unit((db + gain - reference[b] + 30) / 32);
			return x * x;
		}
		function energy(db: number[]) {
			return (
				(level(db[0], 0) +
					level(db[1], 1) +
					level(db[2], 2) +
					2 * level(db[3], 3) +
					level(db[4], 4) +
					level(db[5], 5)) /
				7
			);
		}
		const envelope = anchor.map(() => 0);
		const release = [18, 12, 14, 12, 7, 5, 5];
		let kick = 0,
			percussion = 0,
			change = 0,
			drop = 0,
			pressure = 0;
		for (let age = 42; age >= 0; age--) {
			const db = read(age),
				prev = read(age + 3),
				before = read(age + 5);
			let low = 0,
				top = 0,
				flux = 0;
			for (let b = 0; b < 7; b++) {
				const current = level(db[b], b);
				const rise = unit((db[b] - Math.max(prev[b], before[b]) - 2) / 11) * Math.sqrt(current);
				if (b < 2) low = Math.max(low, rise);
				if (b >= 4) top = Math.max(top, rise);
				flux += rise;
				const delta = current - envelope[b];
				envelope[b] +=
					delta *
					(delta > 0 ? 1 / (1 + smooth * (b < 4 ? 3 : 1)) : 1 / (release[b] * (0.32 + smooth)));
			}
			kick = Math.max(low, kick * (0.68 + 0.2 * smooth));
			percussion = Math.max(top, percussion * (0.55 + 0.23 * smooth));
			change = Math.max(unit(flux / 3), change * 0.82);
			pressure += (Math.max(envelope[0], envelope[1]) - pressure) * 0.09;
			if (age <= impulseHistory && age % 2 === 0) {
				values[16 + age] = kick * impact * strength;
				values[17 + age] = percussion * impact * strength;
			}
			if (low > 0.25 && now - age > rate) {
				const start = Math.ceil((age - contextPhase) / contextStride) + 2;
				let baseline = 0;
				for (let i = 0; i < 10; i++) baseline += energy(past[start + i]) / 10;
				drop = Math.max(
					drop,
					low *
						unit((energy(db) - baseline - 0.16) * 3) *
						Math.exp(-age / 19) *
						unit((42 - age) / 8),
				);
			}
		}
		let recent = 0,
			earlier = 0;
		for (let i = 0; i < past.length; i++) {
			const phase = (i * contextStride + contextPhase) / rate;
			const loudness = energy(past[i]);
			if (phase < 1) recent += (loudness * (1 - Math.cos(2 * Math.PI * phase))) / 10;
			else earlier += (loudness * (1 - Math.cos((2 * Math.PI * (phase - 1)) / 3))) / 30;
		}
		const [sub, bass, warmth, mid, presence, high, air] = envelope;
		const body = Math.max(bass, 0.78 * sub);
		const tone = Math.max(mid, 0.72 * warmth, 0.55 * presence);
		const treble = Math.max(high, 0.75 * air, 0.6 * presence) * detail;
		values.set(
			[
				body,
				tone,
				treble,
				sub,
				warmth,
				presence,
				air * detail,
				unit(1.55 * recent),
				kick * impact,
				percussion * impact,
				drop * impact,
				unit((recent - earlier) * 3) * (1 - drop),
				Math.max(high, air) * detail,
				unit((presence + high + air) / 3),
				change,
				pressure,
			].map((v) => v * strength),
		);
		return values;
	}
	const glsl = `
uniform vec4 iMusic[12];
#define iLowFreq iMusic[0].x
#define iMidFreq iMusic[0].y
#define iHighFreq iMusic[0].z
#define iSub iMusic[0].w
#define iWarmth iMusic[1].x
#define iPresence iMusic[1].y
#define iAir iMusic[1].z
#define iEnergy iMusic[1].w
#define iKick iMusic[2].x
#define iPercussion iMusic[2].y
#define iDrop iMusic[2].z
#define iBuild iMusic[2].w
#define iShimmer iMusic[3].x
#define iBrightness iMusic[3].y
#define iChange iMusic[3].z
#define iPressure iMusic[3].w
vec2 impulseAt(int n) {
  vec4 pair = iMusic[4 + n / 2];
  return n % 2 == 0 ? pair.xy : pair.zw;
}
vec2 impulse(float seconds) {
  float t = clamp(seconds * 30.0, 0.0, 15.0);
  int n = int(t);
  return mix(impulseAt(n), impulseAt(min(15, n+1)), fract(t));
}
`;
	return {analyze, glsl};
})();

const silentAudio: MediaUtilsAudioData = {
	channelWaveforms: [new Float32Array(1)],
	sampleRate: 44100,
	durationInSeconds: 0,
	numberOfChannels: 1,
	resultId: 'banger-elements-silence',
	isRemote: false,
};

function geometry() {
	const vertices: number[] = [];
	const vertex = (x: number, y: number) => {
		const u = x / 32,
			v = y / 32,
			longitude = u * Math.PI * 2,
			latitude = v * Math.PI,
			pole = y === 0 ? 1 / 64 : y === 32 ? -1 / 64 : 0;
		vertices.push(
			-100 * Math.cos(longitude) * Math.sin(latitude),
			100 * Math.cos(latitude),
			100 * Math.sin(longitude) * Math.sin(latitude),
			u + pole,
			1 - v,
		);
	};
	for (let y = 0; y < 32; y++)
		for (let x = 0; x < 32; x++) {
			if (y > 0) {
				vertex(x + 1, y);
				vertex(x, y);
				vertex(x + 1, y + 1);
			}
			if (y < 31) {
				vertex(x, y);
				vertex(x, y + 1);
				vertex(x + 1, y + 1);
			}
		}
	return new Float32Array(vertices);
}
const vertexShader = `#version 300 es
precision highp float;
in vec3 position;
in vec2 uv;
out vec2 vUv;
uniform float iAspect;
void main() { vUv=uv; float c=cos(1.6), s=sin(1.6); vec3 p=vec3(c*position.x+s*position.z,position.y,-s*position.x+c*position.z-5.0); float f=1.0/tan(radians(75.0)*0.5); gl_Position=vec4(p.x*f/iAspect,p.y*f,-(1000.0+0.1)/(1000.0-0.1)*p.z-2.0*1000.0*0.1/(1000.0-0.1),-p.z); }`;

const fragmentShader = `#version 300 es
precision highp float;
precision highp int;

uniform float iGlobalTime;
uniform sampler2D iSoundTexture;
uniform sampler2D iTexture;
uniform float iTextureExists;

${music.glsl}

uniform vec3 iColor1;
uniform vec3 iColor2;
uniform vec3 iColor3;
uniform float iWarpIntensity;
uniform float iWarpSpeed;
uniform float iBumpStrength;
uniform float iSpecularPower;
uniform float iResponsive;
uniform float iLightMovement;
uniform float iTextureScale;
uniform float iTextureBlend;
uniform float iColorCycle;

in vec2 vUv;
out vec4 outColor;

vec2 iResolution = vec2(1920.0, 1080.0);

vec2 flowingWarp(vec2 coord) {
  vec2 p = (coord + 3.0) * 4.0;
  float t = iGlobalTime * iWarpSpeed * 0.5;

  for (int i = 0; i < 3; i++) {
    p += cos(p.yx * 3.0 + vec2(t, 1.57)) / 3.0;
    p += sin(p.yx + t + vec2(1.57, 0.0)) / 2.0;
    p *= 1.3;
  }

  p += sin(p.yx * 19.0 + vec2(t, -t)) * (0.0015 + 0.0025 * iShimmer);

  return mod(p, 2.0) - 1.0;
}

float surfaceHeight(vec2 coord) {
  return length(flowingWarp(coord)) * 0.7071;
}

vec3 calculateNormal(vec2 coord, float bumpScale) {
  vec2 eps = vec2(4.0 / iResolution.y, 0.0);

  float center = surfaceHeight(coord);
  float dx = surfaceHeight(coord - eps.xy);
  float dy = surfaceHeight(coord - eps.yx);

  float gradX = (dx - center) / eps.x;
  float gradY = (dy - center) / eps.x;

  vec3 normal = vec3(0.0, 0.0, -1.0);
  normal = normalize(normal + vec3(gradX, gradY, 0.0) * bumpScale);

  return normal;
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 spectrumReflection(vec3 reflectDir, float time) {
  float angle = atan(reflectDir.y, reflectDir.x);
  float normalizedAngle = (angle + 3.14159) / 6.28318;

  float flow = time * 0.08;

  vec3 reflection = vec3(0.0);

  for (float i = 0.0; i < 8.0; i++) {
    float bandOffset = i / 8.0;
    float sampleX = fract(normalizedAngle + bandOffset + flow);

    float amplitude = texture(iSoundTexture, vec2(sampleX, 0.5)).r * iResponsive * 1.2;

    vec3 bandColor = hsv2rgb(vec3(sampleX, 0.5, 0.9));
    bandColor = mix(bandColor, mix(iColor1, iColor2, sampleX), 0.7);

    float bandWidth = 0.06 + amplitude * 0.03;
    float bandMask = smoothstep(bandWidth, 0.0, abs(fract(normalizedAngle * 8.0) - 0.5));

    reflection += bandColor * amplitude * bandMask * 0.2;
  }

  return reflection;
}

float spectrumRipple(vec2 coord, float time) {
  float ripple = 0.0;

  for (float i = 0.0; i < 4.0; i++) {
    float angle = i / 4.0 * 6.28318;
    vec2 offset = vec2(cos(angle), sin(angle)) * 0.25;

    float sampleX = fract(length(coord + offset) * 0.15 + time * 0.03 + i / 4.0);
    float amplitude = texture(iSoundTexture, vec2(sampleX, 0.5)).r * iResponsive;

    float dist = length(coord - offset * 1.5);
    float wave = sin(dist * 8.0 - time * 2.0 - amplitude * 3.0);
    ripple += wave * amplitude * 0.025;
  }

  return ripple;
}

vec3 spectrumMetalColor(vec2 coord, float time) {
  float sampleX = fract(coord.x * 0.4 + 0.5 + time * 0.015);
  float sampleY = fract(coord.y * 0.25 + time * 0.02);

  float ampX = texture(iSoundTexture, vec2(sampleX, 0.5)).r * iResponsive;
  float ampY = texture(iSoundTexture, vec2(sampleY, 0.5)).r * iResponsive;

  float hue = fract(sampleX + ampX * 0.2);
  float sat = 0.4 + ampY * 0.25;
  float val = 0.6 + (ampX + ampY) * 0.2;

  vec3 spectrumColor = hsv2rgb(vec3(hue, sat, val));

  spectrumColor = mix(spectrumColor, iColor1, 0.4 + ampX * 0.2);
  spectrumColor = mix(spectrumColor, iColor3, ampY * 0.2);

  return spectrumColor * (ampX + ampY) * 0.3;
}

vec3 metallicBlend(vec2 coord, float height, float colorShift, float bass, float mids, float highs) {
  vec2 warped = flowingWarp(coord);

  float angle = atan(warped.y, warped.x) + colorShift;

  angle += bass * 0.38;

  float blend1 = max(0.0, sin(angle));
  float blend2 = max(0.0, sin(angle + 2.094));
  float blend3 = max(0.0, sin(angle + 4.188));
  float total = blend1 + blend2 + blend3 + 0.001;

  vec3 metal = (iColor1 * blend1 + iColor2 * blend2 + iColor3 * blend3) / total;

  vec3 hsv = rgb2hsv(metal);

  hsv.x = fract(hsv.x + mids * iColorCycle * 0.06);

  hsv.y = clamp(hsv.y + highs * 0.3, 0.0, 1.0);
  hsv.z = clamp(hsv.z + highs * 0.15, 0.0, 1.0);

  hsv.x = fract(hsv.x - bass * 0.05);

  metal = hsv2rgb(hsv);

  metal *= height * 0.7 + 0.3;

  return metal;
}

vec3 sampleTexture(vec2 coord, vec2 warpOffset) {
  vec2 texCoord = coord * iTextureScale + warpOffset * 0.125;
  vec3 texColor = texture(iTexture, texCoord).rgb;
  texColor *= texColor;
  texColor = smoothstep(0.05, 0.75, pow(texColor, vec3(0.75, 0.8, 0.85)));
  return texColor;
}

void main() {
  vec2 fragCoord = vUv * iResolution;
  vec2 uv = (fragCoord - iResolution.xy * 0.5) / iResolution.y;

  float t = iGlobalTime;

  float bass = iLowFreq;
  float mids = iMidFreq;
  float highs = iHighFreq;

  vec2 center = vec2(0.13 * sin(t * 0.43), 0.09 * cos(t * 0.38));
  vec2 radial = uv - center;
  float radius = length(radial);
  float delay = min(0.38, radius * 0.46);
  float dent = impulse(delay).x - 0.64 * impulse(delay + 0.11).x;
  float slope = dent * exp(-1.6 * radius);
  vec2 bend = radial / max(radius, 0.08) * slope;
  vec3 surfacePos = vec3((uv + 0.055 * bend) * iWarpIntensity, -0.07 * slope);
  surfacePos.xy += vec2(sin(uv.y * 4.0 + t), cos(uv.x * 4.0 - t)) * 0.035 * iSub;

  vec3 viewDir = normalize(vec3(uv, 1.0));

  float lightOrbit = t * 0.8 * iLightMovement + 0.34 * mids;
  vec3 lightPos = vec3(cos(lightOrbit) * 0.5, sin(lightOrbit) * 0.2, -1.0);

  float ripple = spectrumRipple(surfacePos.xy, t);
  surfacePos.z += ripple;

  float bumpScale = iBumpStrength * (1.0 + 0.23 * iPressure + 0.12 * iEnergy);
  vec3 normal = calculateNormal(surfacePos.xy, bumpScale);
  vec2 rippleEps = vec2(0.01, 0.0);
  float rippleDx = spectrumRipple(surfacePos.xy + rippleEps.xy, t) - ripple;
  float rippleDy = spectrumRipple(surfacePos.xy + rippleEps.yx, t) - ripple;
  normal = normalize(normal + vec3(vec2(rippleDx, rippleDy) * 6.0 + 0.55 * bend, 0.0));

  vec3 lightDir = lightPos - surfacePos;
  float lightDist = max(length(lightDir), 0.0001);
  lightDir /= lightDist;

  float atten = 1.0 / (1.0 + lightDist * lightDist * 0.15);

  float height = surfaceHeight(surfacePos.xy);
  atten *= height * 0.9 + 0.1;

  float diff = max(dot(normal, lightDir), 0.0);
  diff = pow(diff, 4.0) * 0.66 + pow(diff, 8.0) * 0.34;

  float specPower = iSpecularPower;
  float spec = pow(max(dot(reflect(-lightDir, normal), -viewDir), 0.0), specPower);

  spec *= 1.0 + highs * 0.42;

  float colorShift = t * iColorCycle * 0.2 + mids * 0.22;

  vec3 proceduralColor = metallicBlend(surfacePos.xy, height, colorShift, bass, mids, highs);
  vec3 metalColor = proceduralColor;

  if (iTextureExists > 0.5) {
    vec2 warpOffset = flowingWarp(surfacePos.xy);
    vec3 texColor = sampleTexture(surfacePos.xy, warpOffset);
    metalColor = mix(proceduralColor, texColor, iTextureBlend);
  }

  vec3 warmLight = vec3(1.0, 0.97, 0.92);
  warmLight = mix(warmLight, vec3(1.0, 0.8, 0.6), bass * 0.5);
  warmLight = mix(warmLight, vec3(0.9, 0.95, 1.0), highs * 0.3);

  vec3 specColor = mix(vec3(1.0, 0.92, 0.82), vec3(0.78, 0.9, 1.0), iBrightness * 0.5);

  vec3 result = (metalColor * (diff * warmLight * 2.0 + 0.5) + specColor * spec * 2.0) * atten;

  vec3 reflectDir = reflect(viewDir, normal);
  vec3 specReflect = spectrumReflection(reflectDir, t);
  float fresnel = pow(1.0 - max(dot(-viewDir, normal), 0.0), 3.0);
  result += specReflect * fresnel * 1.0;

  vec3 specMetalCol = spectrumMetalColor(surfacePos.xy, t);
  result += specMetalCol * (1.0 - fresnel) * 0.3;

  vec3 envColor = vec3(0.25, 0.5, 1.0);
  envColor = mix(envColor, vec3(1.0, 0.3, 0.5), bass * 0.4);
  result += result * pow(fresnel, 4.0) * envColor * 1.5;

  float strip = exp(-28.0 * abs(reflectDir.y + 0.3 * reflectDir.x - 0.28 * iWarmth));
  result += specColor * strip * (0.08 + 0.6 * iPercussion + 0.32 * iDrop);
  result = max(result, vec3(0.0));
  result = sqrt(result / (1.0 + 0.68 * result));


  outColor = vec4(result, 1.0);
}
`;
const colorCache = new Map<string, number[]>();
let colorParser: CanvasRenderingContext2D | null = null;
function linearColor(color: string) {
	const cached = colorCache.get(color);
	if (cached) return cached;
	let bytes: number[];
	const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color)?.[1];
	if (hex) {
		const expanded =
			hex.length === 3 ? [...hex].map((character) => character + character).join('') : hex;
		bytes = [0, 2, 4].map((index) => parseInt(expanded.slice(index, index + 2), 16));
	} else {
		if (!CSS.supports('color', color)) throw new Error(`Invalid Chrome color: ${color}`);
		if (!colorParser) {
			const canvas = document.createElement('canvas');
			canvas.width = 1;
			canvas.height = 1;
			colorParser = canvas.getContext('2d', {willReadFrequently: true})!;
		}
		colorParser.clearRect(0, 0, 1, 1);
		colorParser.fillStyle = color;
		colorParser.fillRect(0, 0, 1, 1);
		bytes = Array.from(colorParser.getImageData(0, 0, 1, 1).data).slice(0, 3);
	}
	const result = bytes.map((byte) => {
		const value = byte / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	if (colorCache.size >= 64) colorCache.clear();
	colorCache.set(color, result);
	return result;
}

type ChromeFrame = Required<ChromeOptions> & {
	readonly time: number;
	readonly signals: Float32Array;
	readonly bars: number[];
};
type ChromeState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly vertexCount: number;
	readonly audioTexture: WebGLTexture;
	readonly imageTexture: WebGLTexture | null;
	imageLoaded: boolean;
	readonly uniforms: Record<string, WebGLUniformLocation | null>;
};
function setupChrome(canvas: HTMLCanvasElement): ChromeState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: true,
	});
	if (!gl)
		throw new Error(
			'Chrome requires WebGL2. Enable browser graphics acceleration and reload Studio.',
		);
	const program = gl.createProgram();
	if (!program) throw new Error('Chrome could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	let audioTexture: WebGLTexture | null = null;
	let imageTexture: WebGLTexture | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, vertexShader],
			[gl.FRAGMENT_SHADER, fragmentShader],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Chrome could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
				throw new Error(`Chrome shader compilation failed: ${gl.getShaderInfoLog(shader)}`);
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS))
			throw new Error(`Chrome shader linking failed: ${gl.getProgramInfoLog(program)}`);
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Chrome could not create a vertex buffer.');
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		const data = geometry();
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
		for (const [name, size, offset] of [
			['position', 3, 0],
			['uv', 2, 12],
		] as const) {
			const attribute = gl.getAttribLocation(program, name);
			gl.enableVertexAttribArray(attribute);
			gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 20, offset);
		}

		audioTexture = gl.createTexture();
		if (!audioTexture) throw new Error('Chrome could not create an audio texture.');
		imageTexture = gl.createTexture();
		if (!imageTexture) throw new Error('Chrome could not create an image texture.');
		for (const [texture, wrap] of [
			[audioTexture, gl.CLAMP_TO_EDGE],
			[imageTexture, gl.MIRRORED_REPEAT],
		] as const) {
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA,
				1,
				1,
				0,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				new Uint8Array([0, 0, 0, 255]),
			);
		}
		return {
			audioTexture,
			imageTexture,
			imageLoaded: false,
			gl,
			program,
			buffer,
			vertexCount: data.length / 5,
			uniforms: Object.fromEntries(
				[
					'iGlobalTime',
					'iMusic',
					'iAspect',
					'iSoundTexture',
					'iColor1',
					'iColor2',
					'iColor3',
					'iTextureScale',
					'iTextureBlend',
					'iWarpIntensity',
					'iWarpSpeed',
					'iColorCycle',
					'iBumpStrength',
					'iSpecularPower',
					'iResponsive',
					'iLightMovement',
					'iTexture',
					'iTextureExists',
				].map((name) => [name, gl.getUniformLocation(program, name)]),
			),
		};
	} catch (error) {
		gl.deleteTexture(audioTexture);
		gl.deleteTexture(imageTexture);
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}
function drawChrome(state: ChromeState, frame: ChromeFrame) {
	const {gl, program, uniforms} = state;
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.iAspect, frame.width / frame.height);
	gl.uniform1f(uniforms.iGlobalTime, frame.time);
	const gain = 10 ** (bounded(frame.inputGainDb, -30, 30, 0) / 20);
	gl.uniform4fv(uniforms.iMusic, frame.signals);
	gl.uniform3fv(uniforms.iColor1, linearColor(frame.color1));
	gl.uniform3fv(uniforms.iColor2, linearColor(frame.color2));
	gl.uniform3fv(uniforms.iColor3, linearColor(frame.color3));
	gl.uniform1f(uniforms.iTextureScale, bounded(frame.textureScale, 0.5, 10, 1));
	gl.uniform1f(uniforms.iTextureBlend, bounded(frame.textureBlend, 0, 1, 0.5));
	gl.uniform1f(uniforms.iWarpIntensity, bounded(frame.warpIntensity, 0.1, 3, 1));
	gl.uniform1f(uniforms.iWarpSpeed, bounded(frame.warpSpeed, 0.1, 3, 1));
	gl.uniform1f(uniforms.iColorCycle, bounded(frame.colorCycle, 0, 2, 0.5));
	gl.uniform1f(uniforms.iBumpStrength, bounded(frame.bumpStrength, 0.01, 0.15, 0.05));
	gl.uniform1f(uniforms.iSpecularPower, bounded(frame.specularPower, 4, 32, 12));
	gl.uniform1f(uniforms.iResponsive, bounded(frame.responsive, 0, 10, 2));
	gl.uniform1f(uniforms.iLightMovement, bounded(frame.lightMovement, 0, 2, 1));
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, state.audioTexture);
	const data = new Uint8Array(frame.bars.length * 4);
	for (let i = 0; i < frame.bars.length; i++) {
		data[i * 4] = Math.round(Math.min(1, Math.max(0, frame.bars[i] * gain)) * 255);
		data[i * 4 + 3] = 255;
	}
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.RGBA,
		frame.bars.length,
		1,
		0,
		gl.RGBA,
		gl.UNSIGNED_BYTE,
		data,
	);
	gl.uniform1i(uniforms.iSoundTexture, 0);
	gl.activeTexture(gl.TEXTURE1);
	gl.bindTexture(gl.TEXTURE_2D, state.imageTexture);
	gl.uniform1i(uniforms.iTexture, 1);
	gl.uniform1f(uniforms.iTextureExists, Number(state.imageLoaded));
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.cullFace(gl.FRONT);
	gl.drawArrays(gl.TRIANGLES, 0, state.vertexCount);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error('Chrome WebGL draw failed: ' + error);
}
function cleanupChrome({gl, program, buffer, audioTexture, imageTexture}: ChromeState) {
	gl.deleteTexture(audioTexture);
	gl.deleteTexture(imageTexture);
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}
function ChromeCanvas(frame: ChromeFrame) {
	const latestFrame = useRef(frame);
	latestFrame.current = frame;
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<ChromeState | null>(null);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupChrome(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Chrome WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			if (!current) return;
			cleanupChrome(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, []);

	useLayoutEffect(() => {
		const current = state.current;
		if (!current) return;
		current.imageLoaded = false;
		if (!frame.textureSrc) return;
		const handle = delayRender('Loading Chrome texture');
		const image = new Image();
		image.crossOrigin = 'anonymous';
		let active = true;
		image.onload = () => {
			if (!active) return;
			try {
				const {gl} = current;
				gl.activeTexture(gl.TEXTURE1);
				gl.bindTexture(gl.TEXTURE_2D, current.imageTexture);
				gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
				gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
				current.imageLoaded = true;
				drawChrome(current, latestFrame.current);
			} catch (error) {
				cancelRender(error);
			} finally {
				continueRender(handle);
			}
		};
		image.onerror = () => {
			if (active) {
				continueRender(handle);
				cancelRender(new Error('Chrome could not load texture: ' + latestFrame.current.textureSrc));
			}
		};
		image.src = frame.textureSrc;
		return () => {
			active = false;
			image.onload = null;
			image.onerror = null;
			continueRender(handle);
		};
	}, [frame.textureSrc, delayRender, continueRender]);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Chrome');
		try {
			drawChrome(state.current, frame);
		} catch (error) {
			cancelRender(error);
		} finally {
			continueRender(handle);
		}
	}, [frame, delayRender, continueRender]);
	return (
		<canvas
			ref={canvasRef}
			width={frame.width}
			height={frame.height}
			style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
		/>
	);
}
type AudioLayerProps = {
	readonly src: string;
	readonly enabled: boolean;
	readonly offsetFrames: number;
	readonly onShift: (frames: number) => void;
	readonly name?: string;
	readonly from?: number;
	readonly trimBefore?: number;
	readonly durationInFrames?: number;
	readonly hidden?: boolean;
};

const AudioLayer = Interactive.withSchema({
	componentName: '<Audio>',
	schema: {
		durationInFrames: Interactive.baseSchema.durationInFrames,
		from: Interactive.baseSchema.from,
		trimBefore: Interactive.baseSchema.trimBefore,
		hidden: Interactive.baseSchema.hidden,
	},
	supportsEffects: false,
	Component: ({
		src,
		enabled,
		offsetFrames,
		onShift,
		from = 0,
		trimBefore = 0,
		...layer
	}: AudioLayerProps) => {
		const shift = trimBefore - from;
		useLayoutEffect(() => {
			onShift(shift);
			return () => onShift(0);
		}, [onShift, shift]);
		return enabled ? (
			<Sequence
				layout="none"
				showInTimeline={false}
				from={-offsetFrames}
				durationInFrames={Number.MAX_SAFE_INTEGER}
			>
				<Audio {...layer} src={src} from={from} trimBefore={trimBefore} />
			</Sequence>
		) : null;
	},
});

const ChromeContent: React.FC<Required<ChromeOptions> & {width: number; height: number}> = (
	props,
) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const offsetFrames = Math.round(bounded(props.audioOffsetInSeconds, 0, 86400, 0) * fps);
	const [audioShift, setAudioShift] = useState(0);
	const sourceTime = (frame + offsetFrames + audioShift) / fps;
	const time = frame / fps + bounded(props.timeOffsetInSeconds, 0, 86400, 0);
	const {audioData, dataOffsetInSeconds} = useVisualizerAudio(props.audioSrc, sourceTime, fps);
	const signals = music.analyze(audioData, dataOffsetInSeconds, sourceTime, props, 2);
	const bars = spectrumBars(audioData ?? silentAudio, dataOffsetInSeconds, sourceTime);
	return (
		<>
			<AudioLayer
				name="Audio"
				src={props.audioSrc}
				enabled={props.playAudio}
				offsetFrames={offsetFrames}
				onShift={setAudioShift}
			/>
			<ChromeCanvas {...props} time={time} signals={signals} bars={bars} />
		</>
	);
};

const ChromeInner: React.FC<ChromeProps> = ({
	audioSrc = chromeSchema.audioSrc.default,
	audioOffsetInSeconds = chromeSchema.audioOffsetInSeconds.default,
	playAudio = chromeSchema.playAudio.default,
	impact = chromeSchema.impact.default,
	responseSmoothness = chromeSchema.responseSmoothness.default,
	detail = chromeSchema.detail.default,
	dynamics = chromeSchema.dynamics.default,
	inputGainDb = chromeSchema.inputGainDb.default,
	color1 = chromeSchema.color1.default,
	color2 = chromeSchema.color2.default,
	color3 = chromeSchema.color3.default,
	textureSrc = chromeSchema.textureSrc.default,
	textureScale = chromeSchema.textureScale.default,
	textureBlend = chromeSchema.textureBlend.default,
	warpIntensity = chromeSchema.warpIntensity.default,
	warpSpeed = chromeSchema.warpSpeed.default,
	colorCycle = chromeSchema.colorCycle.default,
	bumpStrength = chromeSchema.bumpStrength.default,
	specularPower = chromeSchema.specularPower.default,
	responsive = chromeSchema.responsive.default,
	lightMovement = chromeSchema.lightMovement.default,
	timeOffsetInSeconds = chromeSchema.timeOffsetInSeconds.default,
}) => {
	const {width, height} = useVideoConfig();
	const drawingWidth = Math.round(bounded(width, 16, 3840, 1280)),
		drawingHeight = Math.round(bounded(height, 16, 3840, 720));
	return (
		<div
			style={{
				position: 'relative',
				boxSizing: 'border-box',
				width: drawingWidth,
				height: drawingHeight,
				overflow: 'hidden',
			}}
		>
			<ChromeContent
				key={audioSrc}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				impact={impact}
				responseSmoothness={responseSmoothness}
				detail={detail}
				dynamics={dynamics}
				inputGainDb={inputGainDb}
				color1={color1}
				color2={color2}
				color3={color3}
				textureSrc={textureSrc}
				textureScale={textureScale}
				textureBlend={textureBlend}
				warpIntensity={warpIntensity}
				warpSpeed={warpSpeed}
				colorCycle={colorCycle}
				bumpStrength={bumpStrength}
				specularPower={specularPower}
				responsive={responsive}
				lightMovement={lightMovement}
				timeOffsetInSeconds={timeOffsetInSeconds}
				width={drawingWidth}
				height={drawingHeight}
			/>
		</div>
	);
};
export const Chrome = Interactive.create({
	Component: ChromeInner,
	layout: 'absolute-fill',
	componentName: '<Chrome>',
	schema: chromeSchema,
});
