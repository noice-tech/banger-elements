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

type EyeOptions = {
	readonly width?: number;
	readonly height?: number;
	readonly audioSrc?: string;
	readonly audioOffsetInSeconds?: number;
	readonly playAudio?: boolean;
	readonly inputGainDb?: number;
	readonly startColor?: string;
	readonly endColor?: string;
	readonly responsive?: number;
	readonly speed?: number;
	readonly dark?: boolean;
	readonly colorful?: boolean;
	readonly volume?: number;
	readonly amount?: number;
	readonly smoothness?: number;
	readonly bpm?: number;
	readonly timeOffsetInSeconds?: number;
};
type EyeProps = Omit<EyeOptions, 'width' | 'height'>;

const eyeSchema = {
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
	inputGainDb: {
		type: 'number',
		default: 0,
		min: -30,
		max: 30,
		step: 1,
		description: 'Visual gain in dB',
		hiddenFromList: false,
	},
	startColor: {type: 'color', default: '#0f5f7a', description: 'Theme color'},
	endColor: {type: 'color', default: '#db0791', description: 'Second color'},
	responsive: {
		type: 'number',
		default: 1,
		min: 0,
		max: 3,
		step: 0.1,
		description: 'Audio reactivity',
		hiddenFromList: false,
	},
	speed: {
		type: 'number',
		default: 1,
		min: 0.1,
		max: 2,
		step: 0.01,
		description: 'Speed acceleration',
		hiddenFromList: false,
	},
	dark: {type: 'boolean', default: false, description: 'Dark mode'},
	colorful: {type: 'boolean', default: false, description: 'Colorful mode'},
	volume: {
		type: 'number',
		default: 0.5,
		min: 0.1,
		max: 10,
		step: 0.1,
		description: 'Volume',
		hiddenFromList: false,
	},
	amount: {
		type: 'number',
		default: 50,
		min: 1,
		max: 70,
		step: 1,
		description: 'Amount',
		hiddenFromList: false,
	},
	smoothness: {
		type: 'number',
		default: 27,
		min: 1,
		max: 100,
		step: 1,
		description: 'Smoothness',
		hiddenFromList: false,
	},
	bpm: {
		type: 'number',
		default: 120,
		min: 1,
		max: 300,
		step: 1,
		description: 'Tempo (BPM)',
		hiddenFromList: false,
		keyframable: false,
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
		const handle = delayRender('Waiting for complete Eye audio history');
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
const bandRate = 60;
const bandFftSize = 2048;
const bandRangeDb = 18;
const bandPeakSeconds = 6;
const bandPeakDecayDbPerSecond = 2;
const bandPeakStep = 4;
const audioBandRanges = [
	{from: 40, to: 140, floorDb: -42, releaseSeconds: 0.3},
	{from: 300, to: 2000, floorDb: -45, releaseSeconds: 0.25},
	{from: 4000, to: 12000, floorDb: -55, releaseSeconds: 0.15},
] as const;
const bandWindow = Float64Array.from(
	{length: bandFftSize},
	(_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / bandFftSize),
);
const bandReversed = Uint16Array.from({length: bandFftSize}, (_, index) => {
	let reversed = 0;
	for (let bit = 1; bit < bandFftSize; bit <<= 1)
		reversed = (reversed << 1) | (index & bit ? 1 : 0);
	return reversed;
});
const bandCos = Float64Array.from({length: bandFftSize / 2}, (_, index) =>
	Math.cos((2 * Math.PI * index) / bandFftSize),
);
const bandSin = Float64Array.from(
	{length: bandFftSize / 2},
	(_, index) => -Math.sin((2 * Math.PI * index) / bandFftSize),
);
const silentBandLevels = audioBandRanges.map(() => -120);
const bandLevelCache = new Map<string, number[]>();
function bandLevels(audioData: MediaUtilsAudioData, offset: number, tap: number) {
	const time = tap / bandRate;
	if (time < 0 || time >= audioData.durationInSeconds) return silentBandLevels;
	const key = `${audioData.resultId}:${offset}:${tap}`;
	const cached = bandLevelCache.get(key);
	if (cached) return cached;
	const samples = audioData.channelWaveforms[0];
	const start = Math.floor((time - offset) * audioData.sampleRate) - bandFftSize / 2;
	const real = new Float64Array(bandFftSize);
	const imaginary = new Float64Array(bandFftSize);
	for (let index = 0; index < bandFftSize; index++)
		real[bandReversed[index]] = (samples[start + index] ?? 0) * bandWindow[index];
	for (let size = 2; size <= bandFftSize; size <<= 1) {
		const half = size >> 1;
		const stride = bandFftSize / size;
		for (let block = 0; block < bandFftSize; block += size)
			for (let index = 0; index < half; index++) {
				const a = block + index;
				const b = a + half;
				const cos = bandCos[index * stride];
				const sin = bandSin[index * stride];
				const re = real[b] * cos - imaginary[b] * sin;
				const im = real[b] * sin + imaginary[b] * cos;
				real[b] = real[a] - re;
				imaginary[b] = imaginary[a] - im;
				real[a] += re;
				imaginary[a] += im;
			}
	}
	const binWidth = audioData.sampleRate / bandFftSize;
	const levels = audioBandRanges.map(({from, to}) => {
		let power = 0;
		const end = Math.min(bandFftSize / 2, Math.ceil(to / binWidth));
		for (let bin = Math.ceil(from / binWidth); bin < end; bin++)
			power += real[bin] * real[bin] + imaginary[bin] * imaginary[bin];
		return 10 * Math.log10((power * 16) / (bandFftSize * bandFftSize) + 1e-12);
	});
	if (bandLevelCache.size >= 4096) bandLevelCache.clear();
	bandLevelCache.set(key, levels);
	return levels;
}
function audioBands(
	audioData: MediaUtilsAudioData,
	offset: number,
	time: number,
	inputGainDb: number,
) {
	if (time < 0 || time >= audioData.durationInSeconds) return audioBandRanges.map(() => 0);
	const now = Math.floor(time * bandRate + 1e-6);
	const gain = bounded(inputGainDb, -30, 30, 0);
	return audioBandRanges.map(({floorDb, releaseSeconds}, band) => {
		let reference = Math.max(floorDb, bandLevels(audioData, offset, now)[band]);
		const first = now - bandPeakSeconds * bandRate;
		for (
			let tap = first - (first % bandPeakStep);
			tap <= now + bandPeakSeconds * bandRate;
			tap += bandPeakStep
		)
			reference = Math.max(
				reference,
				bandLevels(audioData, offset, tap)[band] -
					(Math.abs(now - tap) / bandRate) * bandPeakDecayDbPerSecond,
			);
		const releaseTaps = Math.round(releaseSeconds * bandRate);
		let envelope = 0;
		for (let step = 0; step <= releaseTaps; step++) {
			const level = bandLevels(audioData, offset, now - step)[band];
			const value = (level - reference + bandRangeDb + gain) / bandRangeDb;
			envelope = Math.max(envelope, Math.min(1, value) - step / releaseTaps);
		}
		return envelope;
	});
}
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
uniform sampler2D iTexture;
uniform sampler2D iSoundTexture;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;

uniform float iBpm;
uniform float iLowFreq;
uniform float iMidFreq;
uniform float iHighFreq;
uniform float iSpeed;
uniform float iSmooth;
uniform float iIntensity;
uniform float iVolume;
uniform float iAmount;

uniform bool iColorful;
uniform bool iStatic;
uniform bool iDark;

uniform vec3 iStartColor;
uniform vec3 iEndColor;

in vec2 vUv;
out vec4 outColor;

vec2 iResolution = vec2(1920.0, 1080.0);


#define PI              3.141592654
#define TAU             (2.0*PI)
#define TIME            iGlobalTime
#define TTIME           (TAU*TIME)
#define RESOLUTION      iResolution
#define ROT(a)          mat2(cos(a), sin(a), -sin(a), cos(a))
#define BPERIOD         5.6
#define PCOS(x)         (0.5+ 0.5*cos(x))
#define BPM             iBpm

const vec4 hsv2rgb_K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + hsv2rgb_K.xyz) * 6.0 - hsv2rgb_K.www);
  return c.z * mix(hsv2rgb_K.xxx, clamp(p - hsv2rgb_K.xxx, 0.0, 1.0), c.y);
}
#define HSV2RGB(c)  (c.z * mix(hsv2rgb_K.xxx, clamp(abs(fract(c.xxx + hsv2rgb_K.xyz) * 6.0 - hsv2rgb_K.www) - hsv2rgb_K.xxx, 0.0, 1.0), c.y))

const vec3 std_gamma        = vec3(2.2);

float g_th = 0.0;
float g_hf = 0.0;

float g_bass = 0.0;
float g_mid = 0.0;
float g_high = 0.0;

vec2 g_vx = vec2(0.0);
vec2 g_vy = vec2(0.0);

vec2 g_wx = vec2(0.0);
vec2 g_wy = vec2(0.0);

// https://iquilezles.org/articles/smin
float pmin(float a, float b, float k) {
  float h = clamp( 0.5+0.5*(b-a)/k, 0.0, 1.0 );
  return mix( b, a, h ) - k*h*(1.0-h);
}

float pmax(float a, float b, float k) {
  return -pmin(-a, -b, k);
}

float pabs(float a, float k) {
  return -pmin(-a, a, k);
}

float hash(float co) {
  return fract(sin(co*12.9898) * 13758.5453);
}

vec4 alphaBlend(vec4 back, vec4 front) {
  float w = front.w + back.w*(1.0-front.w);
  vec3 xyz = (front.xyz*front.w + back.xyz*back.w*(1.0-front.w))/w;
  return w > 0.0 ? vec4(xyz, w) : vec4(0.0);
}

vec3 alphaBlend(vec3 back, vec4 front) {
  return mix(back, front.xyz, front.w);
}

float tanh_approx(float x) {
  float x2 = x*x;
  return clamp(x*(iSmooth + x2)/(27.0+9.0*x2), -1.0, 1.0);
}

// https://mercury.sexy/hg_sdf/
float mod1(inout float p, float size) {
  float halfsize = size*0.5;
  float c = floor((p + halfsize)/size);
  p = mod(p + halfsize, size) - halfsize;
  return c;
}

vec2 toPolar(vec2 p) {
  return vec2(length(p), atan(p.y, p.x));
}

vec2 toRect(vec2 p) {
  return vec2(p.x*cos(p.y), p.x*sin(p.y));
}

float modMirror1(inout float p, float size) {
  float halfsize = size*0.5;
  float c = floor((p + halfsize)/size);
  p = mod(p + halfsize,size) - halfsize;
  p *= mod(c, 2.0)*2.0 - 1.0;
  return c;
}

float smoothKaleidoscope(inout vec2 p, float sm, float rep) {
  vec2 hp = p;

  vec2 hpp = toPolar(hp);
  float rn = modMirror1(hpp.y, TAU/rep);

  float sa = PI/rep - pabs(PI/rep - abs(hpp.y), sm);
  hpp.y = sign(hpp.y)*(sa);

  hp = toRect(hpp);

  p = hp;

  return rn;
}

float circle(vec2 p, float r) {
  return length(p) - r;
}

// Based on: https://iquilezles.org/articles/distfunctions2d
float vesica(vec2 p, vec2 sz) {
  if (sz.x < sz.y) {
    sz = sz.yx;
  } else {
    p  = p.yx;
  }
  vec2 sz2 = sz*sz;
  float d  = (sz2.x-sz2.y)/(2.0*sz.y);
  float r  = sqrt(sz2.x+d*d);
  float b  = sz.x;
  p = abs(p);
  return ((p.y-b)*d>p.x*b) ? length(p-vec2(0.0,b))
                           : length(p-vec2(-d,0.0))-r;
}

float outerEye(vec2 p, float th) {
  float a  = mix(0.0, 1.0, smoothstep(0.995, 1.0, cos(th+TTIME/BPERIOD)));
  const float w = 1.14;
  float h = mix(0.48, 0.05, a);
  float d0 =  vesica(p, vec2(w, h));
  return d0;
}

const vec2 iris_center = vec2(0.0, 0.28);
vec4 completeEye(vec2 p, float th) {
  const float iris_outer = 0.622;
  float iris_inner = 0.285 * (1.0 + 0.3 * g_bass);

  float t0 = abs(0.9*p.x);
  t0 *= t0;
  t0 *= t0;
  t0 *= t0;
  t0 = clamp(t0, 0.0, 1.0);
  float dt0 = mix(0.0125, -0.0025, t0);

  vec2 p0 = p;
  float d0 = outerEye(p, th);
  float d5 = d0;

  vec2 p1 = p;
  p1 -= iris_center;
  float d1 = circle(p1, iris_outer);
  d1 = max(d1,d0+dt0);
  float d6 = d1;

  vec2 p2 = p;
  p2 -= vec2(0.155, 0.35);
  float d2 = circle(p2, 0.065);

  vec2 p3 = p;
  p3 -= iris_center;
  p3 = toPolar(p3);
  float n3 = mod1(p3.x, 0.05);
  float d3 = abs(p3.x)-0.0125*(1.0-1.0*length(p1));

  vec2 p4 = p;
  p4 -= iris_center;
  float d4 = circle(p4, iris_inner);

  d3 = max(d3,-d4);

  d1 = pmax(d1,-d2, 0.0125);
  d1 = max(d1,-d3);

  d0 = abs(d0)-dt0;

  float d = d0;
  d = pmin(d, d1, 0.0125);
  return vec4(d, d6, d5, max(d4, d6));
}

vec3 offset(float z) {
  float a = z;
  vec2 p = (-0.1) * (vec2(cos(a), sin(a*sqrt(2.0))) + vec2(cos(a*sqrt(0.75)), sin(a*sqrt(0.5))));
  return vec3(p, z);
}

vec3 doffset(float z) {
  float eps = 0.1;
  return 0.5*(offset(z + eps) - offset(z - eps))/eps;
}

vec3 ddoffset(float z) {
  float eps = 0.1;
  return 0.125*(doffset(z + eps) - doffset(z - eps))/eps;
}

float noise(vec2 p) {
  float a = sin(p.x);
  float b = sin(p.y);
  float c = 0.5 + 0.5*cos(p.x + p.y);
  float d = mix(a, b, c);
  return d;
}

// https://iquilezles.org/articles/fbm
float fbm(vec2 p, float aa) {
  const mat2 frot = mat2(0.80, 0.60, -0.60, 0.80);

  float f = 0.0;
  float a = 1.0;
  float s = 0.0;
  float m = 2.0;
  for (int x = 0; x < 4; ++x) {
    f += a*noise(p);
    p = frot*p*m;
    m += 0.01;
    s += a;
    a *= aa;
  }
  return f/s;
}

// https://iquilezles.org/articles/warp
float warp(vec2 p, out vec2 v, out vec2 w) {
  float f = smoothstep(-0.1, 0.0, completeEye(p, g_th).x);
  float rep = iAmount;
  float sm = 0.125*0.5*60.0/rep;
  float n = smoothKaleidoscope(p, sm, rep);
  p.y += TIME*0.125+1.5*g_th;

  g_hf = f;
  vec2 pp = p;

  vec2 vx = g_vx;
  vec2 vy = g_vy;

  vec2 wx = g_wx;
  vec2 wy = g_wy;


  float aa = iVolume;


  v = vec2(fbm(p + vx, aa), fbm(p + vy, aa))*f;
  w = vec2(fbm(p + 3.0*v + wx, aa), fbm(p + 3.0*v + wy, aa))*f;

  return -tanh_approx(fbm(p + 2.25*w, aa)*f);
}

vec3 normal(vec2 p) {
  vec2 v;
  vec2 w;
  vec2 e = vec2(4.0/RESOLUTION.y, 0);

  vec3 n;
  n.x = warp(p + e.xy, v, w) - warp(p - e.xy, v, w);
  n.y = 2.0*e.x;
  n.z = warp(p + e.yx, v, w) - warp(p - e.yx, v, w);

  return normalize(n);
}

void compute_globals() {

  vec2 vx = vec2(0.0, 0.0);
  vec2 vy = vec2(3.2, 1.3);

  vec2 wx = vec2(1.7, 9.2);
  vec2 wy = vec2(8.3, 2.8);

  vx *= ROT(TTIME/1000.0);
  vy *= ROT(TTIME/900.0);

  wx *= ROT(TTIME/800.0);
  wy *= ROT(TTIME/700.0);

  g_vx = vx;
  g_vy = vy;

  g_wx = wx;
  g_wy = wy;
}

vec3 weird(vec2 p) {
  const vec3 up  = vec3(0.0, 1.0, 0.0);
  const vec3 lp1 = 1.0*vec3(1.0, 1.25, 1.0);
  const vec3 lp2 = 1.0*vec3(-1.0, 2.5, 1.0);

  vec3 ro = vec3(0.0, 10.0, 0.0);
  vec3 pp = vec3(p.x, 0.0, p.y);

  vec2 v;
  vec2 w;

  float h  = warp(p, v, w);
  float hf = g_hf;
  vec3  n  = normal(p);

  vec3 lcol1 = hsv2rgb(vec3(0.7, 0.5, 1.0));
  vec3 lcol2 = hsv2rgb(vec3(0.4, 0.5, 1.0));
  vec3 po  = vec3(p.x, 0.0, p.y);
  vec3 rd  = normalize(po - ro);

  vec3 ld1 = normalize(lp1 - po);
  vec3 ld2 = normalize(lp2 - po);

  float diff1 = max(dot(n, ld1), 0.0);
  float diff2 = max(dot(n, ld2), 0.0);

  vec3  ref   = reflect(rd, n);
  float ref1  = max(dot(ref, ld1), 0.0);
  float ref2  = max(dot(ref, ld2), 0.0);

  vec3 col1 = vec3(0.1, 0.7, 0.8).xzy;
  vec3 col2 = vec3(0.7, 0.3, 0.5).zyx;

  float a = length(p);
  vec3 col = vec3(0.0);
  if (!iDark) {
    col += hsv2rgb(vec3(fract(-0.1*TIME+0.125*a+(0.5 + 0.15 * g_mid)*v.x+0.125 *w.x), abs(0.5 +tanh_approx(v.y*w.y)), tanh_approx(0.1 + abs(v.y-w.y))));
    if (iColorful) {
      col -= 0.5*(length(v)*col1 + length(w)*col2*1.0);
    } else {
      col /= 8.;
      col += (0.5 + 0.45 * g_bass)*(length(v)*iStartColor + length(w)*iEndColor*1.0);
    }


  } else {
    col -= 0.5*hsv2rgb(vec3(fract(0.3*TIME+0.25*a+(0.5 + 0.15 * g_mid)*v.x), 0.85, abs(tanh_approx(v.y))));
    col -= (0.5 + 0.3 * g_bass)*hsv2rgb(vec3(fract(-0.5*TIME+0.25*a+0.125*w.x), 0.85, abs(tanh_approx(w.y))));
  }

  col += (0.5 + 0.5 * g_high)*lcol1*pow(ref1, 20.0);
  col += 0.5*lcol2*pow(ref2, 10.0);
  col *= hf;


  return col;
}

vec4 plane3(vec3 ro, vec3 rd, vec3 pp, vec3 off, float aa, float n) {
  float h = hash(n+1234.4);
  float th = TAU*h;
  g_th = th;
  float s = 1.*mix(0.2, 0.3, h);

  vec3 hn;
  vec2 p = (pp-off*vec3(1.0, 1.0, 0.0)).xy;
  p *= ROT(0.2*mix(-1.0, 1.0, h));
  p /= s;
  float lp = length(p);
  p -= -iris_center;
  const float lw = 0.005;
  vec4 de = completeEye(p, th)*s;
  float ax = smoothstep(-aa, aa, de.x);
  float ay = smoothstep(-aa, aa, de.y);
  float az = smoothstep(-aa, aa, -de.z);
  float aw = smoothstep(-aa, aa, 0.0125*(de.w+0.025));

  float df = 1.0-tanh_approx(0.5*lp);
  vec3 acol = vec3(df);
  vec3 icol = weird(p);
  vec3 ecol = mix(vec3(0.0), vec3(1.0), ax);
  vec3 bcol = mix(icol, ecol, az*0.5*df);
  vec4 col = vec4(bcol, aw);

  return col;
}

vec4 plane(vec3 ro, vec3 rd, vec3 pp, vec3 off, float aa, float n) {
  return plane3(ro, rd, pp, off, aa, n);
}


vec3 skyColor(vec3 ro, vec3 rd) {
  float ld = max(dot(rd, vec3(0.0, 0.0, 1.0)), 0.0);
  vec3 baseCol = 1.0*vec3(2.0, 1.0, 3.0)*(pow(ld, 100.0));
  return vec3(baseCol);
}

vec3 color(vec3 ww, vec3 uu, vec3 vv, vec3 ro, vec2 p) {
  float lp = length(p);
  vec2 np = p + 1.0/RESOLUTION.xy;
  const float per = 10.0;
  float rdd = (1.0+0.5*lp*tanh_approx(lp+0.9*PCOS(per*p.x)*PCOS(per*p.y)));
  vec3 rd = normalize(p.x*uu + p.y*vv + rdd*ww);
  vec3 nrd = normalize(np.x*uu + np.y*vv + rdd*ww);

  const float planeDist = 1.0-0.0;
  const int furthest = 4;
  const int fadeFrom = max(furthest-3, 0);
  const float fadeDist = planeDist*float(furthest - fadeFrom);
  float nz = floor(ro.z / planeDist);

  vec3 skyCol = skyColor(ro, rd);

  vec4 acol = vec4(0.0);
  const float cutOff = 0.95;
  bool cutOut = false;

  for (int i = 1; i <= furthest; ++i) {
    float pz = planeDist*nz + planeDist*float(i);

    float pd = (pz - ro.z)/rd.z;

    if (pd > 0.0 && acol.w < cutOff) {
      vec3 pp = ro + rd*pd;
      vec3 npp = ro + nrd*pd;

      float aa = 3.0*length(pp - npp);

      vec3 off = offset(pp.z);

      vec4 pcol = plane(ro, rd, pp, off, aa, nz+float(i));

      float nz = pp.z-ro.z;
      float fadeIn = exp(-2.5*max((nz - planeDist*float(fadeFrom))/fadeDist, 0.0));
      float fadeOut = smoothstep(0.0, planeDist*0.1, nz);
      pcol.xyz = mix(skyCol, pcol.xyz, (fadeIn));
      pcol.w *= fadeOut;

      pcol = clamp(pcol, 0.0, 1.0);

      acol = alphaBlend(pcol, acol);
    } else {
      cutOut = true;
      break;
    }

  }

  vec3 col = alphaBlend(skyCol, acol);
  return col;
}

vec3 postProcess(vec3 col, vec2 q) {
  col = clamp(col, 0.0, 1.0);
  col = pow(col, 1.0/std_gamma);
  col = col*0.6+0.4*col*col*(3.0-2.0*col);
  col = mix(col, vec3(dot(col, vec3(0.33))), -0.4);
  return col;
}

vec3 effect(vec2 p, vec2 q) {
  compute_globals();

  float tm  = (TIME*0.5*BPM/60.0 ) * 0.965 * iSpeed;
  vec3 ro   = offset(tm);
  vec3 dro  = doffset(tm);
  vec3 ddro = ddoffset(tm);

  vec3 ww = normalize(dro);
  vec3 uu = normalize(cross(normalize(vec3(0.0,1.0,0.0)+ddro), ww));
  vec3 vv = normalize(cross(ww, uu));

  vec3 col = color(ww, uu, vv, ro, p);
  return col;
}

void main() {
  g_bass = pow(clamp(iLowFreq, 0.0, 1.0), 1.5) * iIntensity;
  g_mid = clamp(iMidFreq, 0.0, 1.0) * iIntensity;
  g_high = clamp(iHighFreq, 0.0, 1.0) * iIntensity;
  vec2 uv = (vUv - vec2(.39, .32)) / vec2(0.2, 0.4);
	vec2 q = uv;
  vec2 p = -1. + 2. * q;

  vec3 col = effect(p, q);
  col = postProcess(col, q);


  outColor = vec4(col, 1.0);
}`;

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
		if (!CSS.supports('color', color)) throw new Error(`Invalid Eye color: ${color}`);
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

type EyeFrame = Pick<
	Required<EyeOptions>,
	| 'startColor'
	| 'endColor'
	| 'responsive'
	| 'speed'
	| 'dark'
	| 'colorful'
	| 'volume'
	| 'amount'
	| 'smoothness'
	| 'bpm'
> & {
	readonly width: number;
	readonly height: number;
	readonly time: number;
	readonly bands: readonly number[];
	readonly textureSrc?: string;
};
type EyeState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly vertexCount: number;
	readonly uniforms: Record<
		| 'iGlobalTime'
		| 'iLowFreq'
		| 'iMidFreq'
		| 'iHighFreq'
		| 'iAspect'
		| 'iStartColor'
		| 'iEndColor'
		| 'iIntensity'
		| 'iSpeed'
		| 'iDark'
		| 'iColorful'
		| 'iVolume'
		| 'iAmount'
		| 'iSmooth'
		| 'iBpm',
		WebGLUniformLocation | null
	>;
};
function setupEye(canvas: HTMLCanvasElement): EyeState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl)
		throw new Error('Eye requires WebGL2. Enable browser graphics acceleration and reload Studio.');
	const program = gl.createProgram();
	if (!program) throw new Error('Eye could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, vertexShader],
			[gl.FRAGMENT_SHADER, fragmentShader],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Eye could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
				throw new Error(`Eye shader compilation failed: ${gl.getShaderInfoLog(shader)}`);
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS))
			throw new Error(`Eye shader linking failed: ${gl.getProgramInfoLog(program)}`);
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Eye could not create a vertex buffer.');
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
			uniforms: {
				iGlobalTime: gl.getUniformLocation(program, 'iGlobalTime'),
				iLowFreq: gl.getUniformLocation(program, 'iLowFreq'),
				iMidFreq: gl.getUniformLocation(program, 'iMidFreq'),
				iHighFreq: gl.getUniformLocation(program, 'iHighFreq'),
				iAspect: gl.getUniformLocation(program, 'iAspect'),
				iStartColor: gl.getUniformLocation(program, 'iStartColor'),
				iEndColor: gl.getUniformLocation(program, 'iEndColor'),
				iIntensity: gl.getUniformLocation(program, 'iIntensity'),
				iSpeed: gl.getUniformLocation(program, 'iSpeed'),
				iDark: gl.getUniformLocation(program, 'iDark'),
				iColorful: gl.getUniformLocation(program, 'iColorful'),
				iVolume: gl.getUniformLocation(program, 'iVolume'),
				iAmount: gl.getUniformLocation(program, 'iAmount'),
				iSmooth: gl.getUniformLocation(program, 'iSmooth'),
				iBpm: gl.getUniformLocation(program, 'iBpm'),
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
function drawEye(state: EyeState, frame: EyeFrame) {
	const {gl, program, uniforms} = state;
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.iAspect, frame.width / frame.height);
	gl.uniform1f(uniforms.iGlobalTime, frame.time);
	gl.uniform1f(uniforms.iLowFreq, frame.bands[0] ?? 0);
	gl.uniform1f(uniforms.iMidFreq, frame.bands[1] ?? 0);
	gl.uniform1f(uniforms.iHighFreq, frame.bands[2] ?? 0);
	gl.uniform3fv(uniforms.iStartColor, linearColor(frame.startColor));
	gl.uniform3fv(uniforms.iEndColor, linearColor(frame.endColor));
	gl.uniform1f(uniforms.iIntensity, bounded(frame.responsive, 0, 3, 1));
	gl.uniform1f(uniforms.iSpeed, bounded(frame.speed, 0.1, 2, 1));
	gl.uniform1i(uniforms.iDark, Number(frame.dark));
	gl.uniform1i(uniforms.iColorful, Number(frame.colorful));
	gl.uniform1f(uniforms.iVolume, bounded(frame.volume, 0.1, 10, 0.5));
	gl.uniform1f(uniforms.iAmount, bounded(frame.amount, 1, 70, 50));
	gl.uniform1f(uniforms.iSmooth, bounded(frame.smoothness, 1, 100, 27));
	gl.uniform1f(uniforms.iBpm, bounded(frame.bpm, 1, 300, 120));
	gl.disable(gl.BLEND);
	gl.disable(gl.DEPTH_TEST);
	gl.enable(gl.CULL_FACE);
	gl.cullFace(gl.FRONT);
	gl.drawArrays(gl.TRIANGLES, 0, state.vertexCount);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error(`Eye WebGL draw failed: ${error}`);
}
function cleanupEye(state: EyeState) {
	const {gl, program, buffer} = state;
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}
function EyeCanvas(frame: EyeFrame) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<EyeState | null>(null);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupEye(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Eye WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			if (!current) return;
			cleanupEye(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, []);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Eye');
		try {
			drawEye(state.current, frame);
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

const EyeContent: React.FC<Required<EyeOptions> & {width: number; height: number}> = (props) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const offsetFrames = Math.round(bounded(props.audioOffsetInSeconds, 0, 86400, 0) * fps);
	const [audioShift, setAudioShift] = useState(0);
	const sourceTime = (frame + offsetFrames + audioShift) / fps;
	const time = frame / fps + bounded(props.timeOffsetInSeconds, 0, 86400, 0);
	const {audioData, dataOffsetInSeconds} = useVisualizerAudio(props.audioSrc, sourceTime, fps);
	const bands = audioBands(
		audioData ?? silentAudio,
		dataOffsetInSeconds,
		sourceTime,
		props.inputGainDb,
	);
	return (
		<>
			<AudioLayer
				name="Audio"
				src={props.audioSrc}
				enabled={props.playAudio}
				offsetFrames={offsetFrames}
				onShift={setAudioShift}
			/>
			<EyeCanvas {...props} time={time} bands={bands} />
		</>
	);
};
const EyeInner: React.FC<EyeProps> = ({
	audioSrc = eyeSchema.audioSrc.default,
	audioOffsetInSeconds = eyeSchema.audioOffsetInSeconds.default,
	playAudio = eyeSchema.playAudio.default,
	inputGainDb = eyeSchema.inputGainDb.default,
	startColor = eyeSchema.startColor.default,
	endColor = eyeSchema.endColor.default,
	responsive = eyeSchema.responsive.default,
	speed = eyeSchema.speed.default,
	dark = eyeSchema.dark.default,
	colorful = eyeSchema.colorful.default,
	volume = eyeSchema.volume.default,
	amount = eyeSchema.amount.default,
	smoothness = eyeSchema.smoothness.default,
	bpm = eyeSchema.bpm.default,
	timeOffsetInSeconds = eyeSchema.timeOffsetInSeconds.default,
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
			<EyeContent
				key={`${audioSrc}`}
				width={drawingWidth}
				height={drawingHeight}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				inputGainDb={inputGainDb}
				startColor={startColor}
				endColor={endColor}
				responsive={responsive}
				speed={speed}
				dark={dark}
				colorful={colorful}
				volume={volume}
				amount={amount}
				smoothness={smoothness}
				bpm={bpm}
				timeOffsetInSeconds={timeOffsetInSeconds}
			/>
		</div>
	);
};
export const Eye = Interactive.create({
	Component: EyeInner,
	layout: 'absolute-fill',
	componentName: '<Eye>',
	schema: eyeSchema,
});
