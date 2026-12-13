import {Audio} from '@remotion/media';
import {useWindowedAudioData, type MediaUtilsAudioData} from '@remotion/media-utils';
import React, {useRef, useId, useMemo, useLayoutEffect, useContext, useState} from 'react';
import {
	Interactive,
	Sequence,
	useCurrentFrame,
	useVideoConfig,
	useDelayRender,
	cancelRender,
	Internals,
	useBufferState,
	useRemotionEnvironment,
	type InteractivitySchema,
} from 'remotion';

type RailOptions = {
	readonly width?: number;
	readonly height?: number;
	readonly audioSrc?: string;
	readonly audioOffsetInSeconds?: number;
	readonly playAudio?: boolean;
	readonly inputGainDb?: number;
	readonly responsive?: number;
	readonly impact?: number;
	readonly responseSmoothness?: number;
	readonly detail?: number;
	readonly dynamics?: number;
	readonly startColor?: string;
	readonly endColor?: string;
	readonly textureSrc?: string;
	readonly textureScale?: number;
	readonly textureSize?: number;
	readonly textureRounded?: number;
	readonly sunPosition?: number;
	readonly sunSize?: number;
	readonly volume?: number;
	readonly sides?: number;
	readonly waves?: number;
	readonly intensity?: number;
	readonly stroke?: number;
	readonly tintColor?: string;
	readonly tint?: number;
	readonly timeOffsetInSeconds?: number;
};

type RailProps = Omit<RailOptions, 'width' | 'height'>;

const railSchema = {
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

	responsive: {
		type: 'number',
		default: 1,
		min: 0,
		max: 3,
		step: 0.1,
		description: 'Audio reactivity',
		hiddenFromList: false,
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
	startColor: {type: 'color', default: '#877d87', description: 'Theme'},
	endColor: {type: 'color', default: '#c800ff', description: 'Sky Color'},
	textureSrc: {
		type: 'asset',
		assetType: 'image',
		default: '',
		description: 'Flying object',
		keyframable: false,
	},
	textureScale: {
		type: 'number',
		default: 15.0,
		description: 'Flying object inner scale',
		min: 0.5,
		max: 20.0,
		step: 0.5,
		hiddenFromList: false,
	},
	textureSize: {
		type: 'number',
		default: 0.15,
		description: 'Flying object size',
		min: 0.1,
		max: 0.4,
		step: 0.025,
		hiddenFromList: false,
	},
	textureRounded: {
		type: 'number',
		default: 0.0,
		description: 'Flying object rounded',
		min: 0.0,
		max: 0.5,
		step: 0.05,
		hiddenFromList: false,
	},
	sunPosition: {
		type: 'number',
		default: 0.02,
		description: 'Sun position',
		min: 0.0,
		max: 0.5,
		step: 0.01,
		hiddenFromList: false,
	},
	sunSize: {
		type: 'number',
		default: 0.0,
		description: 'Sun size',
		min: -4.0,
		max: 2.0,
		step: 0.25,
		hiddenFromList: false,
	},
	volume: {
		type: 'number',
		default: 0.25,
		description: 'Volume',
		min: 0.1,
		max: 0.5,
		step: 0.01,
		hiddenFromList: false,
	},
	sides: {
		type: 'number',
		default: 35.0,
		description: 'Sides',
		min: 1.0,
		max: 50.0,
		step: 0.5,
		hiddenFromList: false,
	},
	waves: {
		type: 'number',
		default: 0.15,
		description: 'Waves',
		min: 0.0,
		max: 0.35,
		step: 0.01,
		hiddenFromList: false,
	},
	intensity: {
		type: 'number',
		default: 20.0,
		description: 'Intensity',
		min: 1.0,
		max: 50.0,
		step: 0.5,
		hiddenFromList: false,
	},
	stroke: {
		type: 'number',
		default: 0.001,
		description: 'Stroke',
		min: 0.001,
		max: 0.005,
		step: 0.0001,
		hiddenFromList: false,
	},
	timeOffsetInSeconds: {
		type: 'number',
		default: 0,
		min: 0,
		max: 86400,
		step: 0.01,
		description: 'Animation phase offset in seconds (independent of audio trim)',
		hiddenFromList: false,
		keyframable: false,
	},
	tintColor: {type: 'color', default: '#9333ea', description: 'Tint color'},
	tint: {
		type: 'number',
		default: 0,
		min: 0,
		max: 1,
		step: 0.01,
		description: 'Tint amount (0 keeps the original colors)',
		hiddenFromList: false,
	},
} as const satisfies InteractivitySchema;

const decodeWindowSeconds = 20;

function hasCompleteAudioWindow(audioData: MediaUtilsAudioData, offset: number, time: number) {
	const chunk = Math.floor(time / decodeWindowSeconds);
	const expectedStart = Math.max(0, (chunk - 1) * decodeWindowSeconds);
	const expectedEnd = Math.min(audioData.durationInSeconds, (chunk + 2) * decodeWindowSeconds);
	return (
		Math.abs(offset - expectedStart) < 1 / audioData.sampleRate &&
		audioData.channelWaveforms[0].length >=
			Math.round((expectedEnd - expectedStart) * audioData.sampleRate) - 2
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
				? {
						...result.audioData,
						resultId: `${instanceId}:${revision.current++}`,
					}
				: null,
		[result.audioData, instanceId],
	);

	const complete =
		audioData === null || hasCompleteAudioWindow(audioData, result.dataOffsetInSeconds, time);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		if (complete) return;
		const handle = delayRender('Waiting for complete visualizer audio history');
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

function bounded(value: number, min: number, max: number, fallback: number) {
	return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function railTiming(
	frame: number,
	fps: number,
	audioOffset: number,
	timeOffset: number,
	audioShift: number,
) {
	const offsetFrames = Math.round(bounded(audioOffset, 0, 86400, 0) * fps);
	return {
		offsetFrames,
		sourceTime: (frame + offsetFrames + audioShift) / fps,
		time: frame / fps + bounded(timeOffset, 0, 86400, 0),
	};
}

function railGeometry() {
	const vertices: number[] = [];
	const vertex = (x: number, y: number) => {
		const u = x / 32;
		const v = y / 32;
		const longitude = u * Math.PI * 2;
		const latitude = v * Math.PI;
		const poleOffset = y === 0 ? 1 / 64 : y === 32 ? -1 / 64 : 0;
		vertices.push(
			-100 * Math.cos(longitude) * Math.sin(latitude),
			100 * Math.cos(latitude),
			100 * Math.sin(longitude) * Math.sin(latitude),
			u + poleOffset,
			1 - v,
		);
	};
	for (let y = 0; y < 32; y++) {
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
	}
	return new Float32Array(vertices);
}

const vertexShader = `#version 300 es
precision highp float;
in vec3 position;
in vec2 uv;
out vec2 vUv;
uniform float iAspect;
void main() {
 vUv = uv;
 float c = cos(1.6);
 float s = sin(1.6);
 vec3 p = vec3(c * position.x + s * position.z, position.y,
  -s * position.x + c * position.z - 5.0);
 float f = 1.0 / tan(radians(75.0) * 0.5);
 gl_Position = vec4(p.x * f / iAspect, p.y * f,
  -(1000.0 + 0.1) / (1000.0 - 0.1) * p.z - 2.0 * 1000.0 * 0.1 / (1000.0 - 0.1), -p.z);
}`;

type RailFrame = Pick<
	Required<RailOptions>,
	| 'width'
	| 'height'
	| 'startColor'
	| 'endColor'
	| 'textureSrc'
	| 'textureScale'
	| 'textureSize'
	| 'textureRounded'
	| 'sunPosition'
	| 'sunSize'
	| 'volume'
	| 'sides'
	| 'waves'
	| 'intensity'
	| 'stroke'
	| 'tintColor'
	| 'tint'
> & {readonly time: number; readonly signals: Float32Array};

type RailState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly texture: WebGLTexture;
	readonly vertexCount: number;
	readonly uniforms: Record<
		| 'iGlobalTime'
		| 'iMusic'
		| 'iStartColor'
		| 'iTintColor'
		| 'iTint'
		| 'iEndColor'
		| 'iTexture'
		| 'iTextureScale'
		| 'iTextureSize'
		| 'iTextureRounded'
		| 'iSunPosition'
		| 'iSunSize'
		| 'iVolume'
		| 'iSides'
		| 'iWaves'
		| 'iIntensity'
		| 'iStroke'
		| 'iTextureExists'
		| 'iAspect',
		WebGLUniformLocation | null
	>;
};

function setupRail(canvas: HTMLCanvasElement): RailState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl)
		throw new Error(
			'Rail requires WebGL2. Enable browser graphics acceleration and reload Studio.',
		);
	const program = gl.createProgram();
	if (!program) throw new Error('Rail could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	let texture: WebGLTexture | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, vertexShader],
			[gl.FRAGMENT_SHADER, fragmentShader],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Rail could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
				throw new Error(`Rail shader compilation failed: ${gl.getShaderInfoLog(shader)}`);
			}
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			throw new Error(`Rail shader linking failed: ${gl.getProgramInfoLog(program)}`);
		}
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Rail could not create a vertex buffer.');
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		const geometry = railGeometry();
		gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
		for (const [name, size, offset] of [
			['position', 3, 0],
			['uv', 2, 12],
		] as const) {
			const attribute = gl.getAttribLocation(program, name);
			gl.enableVertexAttribArray(attribute);
			gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 20, offset);
		}
		texture = gl.createTexture();
		if (!texture) throw new Error('Rail could not create a texture.');
		gl.bindTexture(gl.TEXTURE_2D, texture);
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
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.generateMipmap(gl.TEXTURE_2D);
		return {
			texture,
			gl,
			program,
			buffer,
			vertexCount: geometry.length / 5,
			uniforms: {
				iGlobalTime: gl.getUniformLocation(program, 'iGlobalTime'),
				iMusic: gl.getUniformLocation(program, 'iMusic'),
				iStartColor: gl.getUniformLocation(program, 'iStartColor'),
				iTintColor: gl.getUniformLocation(program, 'iTintColor'),
				iTint: gl.getUniformLocation(program, 'iTint'),
				iEndColor: gl.getUniformLocation(program, 'iEndColor'),
				iTexture: gl.getUniformLocation(program, 'iTexture'),
				iTextureScale: gl.getUniformLocation(program, 'iTextureScale'),
				iTextureSize: gl.getUniformLocation(program, 'iTextureSize'),
				iTextureRounded: gl.getUniformLocation(program, 'iTextureRounded'),
				iSunPosition: gl.getUniformLocation(program, 'iSunPosition'),
				iSunSize: gl.getUniformLocation(program, 'iSunSize'),
				iVolume: gl.getUniformLocation(program, 'iVolume'),
				iSides: gl.getUniformLocation(program, 'iSides'),
				iWaves: gl.getUniformLocation(program, 'iWaves'),
				iIntensity: gl.getUniformLocation(program, 'iIntensity'),
				iStroke: gl.getUniformLocation(program, 'iStroke'),
				iTextureExists: gl.getUniformLocation(program, 'iTextureExists'),
				iAspect: gl.getUniformLocation(program, 'iAspect'),
			},
		};
	} catch (error) {
		gl.deleteTexture(texture);
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}

function drawRail({gl, program, uniforms, vertexCount}: RailState, frame: RailFrame) {
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.iAspect, frame.width / frame.height);
	gl.uniform1f(uniforms.iGlobalTime, frame.time);
	gl.uniform4fv(uniforms.iMusic, frame.signals);
	gl.uniform3fv(uniforms.iStartColor, linearColor(frame.startColor));
	gl.uniform3fv(uniforms.iTintColor, linearColor(frame.tintColor));
	gl.uniform1f(uniforms.iTint, bounded(frame.tint, 0, 1, 0));
	gl.uniform3fv(uniforms.iEndColor, linearColor(frame.endColor));
	gl.uniform1f(uniforms.iTextureScale, bounded(frame.textureScale, 0.5, 20.0, 15.0));
	gl.uniform1f(uniforms.iTextureSize, bounded(frame.textureSize, 0.1, 0.4, 0.15));
	gl.uniform1f(uniforms.iTextureRounded, bounded(frame.textureRounded, 0.0, 0.5, 0.0));
	gl.uniform1f(uniforms.iSunPosition, bounded(frame.sunPosition, 0.0, 0.5, 0.02));
	gl.uniform1f(uniforms.iSunSize, bounded(frame.sunSize, -4.0, 2.0, 0.0));
	gl.uniform1f(uniforms.iVolume, bounded(frame.volume, 0.1, 0.5, 0.25));
	gl.uniform1f(uniforms.iSides, bounded(frame.sides, 1.0, 50.0, 35.0));
	gl.uniform1f(uniforms.iWaves, bounded(frame.waves, 0.0, 0.35, 0.15));
	gl.uniform1f(uniforms.iIntensity, bounded(frame.intensity, 1.0, 50.0, 20.0));
	gl.uniform1f(uniforms.iStroke, bounded(frame.stroke, 0.001, 0.005, 0.001));
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.cullFace(gl.FRONT);
	gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error(`Rail WebGL draw failed: ${error}`);
}

function cleanupRail({gl, program, buffer, texture}: RailState) {
	gl.deleteTexture(texture);
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}

function RailCanvas(frame: RailFrame) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<RailState | null>(null);
	const latestFrame = useRef(frame);
	latestFrame.current = frame;
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupRail(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Rail WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			cleanupRail(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, []);
	useLayoutEffect(() => {
		const current = state.current;
		if (!current) return;
		const {gl, program, uniforms, texture} = current;
		gl.useProgram(program);
		gl.uniform1i(uniforms.iTexture, 0);
		gl.uniform1i(uniforms.iTextureExists, 0);
		if (!frame.textureSrc) return;
		const handle = delayRender('Loading Rail texture');
		let disposed = false;
		const image = new Image();
		image.crossOrigin = 'anonymous';
		image.onload = () => {
			if (disposed) return;
			try {
				gl.useProgram(program);
				gl.bindTexture(gl.TEXTURE_2D, texture);
				gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
				gl.generateMipmap(gl.TEXTURE_2D);
				gl.uniform1i(uniforms.iTextureExists, 1);
				drawRail(current, latestFrame.current);
			} catch (error) {
				cancelRender(error);
			} finally {
				continueRender(handle);
			}
		};
		image.onerror = () => {
			if (!disposed) {
				continueRender(handle);
				cancelRender(new Error(`Rail could not load texture: ${frame.textureSrc}`));
			}
		};
		image.src = frame.textureSrc;
		return () => {
			disposed = true;
			image.onload = null;
			image.onerror = null;
			continueRender(handle);
		};
	}, [frame.textureSrc, delayRender, continueRender]);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Rail');
		try {
			drawRail(state.current, frame);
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

const fragmentShader = `#version 300 es
precision highp float;
precision highp int;

uniform float iGlobalTime;
uniform sampler2D iTexture;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform float iBpm;
${music.glsl}
uniform float iTextureScale;
uniform float iTextureSize;
uniform float iSunPosition;
uniform float iSunSize;
uniform float iVolume;
uniform float iWaves;
uniform float iSides;
uniform float iIntensity;
uniform float iStroke;
uniform float iTextureRounded;
uniform bool iTextureExists;
uniform vec3 iStartColor;
uniform vec3 iTintColor;
uniform float iTint;
vec3 applyTint(vec3 col) {
  vec3 tc = pow(max(iTintColor, vec3(0.)), vec3(1. / 2.2));
  vec3 w = vec3(0.2126, 0.7152, 0.0722);
  vec3 tinted = tc * dot(col, w) / max(dot(tc, w), 1e-3);
  float peak = max(max(tinted.r, tinted.g), tinted.b);
  if (peak > 1.) tinted = mix(tinted / peak, vec3(1.), 1. - 1. / peak);
  return mix(col, tinted, iTint);
}

uniform vec3 iEndColor;
in vec2 vUv;
out vec4 outColor;
vec2 iResolution = vec2(1920.0, 1080.0);
#define NYAN 
#define WAVES
#define RAY_STEPS 150
#define BRIGHTNESS 1.4
#define GAMMA 1.5
#define SATURATION .7
#define detail .001
#define t iGlobalTime*.5
const vec3 origin=vec3(-1.,.7,0.);
float det=0.0;
mat2 rot(float a) {
	return mat2(cos(a),sin(a),-sin(a),cos(a));	
}
vec4 formula(vec4 p) {
		p.xz = abs(p.xz+1.)-abs(p.xz-1.)-p.xz;
		p.y-=iVolume;
		p.xy*=rot(radians(iSides));
		p=p*2./clamp(dot(p.xyz,p.xyz),.2,1.);
	return p;
}
float de(vec3 pos) {
#ifdef WAVES
	pos.y+=sin(pos.z-t*6.)*iWaves;
#endif
	float hid=0.;
	vec3 tpos=pos;
	tpos.z=abs(3.-mod(tpos.z,6.));
	vec4 p=vec4(tpos,1.);
	for (int i=0; i<4; i++) {p=formula(p);}
	float fr=(length(max(vec2(0.),p.yz-1.5))-1.)/p.w;
	float ro=max(abs(pos.x+1.)-.3,pos.y-.35);
		  ro=max(ro,-max(abs(pos.x+1.)-.1,pos.y-.5));
	pos.z=abs(.25-mod(pos.z,.5));
		  ro=max(ro,-max(abs(pos.z)-.2,pos.y-.3));
		  ro=max(ro,-max(abs(pos.z)-.01,-pos.y+.32));
	float d=min(fr,ro);
	return d;
}
vec3 path(float ti) {
	ti*=1.5;
	vec3  p=vec3(sin(ti),(1.-sin(ti*2.))*.5,-ti*5.)*.5;
	return p;
}
float edge=0.;
vec3 normal(vec3 p) { 
	vec3 e = vec3(0.0,det*5.,0.0);
	float d1=de(p-e.yxx),d2=de(p+e.yxx);
	float d3=de(p-e.xyx),d4=de(p+e.xyx);
	float d5=de(p-e.xxy),d6=de(p+e.xxy);
	float d=de(p);
	edge=abs(d-0.5*(d2+d1))+abs(d-0.5*(d4+d3))+abs(d-0.5*(d6+d5));
	edge=min(1.,pow(edge,.55)*15.);
	return normalize(vec3(d1-d2,d3-d4,d5-d6));
}
vec4 rainbow(vec2 p)
{
	float q = max(p.x,-0.1);
	float s = sin(p.x*7.0+t*70.0)*0.08;
	p.y+=s;
	p.y*=1.1;
	vec4 c;
	if (p.x>0.0) c=vec4(0,0,0,0); else
	if (0.0/6.0<p.y&&p.y<1.0/6.0) c= vec4(255,43,14,255)/255.0; else
	if (1.0/6.0<p.y&&p.y<2.0/6.0) c= vec4(255,168,6,255)/255.0; else
	if (2.0/6.0<p.y&&p.y<3.0/6.0) c= vec4(255,244,0,255)/255.0; else
	if (3.0/6.0<p.y&&p.y<4.0/6.0) c= vec4(51,234,5,255)/255.0; else
	if (4.0/6.0<p.y&&p.y<5.0/6.0) c= vec4(8,163,255,255)/255.0; else
	if (5.0/6.0<p.y&&p.y<6.0/6.0) c= vec4(122,85,255,255)/255.0; else
	if (abs(p.y)-.05<0.0001) c=vec4(vec3(iLowFreq * 2.25),1.); else
	if (abs(p.y-1.)-.05<0.0001) c=vec4(vec3(iLowFreq * 2.25),1.); else
		c=vec4(0,0,0,0);
	c.a*=.8-min(.8,abs(p.x*.08));
	c.xyz=mix(c.xyz,vec3(length(c.xyz)),.15);
	return c;
}
vec4 nyan(vec2 p)
{
	vec2 uv = p*vec2(0.5,0.5);
	uv.x += 0.1;
	float scaleFactor = iTextureScale / 5.;
	ivec2 texSize = textureSize(iTexture, 0); 
	float texAspectRatio = float(texSize.x) / float(texSize.y); 
	uv.x /= texAspectRatio;
	float ns=3.0;
	float nt = iGlobalTime*ns; nt-=mod(nt,240.0/256.0/6.0); nt = mod(nt,240.0/256.0);
	float ny = mod(iGlobalTime*ns,1.0); ny-=mod(ny,0.75); ny*=-0.05;
	vec2 uvAdjusted = vec2(
			((uv.x) * scaleFactor + 0.5),
			(uv.y * scaleFactor + 0.5)
	);
	vec4 color = texture(iTexture, uvAdjusted);
	float borderRadius = iTextureRounded;
	if (borderRadius == 0.0) {
		if (uv.x<-iTextureSize) color.a = 0.0;
		if (uv.x>iTextureSize) color.a=0.0;
		if (uv.y > iTextureSize) color.a = 0.0;
		if (uv.y < -iTextureSize) color.a = 0.0;
	}
	vec2 borderDist = abs(uvAdjusted - 0.5) - vec2((iTextureSize * scaleFactor) - borderRadius);
	float maxBorderDist = length(max(borderDist, 0.0));
	if (borderRadius > 0.0) {
		if (maxBorderDist < borderRadius) {
			color.a = 1.0;
		} else {
				color.a = 0.0;
		}
	}
	return color;
}
vec3 raymarch(in vec3 from, in vec3 dir) 
{
	edge=0.;
	vec3 p, norm;
	float d=100.;
	float totdist=0.;
	for (int i=0; i<RAY_STEPS; i++) {
		if (d>det && totdist<25.0) {
			p=from+totdist*dir;
			d=de(p);
			det=iStroke*exp(.13*totdist);
			totdist+=d; 
		}
	}
	vec3 col=vec3(0.);
	p-=(det-d)*dir;
	norm=normal(p);
	col=(((1.-abs(norm)) + iStartColor) / 1.5) * max(0.,1.-edge*.8);
	totdist=clamp(totdist,0.,26.);
	dir.y-=iSunPosition;
	float sunsize=max(4.85, 7.0 - iSunSize - min(1.2, (0.023 * iPressure + 0.019 * iDrop) * iIntensity));
	float an=atan(dir.x,dir.y)+iGlobalTime*1.5; 
	float s=pow(clamp(1.0-length(dir.xy)*sunsize-abs(.2-mod(an,.4)),0.,1.),.1); 
	float sb=pow(clamp(1.0-length(dir.xy)*(sunsize-.2)-abs(.2-mod(an,.4)),0.,1.),.1); 
	float sg=pow(clamp(1.0-length(dir.xy)*(sunsize-4.5)-.5*abs(.2-mod(an,.4)),0.,1.),3.); 
	float y=mix(.45,1.2,pow(smoothstep(0.,1.,.75-dir.y),2.))*(1.-sb*.5); 
	vec3 backg=vec3(iEndColor)*((1.-s)*(1.-sg)*y+(1.-sb)*sg*vec3(1.,.8,0.15)*3.);
    backg += vec3(1., .9, .1) * s;
    backg = max(backg, sg * vec3(1., .9, .5));
    float corona = exp(-7.0 * abs(length(dir.xy) * sunsize - 1.0));
    backg += vec3(1.0,0.64,0.22) * (corona * (0.52 * iKick + iDrop) + 0.15 * iEnergy * sg);
	col=mix(vec3(1.,.9,.3),col,exp(-.004*totdist*totdist));
	if (totdist>25.) col=backg; 
	col=pow(col,vec3(GAMMA))*BRIGHTNESS;
	col=mix(vec3(length(col)),col,SATURATION);
#ifdef SHOWONLYEDGES
	col=1.-vec3(length(col));
#else
	col*=vec3(1.,.9,.85);
	if (totdist <= 25.0) {
		float track = abs(p.x + 1.0);
		float rails = exp(-16.0 * abs(track - 0.21));
		float sleepers = pow(abs(cos(p.z * 6.283185)), 14.0);
		float delay = 0.46 * exp(-0.19 * totdist);
		vec2 relay = impulse(delay);
		float band = mix(iWarmth, iMidFreq, smoothstep(0.5, 2.0, track));
		vec3 solar = vec3(1.0, 0.72, 0.24);
		col = mix(col, solar, min(0.7, relay.x * (0.15 + rails * 0.55)));
		col += solar * rails * (0.28 * iLowFreq + 0.8 * relay.x);
		float bank = smoothstep(0.32, 0.8, track);
		float facet = 0.5 + 0.5 * cos(3.14159 * floor(p.z / 1.5));
		float answer = impulse(0.12 + 0.32 * bank).x * mix(facet, 1.0 - facet, step(-1.0, p.x));
		col += iEndColor * edge * (0.26 * band + 0.3 * iDrop + 0.55 * bank * answer);
		col += solar * sleepers * (1.0 - smoothstep(0.21, 0.32, track)) * (0.25 * iSub + 0.42 * relay.y);
		col += vec3(0.6,0.82,1.0) * sleepers * (0.18 * iShimmer + 0.45 * relay.y) * rails;
	}
#ifdef NYAN
	dir.yx*=rot(dir.x);
	vec2 ncatpos=(dir.xy+vec2(-1.5+mod(-t,2.),-.27));
	vec4 ncat=iTextureExists ? nyan(ncatpos*5.) : vec4(0.);
	vec4 rain=rainbow(ncatpos*10.+vec2(.8,.5));
	if (totdist>8.) col=mix(col,max(vec3(.2),rain.xyz),rain.a*.9);
	if (totdist>8. && iTextureExists) col=mix(col,max(vec3(.2),ncat.xyz),ncat.a*.9);
#endif
#endif
	return col;
}
vec3 move(inout vec3 dir) {
	vec3 go=path(t);
	vec3 adv=path(t+.7);
	float hd=de(adv);
	vec3 advec=normalize(adv-go);
	float an=adv.x-go.x; an*=min(1.,abs(adv.z-go.z))*sign(adv.z-go.z)*.7;
	dir.xy*=mat2(cos(an),sin(an),-sin(an),cos(an));
    an=advec.y*1.7;
	dir.yz*=mat2(cos(an),sin(an),-sin(an),cos(an));
	an=atan(advec.x,advec.z);
	dir.xz*=mat2(cos(an),sin(an),-sin(an),cos(an));
	return go;
}
vec3 iMouse = vec3(0.0, 0.0, 0.0);
void main()
{
    vec2 uv = (vUv - vec2(0.5, 0.5)) / vec2(0.15, 0.15);
	vec2 oriuv=uv;
	uv.y*=iResolution.y/iResolution.x;
	vec2 mouse=(iMouse.xy/iResolution.xy-.5)*3.;
	if (iMouse.z<1.) mouse=vec2(0.,-0.05);
	float fov=.9-max(0.,.7-iGlobalTime*.3);
	vec3 dir=normalize(vec3(uv*fov,1.));
	dir.yz*=rot(mouse.y);
	dir.xz*=rot(mouse.x);
	vec3 from=origin+move(dir);
	vec3 color=raymarch(from,dir); 
	#ifdef BORDER
	color=mix(vec3(0.),color,pow(max(0.,.95-length(oriuv*oriuv*oriuv*vec2(1.05,1.1))),.3));
	#endif
	outColor = vec4(applyTint(color),1.);
}
`;

const colorCache = new Map<string, number[]>();

let colorParser: CanvasRenderingContext2D | null = null;

function linearColor(color: string): number[] {
	const cached = colorCache.get(color);
	if (cached) return cached;
	let bytes: number[];
	const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color)?.[1];
	if (hex) {
		const expanded = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
		bytes = [0, 2, 4].map((index) => parseInt(expanded.slice(index, index + 2), 16));
	} else {
		if (!CSS.supports('color', color)) throw new Error(`Invalid visualizer color: ${color}`);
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

const RailContent: React.FC<Required<RailOptions>> = (props) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const [audioShift, setAudioShift] = useState(0);
	const {offsetFrames, sourceTime, time} = railTiming(
		frame,
		fps,
		props.audioOffsetInSeconds,
		props.timeOffsetInSeconds,
		audioShift,
	);
	const {audioData, dataOffsetInSeconds} = useVisualizerAudio(props.audioSrc, sourceTime, fps);
	const signals = music.analyze(audioData, dataOffsetInSeconds, sourceTime, props);
	return (
		<>
			<AudioLayer
				name="Audio"
				src={props.audioSrc}
				enabled={props.playAudio}
				offsetFrames={offsetFrames}
				onShift={setAudioShift}
			/>
			<RailCanvas {...props} time={time} signals={signals} />
		</>
	);
};

const RailInner: React.FC<RailProps> = ({
	audioSrc = railSchema.audioSrc.default,
	audioOffsetInSeconds = railSchema.audioOffsetInSeconds.default,
	playAudio = railSchema.playAudio.default,
	responsive = railSchema.responsive.default,
	impact = railSchema.impact.default,
	responseSmoothness = railSchema.responseSmoothness.default,
	detail = railSchema.detail.default,
	dynamics = railSchema.dynamics.default,
	inputGainDb = railSchema.inputGainDb.default,
	startColor = railSchema.startColor.default,
	endColor = railSchema.endColor.default,
	textureSrc = railSchema.textureSrc.default,
	textureScale = railSchema.textureScale.default,
	textureSize = railSchema.textureSize.default,
	textureRounded = railSchema.textureRounded.default,
	sunPosition = railSchema.sunPosition.default,
	sunSize = railSchema.sunSize.default,
	volume = railSchema.volume.default,
	sides = railSchema.sides.default,
	waves = railSchema.waves.default,
	intensity = railSchema.intensity.default,
	stroke = railSchema.stroke.default,
	tintColor = railSchema.tintColor.default,
	tint = railSchema.tint.default,
	timeOffsetInSeconds = railSchema.timeOffsetInSeconds.default,
}) => {
	const {width, height} = useVideoConfig();
	const drawingWidth = Math.round(bounded(width, 16, 3840, 1280));
	const drawingHeight = Math.round(bounded(height, 16, 3840, 720));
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
			<RailContent
				key={`${audioSrc}:${textureSrc}`}
				width={drawingWidth}
				height={drawingHeight}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				responsive={responsive}
				impact={impact}
				responseSmoothness={responseSmoothness}
				detail={detail}
				dynamics={dynamics}
				inputGainDb={inputGainDb}
				startColor={startColor}
				endColor={endColor}
				textureSrc={textureSrc}
				textureScale={textureScale}
				textureSize={textureSize}
				textureRounded={textureRounded}
				sunPosition={sunPosition}
				sunSize={sunSize}
				volume={volume}
				sides={sides}
				waves={waves}
				intensity={intensity}
				stroke={stroke}
				tintColor={tintColor}
				tint={tint}
				timeOffsetInSeconds={timeOffsetInSeconds}
			/>
		</div>
	);
};

export const Rail = Interactive.create({
	Component: RailInner,
	layout: 'absolute-fill',
	componentName: '<Rail>',
	schema: railSchema,
});
