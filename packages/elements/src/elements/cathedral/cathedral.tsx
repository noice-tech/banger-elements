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

type CathedralOptions = {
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
	readonly stoneColor?: string;
	readonly glassColor1?: string;
	readonly glassColor2?: string;
	readonly lightColor?: string;
	readonly speed?: number;
	readonly columnScale?: number;
	readonly glassGlow?: number;
	readonly responsive?: number;
	readonly fog?: number;
	readonly timeOffsetInSeconds?: number;
};
type CathedralProps = Omit<CathedralOptions, 'width' | 'height'>;
const cathedralSchema = {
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
	stoneColor: {type: 'color', default: '#6b6bff', description: 'Stone Color'},
	glassColor1: {type: 'color', default: '#4f4f4f', description: 'Glass Color 1'},
	glassColor2: {type: 'color', default: '#3366ff', description: 'Glass Color 2'},
	lightColor: {type: 'color', default: '#ffcc88', description: 'Light Color'},
	speed: {
		type: 'number',
		default: 0.5,
		min: 0.1,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Speed',
	},
	columnScale: {
		type: 'number',
		default: 1,
		min: 0.5,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Column Scale',
	},
	glassGlow: {
		type: 'number',
		default: 2,
		min: 0.5,
		max: 5,
		step: 0.5,
		hiddenFromList: false,
		description: 'Glass Glow',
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
	fog: {
		type: 'number',
		default: 1,
		min: 0,
		max: 2,
		step: 0.1,
		hiddenFromList: false,
		description: 'Fog',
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
		const handle = delayRender('Waiting for complete Cathedral audio history');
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

${music.glsl}

uniform float iSpeed;
uniform float iColumnScale;
uniform float iGlassGlow;
uniform float iFog;

uniform vec3 iStoneColor;
uniform vec3 iGlassColor1;
uniform vec3 iGlassColor2;
uniform vec3 iLightColor;

in vec2 vUv;
out vec4 outColor;

vec2 iResolution = vec2(1920.0, 1080.0);

#define PI 3.14159265359
#define TAU 6.28318530718
#define FAR 80.0

float objID = 0.0;

float hash(float n) {
  return fract(sin(n) * 43758.5453);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n = i.x + i.y * 157.0 + 113.0 * i.z;
  return mix(
    mix(mix(hash(n + 0.0), hash(n + 1.0), f.x),
        mix(hash(n + 157.0), hash(n + 158.0), f.x), f.y),
    mix(mix(hash(n + 113.0), hash(n + 114.0), f.x),
        mix(hash(n + 270.0), hash(n + 271.0), f.x), f.y),
    f.z
  );
}

vec3 camPath(float t) {
  float s = 4.0 * iColumnScale;

  float z = -t * s * 2.0;

  float y = 2.0 + sin(t * 0.5) * 0.5;

  float x = sin(t * 0.3) * 0.2;

  return vec3(x, y, z);
}

float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdCylinder(vec3 p, float r, float h) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdArch(vec3 p, float width, float height, float depth) {
  float archRadius = width * 0.7;
  float archHeight = height * 0.6;

  vec3 p1 = p - vec3(-width * 0.3, archHeight, 0.0);
  vec3 p2 = p - vec3(width * 0.3, archHeight, 0.0);

  float circle1 = length(p1.xy) - archRadius;
  float circle2 = length(p2.xy) - archRadius;
  float arch = max(circle1, circle2);

  arch = max(arch, abs(p.z) - depth);

  arch = max(arch, -p.y);
  arch = max(arch, p.y - height);

  return arch;
}

float sdColumn(vec3 p, float radius, float height) {
  float col = sdCylinder(p - vec3(0.0, height * 0.5, 0.0), radius, height * 0.5);

  float base = sdBox(p - vec3(0.0, 0.15, 0.0), vec3(radius * 1.4, 0.15, radius * 1.4));

  float capital = sdBox(p - vec3(0.0, height - 0.15, 0.0), vec3(radius * 1.3, 0.15, radius * 1.3));

  return min(col, min(base, capital));
}

float sdVault(vec3 p, float width, float height) {
  vec3 rp = p;
  rp.y -= height;

  float curve = length(vec2(abs(rp.x), rp.y + width * 0.3)) - width * 0.8;

  float ribSpacing = 2.0;
  float ribZ = mod(p.z + ribSpacing * 0.5, ribSpacing) - ribSpacing * 0.5;
  float rib = sdBox(vec3(rp.x, rp.y, ribZ), vec3(width, 0.1, 0.08));
  rib = max(rib, curve + 0.1);

  return min(curve, rib - 0.05);
}

float map(vec3 p) {
  float scale = iColumnScale;
  float columnSpacing = 4.0 * scale;
  float naveWidth = 3.0 * scale;
  float ceilingHeight = 8.0 * scale;
  float columnRadius = 0.3 * scale;
  float columnHeight = 6.0 * scale;

  vec3 rp = p;
  rp.z = mod(p.z + columnSpacing * 0.5, columnSpacing) - columnSpacing * 0.5;

  vec3 columnP = vec3(abs(rp.x) - naveWidth, rp.y, rp.z);
  float columns = sdColumn(columnP, columnRadius, columnHeight);

  float floor = p.y + 0.01;

  vec2 tileP = mod(p.xz + 0.5, 1.0) - 0.5;
  float tiles = max(floor, -sdBox(vec3(tileP.x, p.y, tileP.y), vec3(0.45, 0.02, 0.45)));

  float walls = min(
    abs(p.x + naveWidth + 1.5) - 0.3,
    abs(p.x - naveWidth - 1.5) - 0.3
  );
  walls = max(walls, -p.y);
  walls = max(walls, p.y - ceilingHeight);

  vec3 winP = p;
  winP.z = mod(p.z + columnSpacing * 0.5, columnSpacing) - columnSpacing * 0.5;
  winP.y -= 3.0;

  vec3 windowP = vec3(abs(winP.x) - (naveWidth + 1.2), winP.y, winP.z);
  float windows = sdArch(windowP, 1.2, 3.5, 0.5);

  vec3 vaultP = p;
  vaultP.z = mod(p.z + columnSpacing * 0.5, columnSpacing) - columnSpacing * 0.5;
  float vault = sdVault(vaultP, naveWidth + 1.0, ceilingHeight);

  vec3 archP = rp;
  archP.y -= columnHeight;
  vec3 sideArchP = vec3(abs(archP.x) - naveWidth, archP.y, archP.z);
  float arches = sdArch(sideArchP, 1.5, 2.0, 0.15);

  float naveArch = sdArch(archP, naveWidth * 1.8, 2.5, 0.2);
  arches = min(arches, naveArch);

  float stone = min(columns, min(tiles, min(walls, min(vault, arches))));

  objID = 1.0;

  if (windows < stone && windows < 0.5) {
    objID = 2.0;
  } else if (tiles == stone) {
    objID = 3.0;
  }

  float d = min(stone, windows);

  return d;
}

float trace(vec3 ro, vec3 rd) {
  float t = 0.0;
  for (int i = 0; i < 100; i++) {
    float h = map(ro + rd * t);
    if (abs(h) < 0.001 * (t * 0.25 + 1.0) || t > FAR) break;
    t += h * 0.8;
  }
  return t;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.005, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
  ));
}

float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0;
  float sca = 1.0;
  for (int i = 0; i < 5; i++) {
    float h = 0.01 + 0.12 * float(i);
    float d = map(pos + h * nor);
    occ += (h - d) * sca;
    sca *= 0.7;
  }
  return clamp(1.0 - 1.5 * occ, 0.0, 1.0);
}

vec3 stainedGlassColor(vec3 p) {
  float pattern = sin(p.y * 3.0) * cos(p.z * 2.0);
  pattern += sin(p.y * 5.0 + p.z * 3.0) * 0.5;

  vec3 col = mix(iGlassColor1, iGlassColor2, pattern * 0.5 + 0.5);

  float n = noise(p * 2.0);
  col = mix(col, vec3(1.0, 0.9, 0.7), n * 0.2);

  return col;
}

float lightBeam(vec3 p, vec3 lightPos, vec3 lightDir, float bassLevel) {
  vec3 toP = p - lightPos;
  float dist = length(toP);
  float angle = dot(normalize(toP), lightDir);

  float beamWidth = 0.7 - bassLevel * 0.15;
  float beam = smoothstep(beamWidth, 0.95, angle);
  beam *= exp(-dist * 0.1);
  beam *= (1.0 + bassLevel * 0.3);

  return beam;
}

void main() {
  vec2 uv = (vUv - vec2(0.5, 0.5)) / vec2(0.35, 0.65);

  float time = iGlobalTime * iSpeed * 0.5;
  float bassLevel = clamp(iLowFreq, 0.0, 1.0);
  float midLevel = clamp(iMidFreq, 0.0, 1.0);
  float highLevel = clamp(iHighFreq, 0.0, 1.0);

  vec3 ro = camPath(time);
  vec3 lk = camPath(time + 0.5);
  vec3 lp = ro + vec3(0.0, 2.0, 2.0);

  float FOV = 1.8;
  vec3 fwd = normalize(lk - ro);
  vec3 rgt = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, rgt);

  vec3 rd = normalize(fwd + FOV * (uv.x * rgt + uv.y * up));

  float t = trace(ro, rd);

  vec3 col = vec3(0.02, 0.02, 0.03);

  if (t < FAR) {
    float saveObjID = objID;
    vec3 pos = ro + rd * t;
    vec3 nor = calcNormal(pos);
    float columnSpacing = 4.0 * iColumnScale;
    float bay = floor(pos.z / columnSpacing + 0.5);
    float distanceInBays = ro.z / columnSpacing - bay;
    float delay = 0.39 * (1.0 - smoothstep(0.0, 5.0, distanceInBays));
    vec2 strike = impulse(delay);
    float echo = impulse(delay + 0.09).x;
    float vault = smoothstep(0.2, 3.3, pos.y) + 0.35 * abs(nor.x);
    vec3 light = mix(iGlassColor2, iLightColor, 0.55 + 0.35 * sin(bay * 2.4));

    if (saveObjID > 1.5 && saveObjID < 2.5) {
      vec3 glassCol = stainedGlassColor(pos);
      float pane = mix(iWarmth, iPresence, smoothstep(4.6, 5.5, pos.y));
      float side = step(0.0, pos.x);
      vec2 lamp = impulse(0.78 * delay + 0.06 * side + 0.09 * smoothstep(4.5, 5.4, pos.y));
      float glow = iGlassGlow * (0.24 + 0.38 * pane + 0.85 * lamp.x + 0.36 * lamp.y);
      vec3 enamel = mix(glassCol, vec3(0.84, 0.91, 1.0), 0.08 + 0.32 * lamp.x);
      col = enamel * glow * (0.68 + 0.32 * abs(nor.x));

    } else {
      vec3 li = normalize(lp - pos);
      float lDist = length(lp - pos);
      float atten = 1.0 / (1.0 + lDist * 0.05 + lDist * lDist * 0.01);

      float diff = max(dot(nor, li), 0.0);
      float spec = pow(max(dot(reflect(-li, nor), -rd), 0.0), 16.0);
      float ao = calcAO(pos, nor);
      vec3 matCol = iStoneColor;

      if (saveObjID > 2.5) {
        vec2 tileCoord = floor(pos.xz + 0.5);
        float checker = mod(tileCoord.x + tileCoord.y, 2.0);
        matCol = mix(iStoneColor * 0.7, iStoneColor * 1.2, checker);

        col = matCol * (diff * 0.6 + 0.4) * atten;
        col += iLightColor * spec * 0.3;
        col *= ao;

        float reflectPulse = 0.24 * bassLevel + 1.15 * echo;
        col += light * echo * 0.24 * exp(-abs(pos.x) * 0.65);
        vec3 reflectColor = mix(iGlassColor1, iGlassColor2, sin(pos.z * 0.5) * 0.5 + 0.5);
        float reflectPattern = sin(pos.x * 2.0) * sin(pos.z * 1.5) * 0.5 + 0.5;
        col += reflectColor * reflectPattern * reflectPulse * 0.3;

      } else {
        col = matCol * (diff * 0.5 + 0.3) * atten;
        col += iLightColor * spec * 0.2;
        col *= ao;

        float stoneNoise = noise(pos * 5.0);
        col *= 0.9 + stoneNoise * 0.2;

        float rim = 1.0 - max(dot(nor, -rd), 0.0);
        rim = pow(rim, 3.0);
        col += iLightColor * rim * (0.055 * bassLevel + 0.10 * strike.y);
        col += light * vault * (0.078 * strike.x + 0.035 * echo + 0.028 * iEnergy) * ao;
      }
    }

    float naveWidth = 3.0 * iColumnScale;

    float lampZ = bay * columnSpacing;
    float spill = exp(-1.2 * abs(pos.z - lampZ) - 0.52 * abs(pos.y - 4.7));
    float wall = smoothstep(naveWidth - 0.6, naveWidth + 1.0, abs(pos.x));
    col += mix(iGlassColor1, iGlassColor2, 0.36) * wall * spill * iGlassGlow * (0.08 + 0.48 * strike.x + 0.18 * echo);

    if (wall > 0.98 && abs(nor.x) > 0.95 && saveObjID < 1.5) {
      vec2 panel = vec2((pos.z - lampZ) / columnSpacing, (pos.y - 2.67) / 2.5);
      float frame = max(abs(panel.x) * 5.2, abs(panel.y) * 2.0);
      float inset = 1.0 - smoothstep(0.94, 1.0, frame);
      vec2 cells = (panel + vec2(0.19, 0.5)) * vec2(8.0, 5.0);
      vec2 lead = abs(fract(cells) - 0.5);
      float glass = 1.0 - smoothstep(0.39, 0.49, max(lead.x, lead.y));
      float row = clamp(floor(cells.y) * 0.25, 0.0, 1.0);
      vec2 flash = impulse(delay * 0.68 + row * 0.16 + 0.04 * step(0.0, pos.x));
      float band = mix(iLowFreq, iPresence, row);
      float power = 0.05 + 0.24 * band + 0.54 * flash.x + 0.26 * flash.y;
      vec3 tint = mix(iGlassColor1, iGlassColor2, 0.5 + 0.45 * sin(floor(cells.x) + 1.8 * floor(cells.y) + bay));
      col += mix(tint, vec3(0.78, 0.85, 1.0), 0.17) * inset * glass * power * iGlassGlow;
    }

    float leftBeam = lightBeam(pos, vec3(-naveWidth - 1.0, 4.5, lampZ), vec3(1.0, -0.3, 0.0), bassLevel);
    float rightBeam = lightBeam(pos, vec3(naveWidth + 1.0, 4.5, lampZ), vec3(-1.0, -0.3, 0.0), bassLevel);

    vec3 beamColor = mix(iGlassColor1, iGlassColor2, 0.5) * iGlassGlow;
    col += beamColor * (leftBeam + rightBeam) * (0.056 + bassLevel * 0.015 + strike.x * 0.042);

    float candleFlicker = 0.8 + 0.2 * sin(iGlobalTime * 10.0 + pos.z * 2.0);
    candleFlicker *= (1.0 + midLevel * 0.3);

    float candleDist = length(vec2(pos.x, mod(pos.z + 2.0, 4.0) - 2.0));
    float candleGlow = exp(-candleDist * 2.0) * candleFlicker;
    col += iLightColor * candleGlow * 0.15;
  }

  float fogDensity = iFog * (1.0 + 0.22 * iSub);
  float fogAmount = 1.0 - exp(-t * t / FAR / FAR * 10.0 * fogDensity);
  vec3 fogColor = mix(iStoneColor * 0.1, iLightColor * 0.1, 0.5);
  col = mix(col, fogColor, fogAmount);

  float dustBase = noise(vec3(uv * 10.0, iGlobalTime * 0.5)) * 0.02;
  float dustSparkle = noise(vec3(uv * 30.0, iGlobalTime * 2.0));
  dustSparkle = pow(dustSparkle, 12.0) * (0.12 * highLevel + 0.38 * iPercussion);
  float dust = dustBase + dustSparkle;
  col += iLightColor * dust * (1.0 + bassLevel);

  col /= 1.0 + max(0.0, max(col.r, max(col.g, col.b)) - 0.85);


  outColor = vec4(col, 1.0);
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
		if (!CSS.supports('color', color)) throw new Error(`Invalid Cathedral color: ${color}`);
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

type CathedralFrame = Required<CathedralOptions> & {
	readonly time: number;
	readonly signals: Float32Array;
};
type CathedralState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly vertexCount: number;
	readonly uniforms: Record<string, WebGLUniformLocation | null>;
};
function setupCathedral(canvas: HTMLCanvasElement): CathedralState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl)
		throw new Error(
			'Cathedral requires WebGL2. Enable browser graphics acceleration and reload Studio.',
		);
	const program = gl.createProgram();
	if (!program) throw new Error('Cathedral could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, vertexShader],
			[gl.FRAGMENT_SHADER, fragmentShader],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Cathedral could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
				throw new Error(`Cathedral shader compilation failed: ${gl.getShaderInfoLog(shader)}`);
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS))
			throw new Error(`Cathedral shader linking failed: ${gl.getProgramInfoLog(program)}`);
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Cathedral could not create a vertex buffer.');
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

		return {
			gl,
			program,
			buffer,
			vertexCount: data.length / 5,
			uniforms: Object.fromEntries(
				[
					'iGlobalTime',
					'iMusic',
					'iAspect',
					'iStoneColor',
					'iGlassColor1',
					'iGlassColor2',
					'iLightColor',
					'iSpeed',
					'iColumnScale',
					'iGlassGlow',
					'iFog',
				].map((name) => [name, gl.getUniformLocation(program, name)]),
			),
		};
	} catch (error) {
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}
function drawCathedral(state: CathedralState, frame: CathedralFrame) {
	const {gl, program, uniforms} = state;
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.iAspect, frame.width / frame.height);
	gl.uniform1f(uniforms.iGlobalTime, frame.time);
	gl.uniform4fv(uniforms.iMusic, frame.signals);
	gl.uniform3fv(uniforms.iStoneColor, linearColor(frame.stoneColor));
	gl.uniform3fv(uniforms.iGlassColor1, linearColor(frame.glassColor1));
	gl.uniform3fv(uniforms.iGlassColor2, linearColor(frame.glassColor2));
	gl.uniform3fv(uniforms.iLightColor, linearColor(frame.lightColor));
	gl.uniform1f(uniforms.iSpeed, bounded(frame.speed, 0.1, 2, 0.5));
	gl.uniform1f(uniforms.iColumnScale, bounded(frame.columnScale, 0.5, 2, 1));
	gl.uniform1f(uniforms.iGlassGlow, bounded(frame.glassGlow, 0.5, 5, 2));
	gl.uniform1f(uniforms.iFog, bounded(frame.fog, 0, 2, 1));
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.cullFace(gl.FRONT);
	gl.drawArrays(gl.TRIANGLES, 0, state.vertexCount);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error('Cathedral WebGL draw failed: ' + error);
}
function cleanupCathedral({gl, program, buffer}: CathedralState) {
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}
function CathedralCanvas(frame: CathedralFrame) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<CathedralState | null>(null);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupCathedral(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Cathedral WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			if (!current) return;
			cleanupCathedral(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, []);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Cathedral');
		try {
			drawCathedral(state.current, frame);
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

const CathedralContent: React.FC<Required<CathedralOptions> & {width: number; height: number}> = (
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
			<CathedralCanvas {...props} time={time} signals={signals} />
		</>
	);
};

const CathedralInner: React.FC<CathedralProps> = ({
	audioSrc = cathedralSchema.audioSrc.default,
	audioOffsetInSeconds = cathedralSchema.audioOffsetInSeconds.default,
	playAudio = cathedralSchema.playAudio.default,
	impact = cathedralSchema.impact.default,
	responseSmoothness = cathedralSchema.responseSmoothness.default,
	detail = cathedralSchema.detail.default,
	dynamics = cathedralSchema.dynamics.default,
	inputGainDb = cathedralSchema.inputGainDb.default,
	stoneColor = cathedralSchema.stoneColor.default,
	glassColor1 = cathedralSchema.glassColor1.default,
	glassColor2 = cathedralSchema.glassColor2.default,
	lightColor = cathedralSchema.lightColor.default,
	speed = cathedralSchema.speed.default,
	columnScale = cathedralSchema.columnScale.default,
	glassGlow = cathedralSchema.glassGlow.default,
	responsive = cathedralSchema.responsive.default,
	fog = cathedralSchema.fog.default,
	timeOffsetInSeconds = cathedralSchema.timeOffsetInSeconds.default,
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
			<CathedralContent
				key={audioSrc}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				impact={impact}
				responseSmoothness={responseSmoothness}
				detail={detail}
				dynamics={dynamics}
				inputGainDb={inputGainDb}
				stoneColor={stoneColor}
				glassColor1={glassColor1}
				glassColor2={glassColor2}
				lightColor={lightColor}
				speed={speed}
				columnScale={columnScale}
				glassGlow={glassGlow}
				responsive={responsive}
				fog={fog}
				timeOffsetInSeconds={timeOffsetInSeconds}
				width={drawingWidth}
				height={drawingHeight}
			/>
		</div>
	);
};
export const Cathedral = Interactive.create({
	Component: CathedralInner,
	layout: 'absolute-fill',
	componentName: '<Cathedral>',
	schema: cathedralSchema,
});
