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

type MushroomsOptions = {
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
	readonly baseColor?: string;
	readonly mixColor?: string;
	readonly colorful?: number;
	readonly contrast?: number;
	readonly cubeScale?: number;
	readonly responsive?: number;
	readonly timeOffsetInSeconds?: number;
};

type MushroomsProps = Omit<MushroomsOptions, 'width' | 'height'>;

const mushroomsSchema = {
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
	baseColor: {type: 'color', default: '#ff00ff', description: 'Base color'},
	mixColor: {type: 'color', default: '#9333ea', description: 'Mix color'},
	colorful: {
		type: 'number',
		default: 0,
		description: 'Colorful',
		min: -2,
		max: 12,
		step: 0.5,
		hiddenFromList: false,
	},
	contrast: {
		type: 'number',
		default: 6,
		description: 'Contrast',
		min: 1,
		max: 9,
		step: 0.5,
		hiddenFromList: false,
	},
	cubeScale: {
		type: 'number',
		default: 1,
		description: 'Cube scale',
		min: 0.5,
		max: 2,
		step: 0.25,
		hiddenFromList: false,
	},
	responsive: {
		type: 'number',
		default: 1,
		description: 'Audio reactivity',
		min: 0,
		max: 3,
		step: 0.1,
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

function mushroomsTiming(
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

function mushroomsGeometry() {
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

type MushroomsFrame = Pick<
	Required<MushroomsOptions>,
	| 'width'
	| 'height'
	| 'baseColor'
	| 'mixColor'
	| 'colorful'
	| 'contrast'
	| 'cubeScale'
	| 'responsive'
> & {readonly time: number; readonly signals: Float32Array};

type MushroomsState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly vertexCount: number;
	readonly uniforms: Record<
		| 'iGlobalTime'
		| 'iMusic'
		| 'iBaseColor'
		| 'iMixColor'
		| 'iColorful'
		| 'iContrast'
		| 'iCubeScale'
		| 'iAspect',
		WebGLUniformLocation | null
	>;
};

function setupMushrooms(canvas: HTMLCanvasElement): MushroomsState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl)
		throw new Error(
			'Mushrooms requires WebGL2. Enable browser graphics acceleration and reload Studio.',
		);
	const program = gl.createProgram();
	if (!program) throw new Error('Mushrooms could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, vertexShader],
			[gl.FRAGMENT_SHADER, fragmentShader],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Mushrooms could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
				throw new Error(`Mushrooms shader compilation failed: ${gl.getShaderInfoLog(shader)}`);
			}
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			throw new Error(`Mushrooms shader linking failed: ${gl.getProgramInfoLog(program)}`);
		}
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Mushrooms could not create a vertex buffer.');
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		const geometry = mushroomsGeometry();
		gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
		for (const [name, size, offset] of [
			['position', 3, 0],
			['uv', 2, 12],
		] as const) {
			const attribute = gl.getAttribLocation(program, name);
			gl.enableVertexAttribArray(attribute);
			gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 20, offset);
		}
		return {
			gl,
			program,
			buffer,
			vertexCount: geometry.length / 5,
			uniforms: {
				iGlobalTime: gl.getUniformLocation(program, 'iGlobalTime'),
				iMusic: gl.getUniformLocation(program, 'iMusic'),
				iBaseColor: gl.getUniformLocation(program, 'iBaseColor'),
				iMixColor: gl.getUniformLocation(program, 'iMixColor'),
				iColorful: gl.getUniformLocation(program, 'iColorful'),
				iContrast: gl.getUniformLocation(program, 'iContrast'),
				iCubeScale: gl.getUniformLocation(program, 'iCubeScale'),
				iAspect: gl.getUniformLocation(program, 'iAspect'),
			},
		};
	} catch (error) {
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}

function drawMushrooms(
	{gl, program, uniforms, vertexCount}: MushroomsState,
	frame: MushroomsFrame,
) {
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.iAspect, frame.width / frame.height);
	gl.uniform1f(uniforms.iGlobalTime, frame.time);
	gl.uniform4fv(uniforms.iMusic, frame.signals);
	gl.uniform3fv(uniforms.iBaseColor, linearColor(frame.baseColor));
	gl.uniform3fv(uniforms.iMixColor, linearColor(frame.mixColor));
	gl.uniform1f(uniforms.iColorful, bounded(frame.colorful, -2, 12, 0));
	gl.uniform1f(uniforms.iContrast, bounded(frame.contrast, 1, 9, 6));
	gl.uniform1f(uniforms.iCubeScale, bounded(frame.cubeScale, 0.5, 2, 1));
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.cullFace(gl.FRONT);
	gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error(`Mushrooms WebGL draw failed: ${error}`);
}

function cleanupMushrooms({gl, program, buffer}: MushroomsState) {
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}

function MushroomsCanvas(frame: MushroomsFrame) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<MushroomsState | null>(null);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupMushrooms(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Mushrooms WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			cleanupMushrooms(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, []);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Mushrooms');
		try {
			drawMushrooms(state.current, frame);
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

${music.glsl}

uniform vec3 iBaseColor;
uniform vec3 iMixColor;

uniform float iColorful;
uniform float iContrast;
uniform float iCubeScale;

in vec2 vUv;
out vec4 outColor;

float g_bass = 0.0;
float g_mid = 0.0;

vec3 drat(float LL)
{
    vec3 R = iBaseColor;
    vec3 G = iMixColor;

    vec3 B = vec3(1.0,1.0,1.0);
    vec3 E = vec3(0.254, 0.421, 0.557);

    return R + G * cos(6.28 * (B*LL+E));
}

#define XY(xx)(cos((xx)*6.3+vec3(0,23,21))*.5+.5)
float obj3d(vec2 uv, float trans)
{
    uv = max(abs(uv), vec2(0.000001));
    vec2 pos = min(uv.xy/uv.yx, trans);

    float pBase = 2.0 + 0.5 * g_bass;
    float JJ = (pBase - pos.r - pos.g);

    return (2.0+JJ*(JJ*JJ-1.5)) / (uv.r+uv.g);
}
vec2 spinning(vec2 A, float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return vec2(A.r * c - A.g * s, A.r * s + A.g * c);
}
void main()
{
    g_bass = pow(clamp(iLowFreq, 0.0, 1.0), 1.5);
    g_mid = clamp(iMidFreq, 0.0, 1.0);
    vec2 nuv = (vUv - vec2(0.495, 0.5)) / vec2(0.35, 0.65);
    float r0 = length(nuv);
    float delay = 0.255 * smoothstep(0.0, 1.4, r0);
    float growth = impulse(delay).x - 0.35 * impulse(delay + 0.14).x;
    vec2 uv = nuv * (1.0 - 0.012 * growth - 0.022 * iPressure);
    vec2 viewing = nuv;
    vec2 uv0 = uv;
    vec3 compiled = vec3(0.2);
    vec4 O=vec4(0.0);
    vec2 C = vUv;
    vec2 m = vec2(0.5, 0.5);
    vec3 e = vec3(cos(iGlobalTime*0.2) * cos(iGlobalTime*0.2), sin(iGlobalTime*0.2) * cos(iGlobalTime*0.2), sin(iGlobalTime*0.2));
    vec3 u = normalize(vec3(e.y, -e.x, 0));
    vec3 v = cross(e, u);

    vec2 luv;
    luv = uv;
    luv /= max(0.0001, iCubeScale * (1.0 + 0.022 * iSub + 0.013 * growth));

    vec3 d2 = e + luv.x * u + luv.y * v;
    vec3 a = (e + .1) / d2;
    vec3 b = (e - .1) / d2;
    float lol = max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z));
    float magic = min(min(max(a.r, b.r), max(a.g, b.g)), max(a.b, b.b));
    float CH = lol < magic ? lol : 10.;
    vec3 XxX = e - d2 * CH;
    vec3 Rg = (step(-.099, XxX) + step(.099, XxX) - 1.) * d2;
    O=vec4(0);
    uv.xy*=spinning(uv.xy,-iGlobalTime/15.-length(uv.xy)*10.5 + 0.14 * g_mid * sin(5.0 * r0));

    float steps = 5.;
    vec3 filaments = vec3(0.0);

    for (float i = 0.0; i < steps; i++) {
        uv = fract(uv * 2.2) - 0.5;

        float d = length(uv) * exp(-length(uv0));

        vec2 layer = impulse(delay + i * 0.055);
        vec3 col = drat(length(uv0) + i*.4 + iGlobalTime*.4 + 0.045 * iBrightness);
        float phase = d * (8.0 + 0.45 * g_mid) + 0.1 * iGlobalTime + 0.12 * layer.x;
        filaments += max(col, vec3(0.0)) * exp(-42.0 * abs(sin(phase))) * (0.12 * layer.y + 0.09 * iShimmer);
        d = sin(phase)/6.;
        d = abs(d);
        d = pow(0.02 / (d + 0.001), 1.1);
        compiled += col * d;

    }

    vec3 FF,q,r = vec3(1280., 720., 1),
    d=normalize(vec3((C*2.-r.xy)/r.y,1));

    for(float i=0.,a,s,e,g=0.;++i<40.;O.rgb+=mix(vec3(1),XY(g*.1),sin(.8))*1./max(e, 0.000001)/8e3)
    {
        FF=g*d2+d;
        FF.b+=iGlobalTime*2.5;
        a=15. - iColorful;
        FF=mod(FF-a,a*2.)-a*Rg;
        s=iContrast;
        for (int i=0;i++<8;) {
            FF=.3-abs(FF);

            FF.x<FF.z?FF=FF.bgr:FF;
            FF.z<FF.y?FF=FF.rbg:FF;

            s*=e=1.4+sin(iGlobalTime*.234)*.1;
            FF=abs(FF)*e-
                vec3(
                    5.+cos(iGlobalTime*.3+.5*cos(iGlobalTime*.3))*3.,
                    50,
                    4.+cos(iGlobalTime*.5)*5.
                 )* compiled;
         }

        g+=e=length(FF.yz)/s;
        g+=e=length(FF.xz)/s;
    }
    viewing *= 2.0 * ( cos(iGlobalTime * 2.0) -2.5);

    float trans = sin(iGlobalTime * 12.0) * 0.1 + 1.0;

    vec3 col = compiled * O.rgb * (1.15 + 0.42 * g_bass + 0.32 * iEnergy + 0.44 * growth);
    col += filaments + 0.055 * max(compiled, vec3(0.0)) * (max(growth, 0.0) + 0.45 * iDrop);
    col += smoothstep(0.0, 1.0, obj3d(viewing,trans)) * vec3(0.50,0.50,0.50)*0.08;

    outColor = vec4(col, 1.0);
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

const MushroomsContent: React.FC<Required<MushroomsOptions>> = (props) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const [audioShift, setAudioShift] = useState(0);
	const {offsetFrames, sourceTime, time} = mushroomsTiming(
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
			<MushroomsCanvas {...props} time={time} signals={signals} />
		</>
	);
};

const MushroomsInner: React.FC<MushroomsProps> = ({
	audioSrc = mushroomsSchema.audioSrc.default,
	audioOffsetInSeconds = mushroomsSchema.audioOffsetInSeconds.default,
	playAudio = mushroomsSchema.playAudio.default,
	impact = mushroomsSchema.impact.default,
	responseSmoothness = mushroomsSchema.responseSmoothness.default,
	detail = mushroomsSchema.detail.default,
	dynamics = mushroomsSchema.dynamics.default,
	inputGainDb = mushroomsSchema.inputGainDb.default,
	baseColor = mushroomsSchema.baseColor.default,
	mixColor = mushroomsSchema.mixColor.default,
	colorful = mushroomsSchema.colorful.default,
	contrast = mushroomsSchema.contrast.default,
	cubeScale = mushroomsSchema.cubeScale.default,
	responsive = mushroomsSchema.responsive.default,
	timeOffsetInSeconds = mushroomsSchema.timeOffsetInSeconds.default,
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
			<MushroomsContent
				key={audioSrc}
				width={drawingWidth}
				height={drawingHeight}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				impact={impact}
				responseSmoothness={responseSmoothness}
				detail={detail}
				dynamics={dynamics}
				inputGainDb={inputGainDb}
				baseColor={baseColor}
				mixColor={mixColor}
				colorful={colorful}
				contrast={contrast}
				cubeScale={cubeScale}
				responsive={responsive}
				timeOffsetInSeconds={timeOffsetInSeconds}
			/>
		</div>
	);
};

export const Mushrooms = Interactive.create({
	Component: MushroomsInner,
	layout: 'absolute-fill',
	componentName: '<Mushrooms>',
	schema: mushroomsSchema,
});
