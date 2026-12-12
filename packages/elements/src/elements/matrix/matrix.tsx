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

type MatrixOptions = {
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
	readonly glowColor?: string;
	readonly textureSrc?: string;
	readonly speed?: number;
	readonly scale?: number;
	readonly iterations?: number;
	readonly spread?: number;
	readonly colorCycle?: number;
	readonly glow?: number;
	readonly responsive?: number;
	readonly timeOffsetInSeconds?: number;
};
type MatrixProps = Omit<MatrixOptions, 'width' | 'height'>;
const matrixSchema = {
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
	color1: {type: 'color', default: '#ff6b00', description: 'Primary Color'},
	color2: {type: 'color', default: '#00a8ff', description: 'Secondary Color'},
	glowColor: {type: 'color', default: '#ffffff', description: 'Glow Color'},
	textureSrc: {
		type: 'asset',
		assetType: 'image',
		default: '',
		description: 'Noise Texture',
		keyframable: false,
	},
	speed: {
		type: 'number',
		default: 0.5,
		min: 0.1,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Speed',
	},
	scale: {
		type: 'number',
		default: 1,
		min: 0.5,
		max: 3,
		step: 0.1,
		hiddenFromList: false,
		description: 'Scale',
	},
	iterations: {
		type: 'number',
		default: 24,
		min: 4,
		max: 24,
		step: 1,
		hiddenFromList: false,
		description: 'Iterations',
	},
	spread: {
		type: 'number',
		default: 0.75,
		min: 0.1,
		max: 1.5,
		step: 0.05,
		hiddenFromList: false,
		description: 'Spread',
	},
	colorCycle: {
		type: 'number',
		default: 2.5,
		min: 0.5,
		max: 5,
		step: 0.1,
		hiddenFromList: false,
		description: 'Color Cycle',
	},
	glow: {
		type: 'number',
		default: 1,
		min: 0,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Glow',
	},
	responsive: {
		type: 'number',
		default: 1,
		min: 0,
		max: 3,
		step: 0.1,
		hiddenFromList: false,
		description: 'Audio Reactivity',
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
		const handle = delayRender('Waiting for complete Matrix audio history');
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
uniform sampler2D iTexture;
uniform float iTextureExists;

${music.glsl}

uniform vec3 iColor1;
uniform vec3 iColor2;
uniform vec3 iGlowColor;
uniform float iSpeed;
uniform float iScale;
uniform float iIterations;
uniform float iSpread;
uniform float iColorCycle;
uniform float iGlow;

in vec2 vUv;
out vec4 outColor;

vec2 iResolution = vec2(1920.0, 1080.0);

#define PI 3.14159265358979
#define PHI 0.618033988749
#define MAX_ITERATIONS 24
#define NOISE_OCTAVES 3

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float proceduralNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fractalnoise(vec2 p, float time) {
  float q = 1.0;
  float t = 0.0;

  for (int n = 0; n < NOISE_OCTAVES; n++) {
    vec2 samplePos = p / 256.0 * q;
    samplePos += time * 0.01 * vec2(cos(float(n) * 0.5), sin(float(n) * 0.5));

    float texVal;
    if (iTextureExists > 0.5) {
      texVal = texture(iTexture, fract(samplePos)).r;
    } else {
      texVal = proceduralNoise(samplePos * 64.0);
    }

    t += (texVal - 0.5) / q / 2.0;
    q += q;
  }

  return t;
}

void main() {
  vec2 fragCoord = vUv * iResolution;
  vec2 r = iResolution.xy;
  float time = iGlobalTime * iSpeed;

  vec2 p = (fragCoord + fragCoord - r) / sqrt(r.x * r.y);
  p *= iScale;

  vec4 col = vec4(0.0);

  float specLow = clamp(iLowFreq, 0.0, 1.0);
  float specMid = clamp(iMidFreq, 0.0, 1.0);
  float specHigh = clamp(iHighFreq, 0.0, 1.0);

  float iterations = clamp(iIterations, 4.0, float(MAX_ITERATIONS));
  float timeOffset = (time + 100.0) * 0.3;
  vec2 field = p;
  float phase = 0.20 + 0.16 * sin(2.7 * p.x + 1.7 * p.y + 0.3 * time);
  p += 0.14 * iEnergy * sin(6.0 * field.yx + vec2(time, -time));
  vec2 rupture = impulse(phase);
  float recoil = impulse(phase + 0.11).x;
  p *= vec2(1.0 + 0.10 * iSub, 1.0 - 0.11 * iLowFreq);
  p += vec2(0.18, -0.12) * (rupture.x - 0.45 * recoil);
  float spread = iSpread * (1.0 + specMid * 0.085);

  for (int index = 0; index < MAX_ITERATIONS; index++) {
    float i = float(index);
    if (i >= iterations) break;

    float angle = i * PI * 2.0 * PHI + 0.09 * iWarmth * sin(i);
    vec2 direction = sin(angle + vec2(0.0, PI * 0.5));
    vec2 offset = vec2(cos(angle), direction.y);

    float noise = fractalnoise(p * 1.5 + timeOffset * offset, time);
    col += vec4(noise);

    p += direction * col.x * spread;
  }

  vec4 colorMod = vec4(1.0, 1.618, 2.618, 0.0) * iColorCycle;
  float fringes = col.x * 32.0 + dot(field, vec2(18.0,-9.0)) + 2.4 * sin(5.0 * field.y + time);
  float split = 0.72 * rupture.y + 0.25 * iChange;
  col = sin(col * colorMod + vec4(split, 0.0, -split, 0.0)) * 0.5 + 0.5;
  col *= col;

  float lum = (col.r + col.g + col.b) / 3.0;
  float lumSquared = lum * lum;
  float primaryWeight = col.r * 1.65 + smoothstep(0.18, 0.82, lum) * 0.45;
  float secondaryWeight = col.g * 0.95;
  float glowWeight = col.b * 0.55;

  vec3 finalCol = primaryWeight * iColor1 + secondaryWeight * iColor2 + glowWeight * iGlowColor;
  finalCol = finalCol / (primaryWeight + secondaryWeight + glowWeight + 0.001);

  vec3 lumCol = mix(iColor2, iColor1, smoothstep(0.12, 0.78, lum));
  lumCol = mix(lumCol, iGlowColor, lumSquared * 0.35);

  finalCol = mix(lumCol, finalCol, 0.65);
  finalCol *= (0.55 + lum * 0.75) * (0.92 + 0.16 * specLow);
  finalCol += iGlowColor * (lumSquared * lum) * iGlow * (0.22 + specLow * 0.14);
  float line = pow(0.5 + 0.5 * cos(fringes + 1.4 * rupture.x), 14.0);
  float ghost = pow(0.5 + 0.5 * cos(fringes - split * 2.0), 22.0);
  float detail = (0.12 * iEnergy + 0.18 * specHigh + 0.18 * rupture.x) * iGlow;
  finalCol += iGlowColor * line * detail + iColor2 * ghost * split * 0.21;
  finalCol *= 1.0 + 0.12 * rupture.x + 0.11 * iDrop;
  finalCol /= 1.0 + 0.58 * max(vec3(0.0), finalCol - 0.85);

  outColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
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
		if (!CSS.supports('color', color)) throw new Error(`Invalid Matrix color: ${color}`);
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

type MatrixFrame = Required<MatrixOptions> & {
	readonly time: number;
	readonly signals: Float32Array;
};
type MatrixState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly vertexCount: number;
	readonly imageTexture: WebGLTexture | null;
	imageLoaded: boolean;
	readonly uniforms: Record<string, WebGLUniformLocation | null>;
};
function setupMatrix(canvas: HTMLCanvasElement): MatrixState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl)
		throw new Error(
			'Matrix requires WebGL2. Enable browser graphics acceleration and reload Studio.',
		);
	const program = gl.createProgram();
	if (!program) throw new Error('Matrix could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	let imageTexture: WebGLTexture | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, vertexShader],
			[gl.FRAGMENT_SHADER, fragmentShader],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Matrix could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
				throw new Error(`Matrix shader compilation failed: ${gl.getShaderInfoLog(shader)}`);
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS))
			throw new Error(`Matrix shader linking failed: ${gl.getProgramInfoLog(program)}`);
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Matrix could not create a vertex buffer.');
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

		imageTexture = gl.createTexture();
		if (!imageTexture) throw new Error('Matrix could not create an image texture.');
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, imageTexture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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
		return {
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
					'iColor1',
					'iColor2',
					'iGlowColor',
					'iSpeed',
					'iScale',
					'iIterations',
					'iSpread',
					'iColorCycle',
					'iGlow',
					'iTexture',
					'iTextureExists',
				].map((name) => [name, gl.getUniformLocation(program, name)]),
			),
		};
	} catch (error) {
		gl.deleteTexture(imageTexture);
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}
function drawMatrix(state: MatrixState, frame: MatrixFrame) {
	const {gl, program, uniforms} = state;
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.iAspect, frame.width / frame.height);
	gl.uniform1f(uniforms.iGlobalTime, frame.time);
	gl.uniform4fv(uniforms.iMusic, frame.signals);
	gl.uniform3fv(uniforms.iColor1, linearColor(frame.color1));
	gl.uniform3fv(uniforms.iColor2, linearColor(frame.color2));
	gl.uniform3fv(uniforms.iGlowColor, linearColor(frame.glowColor));
	gl.uniform1f(uniforms.iSpeed, bounded(frame.speed, 0.1, 2, 0.5));
	gl.uniform1f(uniforms.iScale, bounded(frame.scale, 0.5, 3, 1));
	gl.uniform1f(uniforms.iIterations, bounded(frame.iterations, 4, 24, 24));
	gl.uniform1f(uniforms.iSpread, bounded(frame.spread, 0.1, 1.5, 0.75));
	gl.uniform1f(uniforms.iColorCycle, bounded(frame.colorCycle, 0.5, 5, 2.5));
	gl.uniform1f(uniforms.iGlow, bounded(frame.glow, 0, 2, 1));
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, state.imageTexture);
	gl.uniform1i(uniforms.iTexture, 0);
	gl.uniform1f(uniforms.iTextureExists, Number(state.imageLoaded));
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.cullFace(gl.FRONT);
	gl.drawArrays(gl.TRIANGLES, 0, state.vertexCount);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error('Matrix WebGL draw failed: ' + error);
}
function cleanupMatrix({gl, program, buffer, imageTexture}: MatrixState) {
	gl.deleteTexture(imageTexture);
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}
function MatrixCanvas(frame: MatrixFrame) {
	const latestFrame = useRef(frame);
	latestFrame.current = frame;
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<MatrixState | null>(null);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupMatrix(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Matrix WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			if (!current) return;
			cleanupMatrix(current);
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
		const handle = delayRender('Loading Matrix texture');
		const image = new Image();
		image.crossOrigin = 'anonymous';
		let active = true;
		image.onload = () => {
			if (!active) return;
			try {
				const {gl} = current;
				gl.activeTexture(gl.TEXTURE0);
				gl.bindTexture(gl.TEXTURE_2D, current.imageTexture);
				gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
				gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
				current.imageLoaded = true;
				drawMatrix(current, latestFrame.current);
			} catch (error) {
				cancelRender(error);
			} finally {
				continueRender(handle);
			}
		};
		image.onerror = () => {
			if (active) {
				continueRender(handle);
				cancelRender(new Error('Matrix could not load texture: ' + latestFrame.current.textureSrc));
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
		const handle = delayRender('Drawing Matrix');
		try {
			drawMatrix(state.current, frame);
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

const MatrixContent: React.FC<Required<MatrixOptions> & {width: number; height: number}> = (
	props,
) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const offsetFrames = Math.round(bounded(props.audioOffsetInSeconds, 0, 86400, 0) * fps);
	const [audioShift, setAudioShift] = useState(0);
	const sourceTime = (frame + offsetFrames + audioShift) / fps;
	const time = frame / fps + bounded(props.timeOffsetInSeconds, 0, 86400, 0);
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
			<MatrixCanvas {...props} time={time} signals={signals} />
		</>
	);
};

const MatrixInner: React.FC<MatrixProps> = ({
	audioSrc = matrixSchema.audioSrc.default,
	audioOffsetInSeconds = matrixSchema.audioOffsetInSeconds.default,
	playAudio = matrixSchema.playAudio.default,
	impact = matrixSchema.impact.default,
	responseSmoothness = matrixSchema.responseSmoothness.default,
	detail = matrixSchema.detail.default,
	dynamics = matrixSchema.dynamics.default,
	inputGainDb = matrixSchema.inputGainDb.default,
	color1 = matrixSchema.color1.default,
	color2 = matrixSchema.color2.default,
	glowColor = matrixSchema.glowColor.default,
	textureSrc = matrixSchema.textureSrc.default,
	speed = matrixSchema.speed.default,
	scale = matrixSchema.scale.default,
	iterations = matrixSchema.iterations.default,
	spread = matrixSchema.spread.default,
	colorCycle = matrixSchema.colorCycle.default,
	glow = matrixSchema.glow.default,
	responsive = matrixSchema.responsive.default,
	timeOffsetInSeconds = matrixSchema.timeOffsetInSeconds.default,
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
			<MatrixContent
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
				glowColor={glowColor}
				textureSrc={textureSrc}
				speed={speed}
				scale={scale}
				iterations={iterations}
				spread={spread}
				colorCycle={colorCycle}
				glow={glow}
				responsive={responsive}
				timeOffsetInSeconds={timeOffsetInSeconds}
				width={drawingWidth}
				height={drawingHeight}
			/>
		</div>
	);
};
export const Matrix = Interactive.create({
	Component: MatrixInner,
	layout: 'absolute-fill',
	componentName: '<Matrix>',
	schema: matrixSchema,
});
