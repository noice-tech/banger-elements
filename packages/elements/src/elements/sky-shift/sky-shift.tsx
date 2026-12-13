import {
	makeHtmlInCanvasPresentation,
	type HtmlInCanvasShaderDrawParams,
	type TransitionPresentation,
	type TransitionPresentationComponentProps,
} from '@remotion/transitions';
import {
	ALL_FORMATS,
	AudioBufferSink,
	Input,
	MATROSKA,
	UrlSource,
	WEBM,
	type InputAudioTrack,
} from 'mediabunny';
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
	AbsoluteFill,
	Easing,
	getRemotionEnvironment,
	Html5Audio,
	Internals,
	random,
	Sequence,
	useDelayRender,
	useVideoConfig,
} from 'remotion';

export type SkyShiftImage = {
	readonly src: string;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
};

export type SkyShiftView = {
	readonly x: number;
	readonly y: number;
	readonly size: number;
};

export type SkyShiftProps = {
	readonly style?: 'satellite' | 'digital';
	readonly environment?: 'coast' | 'islands' | 'mountains' | 'city';
	readonly seed?: number;
	readonly colors?: readonly string[];
	readonly terrainScale?: number;
	readonly roughness?: number;
	readonly detail?: number;
	readonly images?: readonly SkyShiftImage[];
	readonly from?: SkyShiftView;
	readonly to?: SkyShiftView;
	readonly background?: string;
	readonly clouds?: number;
	readonly haze?: number;
	readonly traffic?: number;
	readonly distance?: number;
	readonly zoom?: readonly [from: number, till: number];
	readonly speed?: number;
	readonly handoffInSeconds?: number;
	readonly steps?: number;
	readonly rotation?: number;
	readonly motionBlur?: number;
	readonly grade?: number;
	readonly tint?: number;
	readonly tintColor?: string;
	readonly bloom?: number;
	readonly blur?: number;
	readonly audio?: string;
	readonly audioOffsetInSeconds?: number;
	readonly reactivity?: number;
	readonly sound?: string;
	readonly soundVolume?: number;
};

type ShaderProps = SkyShiftProps & {
	readonly bitmaps: readonly ImageBitmap[];
	readonly reaction: readonly number[];
	readonly fps: number;
};

const satellitePalettes = {
	coast: ['#1d7f73', '#56704a', '#c2baa8', '#c6c7c1'],
	islands: ['#1696a0', '#4f7a45', '#d8cfb8', '#cfcdc4'],
	mountains: ['#1f5f6e', '#4a5f3d', '#8d8577', '#b8b4aa'],
	city: ['#1f6f72', '#53684a', '#b3ab9a', '#c0c0ba'],
} as const;
const digitalPalette = ['#07040f', '#ff2d87', '#22d3ee', '#7c3aed'] as const;

/** Default `colors` for a style and environment, in the order `colors` expects. */
export const skyShiftColors = (
	style: SkyShiftProps['style'] = 'satellite',
	environment: SkyShiftProps['environment'] = 'coast',
): readonly string[] =>
	style === 'digital'
		? digitalPalette
		: (satellitePalettes[environment] ?? satellitePalettes.coast);

const environments = {
	coast: [0.5, 0.75, 0.55, 0.55],
	islands: [0.56, 0.45, 0.25, 0.85],
	mountains: [0.36, 1, 0.15, 0.7],
	city: [0.42, 0.3, 1, 0.3],
} as const;

/** The Sky Shift sound: three whooshes up, a hum over the world, three whooshes down and a hit. */
export const SKY_SHIFT_SOUND = 'https://media.banger-elements.dev/sfx/sky-shift.0409321dc2.mp3';

const HANDOFF_SECONDS = 0.4;
const HANDOFF_MAX_SHARE = 0.3;
const SOUND_DESCENT_STARTS_AT_SECONDS = 4.8;
const SOUND_HIT_AT_SECONDS = 7.05;
const SOUND_FADE_SECONDS = 0.08;
const PROPS_OUTSIDE_WORLD = new Set(['bitmaps', 'reaction', 'sound', 'soundVolume']);
const TINT = 0.5;
const TINT_COLOR = '#ff8a3d';
const BLOOM = 0.5;
const BLUR = 0.5;
const RISE_END = 0.36;
const TRAVEL_END = 0.64;
const TRAVEL_HALF = 0.16;
const LAUNCH_LIFT = 1.3;
const GROUND_ZOOM = 16;
const SCENE_BLUR_GAIN = 1.8;
const SNAP_SHARE = 0.68;
const HOLD_DRIFT = 0.08;
const PLATE_MARGIN = 1.15;
const PLATE_TEXEL = 1.1;
const PLATE_SLOTS = 6;
const ROAD_UNIT = PLATE_SLOTS + 2;
const LAYER_UNIT = ROAD_UNIT + PLATE_SLOTS;
const CAR_PIXEL_LIMIT = 0.0055;
const IMAGE_SLOTS = 4;
const MAX_SAMPLES = 28;
const MAX_PLATE_SIZE = 4096;
const PLATE_BUDGET = 320 * 1024 * 1024;
const NOISE_SIZE = 256;
const SILENT_REACTION = [0, 0, 0, 0] as const;
const KICK_PUSH = 0.035;
const MID_EXPOSURE = 0.08;
const HIGH_CONTRAST = 0.12;
const RELEASE_DELAY_MS = 10_000;
const NO_BITMAPS: readonly ImageBitmap[] = [];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (edge0: number, edge1: number, value: number) => {
	const t = clamp01((value - edge0) / (edge1 - edge0));
	return t * t * (3 - 2 * t);
};
function bounded(value: number | undefined, min: number, max: number, fallback: number) {
	return value !== undefined && Number.isFinite(value)
		? Math.min(max, Math.max(min, value))
		: fallback;
}

const jumpShareFor = (
	handoffInSeconds: number | undefined,
	fps: number,
	durationInFrames: number,
) =>
	bounded(
		(bounded(handoffInSeconds, 0, 60, HANDOFF_SECONDS) * fps) / Math.max(1, durationInFrames - 1),
		0.02,
		HANDOFF_MAX_SHARE,
		0.1,
	);

const snapEase = Easing.bezier(0.5, 0, 0.1, 1);
const glideEase = Easing.bezier(0.5, 0, 0.2, 1);
const liftEase = Easing.bezier(0.55, 0, 0.2, 1);

type View = {readonly x: number; readonly y: number; readonly size: number};
type Route = {
	readonly from: View;
	readonly to: View;
	readonly fromLevel: number;
	readonly toLevel: number;
	readonly topLevel: number;
	readonly steps: number;
	readonly rotation: number;
	readonly width: number;
	readonly height: number;
	readonly jumpShare: number;
	readonly stepMoveShare: number;
	readonly travelHalfShare: number;
};
type Camera = {
	readonly x: number;
	readonly y: number;
	readonly scale: number;
	readonly level: number;
	readonly bearing: number;
};
type Bounds = {
	readonly minX: number;
	readonly minY: number;
	readonly maxX: number;
	readonly maxY: number;
};

function planRoute(
	natural: {readonly from: View; readonly to: View},
	options: {
		zoom: readonly [number, number];
		speed: number;
		jumpShare: number;
		steps: number;
		rotation: number;
		width: number;
		height: number;
	},
): Route {
	const {width, height, steps, rotation, speed, jumpShare} = options;
	const short = Math.min(width, height);
	const [zoomFrom, zoomTill] = options.zoom;
	const ground = 2 ** (GROUND_ZOOM - zoomFrom);
	const from = {...natural.from, size: natural.from.size * ground};
	const to = {...natural.to, size: natural.to.size * ground};
	const fromLevel = Math.log2(from.size / short);
	const toLevel = Math.log2(to.size / short);
	const naturalLevel = Math.log2(Math.max(natural.from.size, natural.to.size) / short);
	return {
		from,
		to,
		fromLevel,
		toLevel,
		topLevel: Math.max(naturalLevel + GROUND_ZOOM - zoomTill, Math.max(fromLevel, toLevel) + 1),
		steps,
		rotation,
		width,
		height,
		jumpShare,
		stepMoveShare: Math.min(1, Math.max(0.2, SNAP_SHARE / speed)),
		travelHalfShare: Math.min(0.5 - jumpShare, Math.max(0.06, TRAVEL_HALF / speed)),
	};
}

function snapped(t: number, steps: number, share: number) {
	const u = clamp01(t);
	if (steps < 1) return glideEase(clamp01(u / Math.min(1, share / SNAP_SHARE)));
	const step = Math.min(steps - 1, Math.floor(u * steps));
	const snap = snapEase(clamp01((u * steps - step) / share));
	return mix((step + snap) / steps, u, HOLD_DRIFT);
}

function cameraAt(route: Route, progress: number): Camera {
	const t = clamp01(progress);
	const {jumpShare: share, stepMoveShare, travelHalfShare: half} = route;
	const launch = liftEase(clamp01(t / share));
	const landing = liftEase(clamp01((t - 1 + share) / share));
	const rise = snapped((t - share) / (RISE_END - share), route.steps, stepMoveShare);
	const descent = snapped((t - TRAVEL_END) / (1 - share - TRAVEL_END), route.steps, stepMoveShare);
	const travel = glideEase(clamp01((t - 0.5 + half) / (2 * half)));
	const arc = Math.sin(Math.PI * travel) * 0.25;
	const level =
		t < 0.5
			? route.fromLevel -
				LAUNCH_LIFT * (1 - launch) +
				(route.topLevel - route.fromLevel) * rise +
				arc
			: route.toLevel -
				LAUNCH_LIFT * landing +
				(route.topLevel - route.toLevel) * (1 - descent) +
				arc;
	return {
		x: mix(route.from.x, route.to.x, travel),
		y: mix(route.from.y, route.to.y, travel),
		scale: 2 ** level,
		level,
		bearing: route.rotation * (0.25 * rise + 0.5 * travel + 0.25 * descent),
	};
}

function sceneCoverAt(route: Route, progress: number) {
	const t = clamp01(progress);
	const share = route.jumpShare;
	if (t < 0.5) return 1 - smooth(0.22, 0.7, liftEase(clamp01(t / share)));
	return smooth(0.3, 0.78, liftEase(clamp01((t - 1 + share) / share)));
}

function tintAt(route: Route, progress: number) {
	const ends = Math.min(clamp01(progress), 1 - clamp01(progress));
	const share = route.jumpShare;
	return smooth(0, share, ends) * (1 - smooth(share, share * 2.5, ends));
}

function reactionAt(world: World, progress: number) {
	return world.reactivity * smooth(0, 0.12, Math.min(progress, 1 - progress));
}

function glareAt(route: Route, progress: number) {
	const ends = Math.min(clamp01(progress), 1 - clamp01(progress)) / route.jumpShare;
	return smooth(0, 0.6, ends) * (1 - smooth(0.6, 1.8, ends));
}

function footprint(camera: Camera, width: number, height: number, scale = camera.scale): Bounds {
	const halfWidth = width * 0.5 * scale;
	const halfHeight = height * 0.5 * scale;
	const cos = Math.abs(Math.cos(camera.bearing));
	const sin = Math.abs(Math.sin(camera.bearing));
	const reachX = cos * halfWidth + sin * halfHeight;
	const reachY = sin * halfWidth + cos * halfHeight;
	return {
		minX: camera.x - reachX,
		minY: camera.y - reachY,
		maxX: camera.x + reachX,
		maxY: camera.y + reachY,
	};
}

function union(a: Bounds, b: Bounds): Bounds {
	return {
		minX: Math.min(a.minX, b.minX),
		minY: Math.min(a.minY, b.minY),
		maxX: Math.max(a.maxX, b.maxX),
		maxY: Math.max(a.maxY, b.maxY),
	};
}

function overlaps(a: Bounds, b: Bounds) {
	return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}

type PlateSpec = {
	readonly key: string;
	readonly bounds: Bounds;
	readonly width: number;
	readonly height: number;
	readonly level: number;
	readonly firstUse: number;
};

type Footprint = {readonly bounds: Bounds; readonly firstUse: number};

function merge(a: Footprint, b: Footprint): Footprint {
	return {bounds: union(a.bounds, b.bounds), firstUse: Math.min(a.firstUse, b.firstUse)};
}

function clusterFootprints(footprints: Footprint[]) {
	const clusters: Footprint[] = [];
	for (const next of footprints) {
		const last = clusters.at(-1);
		if (last && overlaps(last.bounds, next.bounds))
			clusters[clusters.length - 1] = merge(last, next);
		else clusters.push(next);
	}
	for (let merged = true; merged;) {
		merged = false;
		for (let a = 0; a < clusters.length && !merged; a++)
			for (let b = a + 1; b < clusters.length && !merged; b++)
				if (overlaps(clusters[a].bounds, clusters[b].bounds)) {
					clusters[a] = merge(clusters[a], clusters[b]);
					clusters.splice(b, 1);
					merged = true;
				}
	}
	return clusters;
}

function planPlates(route: Route, maxSize: number): PlateSpec[] {
	const cameras = Array.from({length: 241}, (_, index) => cameraAt(route, index / 240));
	const base = Math.min(...cameras.map((camera) => camera.level));
	const highest = Math.max(...cameras.map((camera) => camera.level));
	const count = Math.ceil(highest - base) + 2;
	const plates = Array.from({length: count}, (_, index) => {
		const level = base + index;
		const top = index === count - 1;
		const footprints = cameras.flatMap((camera, firstUse) =>
			top || (camera.level > level - 0.8 && camera.level < level + 1.6)
				? [
						{
							firstUse,
							bounds: footprint(
								camera,
								route.width,
								route.height,
								2 ** Math.min(camera.level, level) * PLATE_MARGIN * (top ? 1.4 : 1),
							),
						},
					]
				: [],
		);
		return clusterFootprints(footprints).map(({bounds, firstUse}) => {
			const spanX = bounds.maxX - bounds.minX;
			const spanY = bounds.maxY - bounds.minY;
			const texel = Math.max(2 ** level * PLATE_TEXEL, spanX / maxSize, spanY / maxSize);
			const width = Math.max(16, Math.ceil(spanX / texel));
			const height = Math.max(16, Math.ceil(spanY / texel));
			return {
				key: [level, bounds.minX, bounds.minY, bounds.maxX, bounds.maxY, width, height].join(':'),
				bounds,
				width,
				height,
				level,
				firstUse,
			};
		});
	}).flat();
	return plates.sort((a, b) => a.firstUse - b.firstUse || a.level - b.level);
}

function inscribedView(image: SkyShiftImage, aspect: number): View {
	return {
		x: image.x + image.width / 2,
		y: image.y + image.height / 2,
		size: Math.min(image.width / Math.max(1, aspect), image.height / Math.max(1, 1 / aspect)),
	};
}

function validView(view: SkyShiftView | undefined): View | null {
	if (!view) return null;
	if (![view.x, view.y, view.size].every(Number.isFinite) || view.size <= 0) return null;
	return {x: view.x, y: view.y, size: view.size};
}

function validImages(images: readonly SkyShiftImage[] | undefined) {
	return (images ?? []).filter(
		(image) =>
			typeof image.src === 'string' &&
			image.src.length > 0 &&
			[image.x, image.y, image.width, image.height].every(Number.isFinite) &&
			image.width > 0 &&
			image.height > 0,
	);
}

let colorContext: OffscreenCanvasRenderingContext2D | null = null;
const colorCache = new Map<string, readonly [number, number, number]>();
function linearColor(value: string | undefined, fallback: string) {
	const key = `${value ?? ''}|${fallback}`;
	const cached = colorCache.get(key);
	if (cached) return cached;
	colorContext ??= new OffscreenCanvas(1, 1).getContext('2d', {willReadFrequently: true});
	if (!colorContext) return [0.5, 0.5, 0.5] as const;
	colorContext.clearRect(0, 0, 1, 1);
	colorContext.fillStyle = fallback;
	if (value) colorContext.fillStyle = value;
	colorContext.fillRect(0, 0, 1, 1);
	const [r, g, b] = colorContext.getImageData(0, 0, 1, 1).data;
	const color = [(r / 255) ** 2, (g / 255) ** 2, (b / 255) ** 2] as const;
	colorCache.set(key, color);
	return color;
}

type World = {
	readonly key: string;
	readonly route: Route;
	readonly terrainUnit: number;
	readonly routeKey: string;
	readonly digital: boolean;
	readonly procedural: boolean;
	readonly palette: readonly (readonly [number, number, number])[];
	readonly fallback: readonly [number, number, number];
	readonly seedOffset: readonly [number, number];
	readonly shape: readonly [number, number, number, number];
	readonly land: readonly number[];
	readonly anchors: readonly [number, number, number, number];
	readonly seaward: readonly [number, number, number, number];
	readonly harbor: number;
	readonly images: readonly SkyShiftImage[];
	readonly clouds: number;
	readonly haze: number;
	readonly traffic: number;
	readonly motionBlur: number;
	readonly grade: number;
	readonly tint: number;
	readonly tintColor: readonly [number, number, number];
	readonly bloom: number;
	readonly blur: number;
	readonly reactivity: number;
};

function resolveWorld(
	props: ShaderProps,
	width: number,
	height: number,
	durationInFrames: number,
): World {
	const style = props.style === 'digital' ? 'digital' : 'satellite';
	const environment =
		props.environment && props.environment in environments ? props.environment : 'coast';
	const seed = Math.round(bounded(props.seed, -1e6, 1e6, 1));
	const images = validImages(props.images);
	const aspect = width / height;
	const angle = random(`world-jump-${seed}-heading`) * Math.PI * 2;
	const distance = bounded(props.distance, 1, 200, 8);
	const fallbackFrom = images[0] ? inscribedView(images[0], aspect) : {x: 0, y: 0, size: 1};
	const from = validView(props.from) ?? fallbackFrom;
	const fallbackTo = images.length
		? inscribedView(images[images.length - 1], aspect)
		: {x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, size: 1};
	const to = validView(props.to) ?? fallbackTo;
	const heading = Math.atan2(to.y - from.y, to.x - from.x);
	const seaA = heading + Math.PI + (random(`world-jump-${seed}-sea-a`) - 0.5) * 1.8;
	const seaB = heading + (random(`world-jump-${seed}-sea-b`) - 0.5) * 1.8;
	const zoomFrom = bounded(props.zoom?.[0], 12, 20, GROUND_ZOOM);
	const route = planRoute(
		{from, to},
		{
			zoom: [zoomFrom, bounded(props.zoom?.[1], 4, zoomFrom, 12)],
			speed: bounded(props.speed, 0.5, 2, 1),
			jumpShare: jumpShareFor(props.handoffInSeconds, props.fps, durationInFrames),
			steps: Math.round(bounded(props.steps, 0, 5, 3)),
			rotation: (bounded(props.rotation, -180, 180, 30) * Math.PI) / 180,
			width,
			height,
		},
	);
	const defaults = skyShiftColors(style, environment);
	const palette = defaults.map((color, index) => linearColor(props.colors?.[index], color));
	const background = props.background ?? 'procedural';
	const procedural = background === 'procedural';
	const blend = palette[style === 'digital' ? 0 : 1];
	const fallback = procedural
		? ([
				mix(palette[0][0], blend[0], 0.5),
				mix(palette[0][1], blend[1], 0.5),
				mix(palette[0][2], blend[2], 0.5),
			] as const)
		: linearColor(background, '#101418');
	const world = {
		route,
		terrainUnit: from.size,
		digital: style === 'digital',
		procedural,
		palette,
		fallback,
		seedOffset: [
			50 + random(`world-jump-${seed}-x`) * 900,
			50 + random(`world-jump-${seed}-y`) * 900,
		] as const,
		shape: [
			1 / bounded(props.terrainScale, 0.1, 10, 1),
			bounded(props.roughness, 0, 1, 0.5),
			bounded(props.detail, 0, 1, 0.6),
			seed,
		] as const,
		land: environments[environment],
		anchors: [0, 0, (to.x - from.x) / from.size, (to.y - from.y) / from.size] as const,
		seaward: [Math.cos(seaA), Math.sin(seaA), Math.cos(seaB), Math.sin(seaB)] as const,
		harbor: style === 'satellite' && environment !== 'mountains' ? 1 : 0,
		images,
		clouds: bounded(props.clouds, 0, 1, 0.5),
		haze: bounded(props.haze, 0, 1, 0.5),
		traffic: procedural ? bounded(props.traffic, 0, 1, 0) : 0,
		motionBlur: bounded(props.motionBlur, 0, 2, 0.75),
		grade: bounded(props.grade, 0, 1, 0.8),
		tint: bounded(props.tint, 0, 1, TINT),
		tintColor: linearColor(props.tintColor, TINT_COLOR),
		bloom: bounded(props.bloom, 0, 3, BLOOM),
		blur: bounded(props.blur, 0, 1, BLUR),
		reactivity: bounded(props.reactivity, 0, 3, 1),
	};
	return {
		...world,
		routeKey: JSON.stringify(route),
		key: JSON.stringify([
			from.x,
			from.y,
			world.terrainUnit,
			world.anchors,
			world.digital,
			world.procedural,
			world.palette,
			world.seedOffset,
			world.shape,
			world.land,
			world.traffic > 0,
		]),
	};
}

let noiseData: Uint8Array | null = null;
function cloudNoise() {
	if (noiseData) return noiseData;
	const gradients = Array.from({length: NOISE_SIZE}, (_, index) => {
		const angle = random(`world-jump-cloud-${index}`) * Math.PI * 2;
		return [Math.cos(angle), Math.sin(angle)] as const;
	});
	const corner = (x: number, y: number, period: number, dx: number, dy: number) => {
		const column = ((x % period) + period) % period;
		const row = ((y % period) + period) % period;
		const [gx, gy] = gradients[(column * 73 + row * 151 + period * 37) % NOISE_SIZE];
		return gx * dx + gy * dy;
	};
	const perlin = (x: number, y: number, period: number) => {
		const x0 = Math.floor(x);
		const y0 = Math.floor(y);
		const fx = x - x0;
		const fy = y - y0;
		const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
		const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
		return mix(
			mix(corner(x0, y0, period, fx, fy), corner(x0 + 1, y0, period, fx - 1, fy), u),
			mix(
				corner(x0, y0 + 1, period, fx, fy - 1),
				corner(x0 + 1, y0 + 1, period, fx - 1, fy - 1),
				u,
			),
			v,
		);
	};
	const values = new Float32Array(NOISE_SIZE * NOISE_SIZE);
	for (let index = 0; index < values.length; index++) {
		const x = (index % NOISE_SIZE) / NOISE_SIZE;
		const y = Math.floor(index / NOISE_SIZE) / NOISE_SIZE;
		let value = 0;
		for (let octave = 0; octave < 5; octave++) {
			const period = 4 * 2 ** octave;
			value += perlin(x * period, y * period, period) * 0.5 ** octave;
		}
		values[index] = value;
	}
	const order = Uint32Array.from(values.keys()).sort((a, b) => values[a] - values[b]);
	const data = new Uint8Array(values.length);
	order.forEach((index, rank) => {
		data[index] = Math.round((rank / (order.length - 1)) * 255);
	});
	noiseData = data;
	return data;
}

const vertexShader = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const worldGlsl = `const vec2 SUN = vec2(-0.62, -0.78);
const vec3 SHADE = vec3(0.38, 0.5, 0.66);
const float DISTRICT_SIZE = 0.85;
const float ARTERIAL = 0.0075;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hash22(i) * 2.0 - 1.0, f);
  float b = dot(hash22(i + vec2(1.0, 0.0)) * 2.0 - 1.0, f - vec2(1.0, 0.0));
  float c = dot(hash22(i + vec2(0.0, 1.0)) * 2.0 - 1.0, f - vec2(0.0, 1.0));
  float d = dot(hash22(i + vec2(1.0, 1.0)) * 2.0 - 1.0, f - vec2(1.0, 1.0));
  return 0.5 + 0.9 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p, float frequency, float count) {
  float sum = 0.0;
  float amplitude = 0.5;
  float total = 0.0;
  vec2 q = p * frequency;
  int layers = int(ceil(clamp(count, 0.0, 9.0)));
  for (int i = 0; i < layers; i++) {
    float weight = clamp(count - float(i), 0.0, 1.0);
    sum += amplitude * mix(0.5, noise(q), weight);
    total += amplitude;
    q = mat2(0.8, -0.6, 0.6, 0.8) * q * 2.03 + vec2(17.1, 9.7);
    amplitude *= 0.5;
  }
  float rest = 2.0 * amplitude * (1.0 - exp2(float(layers) - 9.0));
  return (sum + 0.5 * rest) / (total + rest);
}
float near(vec2 p, float radius) {
  vec2 a = p - anchors.xy;
  vec2 b = p - anchors.zw;
  return exp(-min(dot(a, a), dot(b, b)) / (radius * radius));
}
vec2 turn(vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec3 tone(vec3 color) {
  return color * color;
}

struct District {
  vec2 cell;
  float border;
  float angle;
  float kind;
  vec2 block;
  float street;
  float avenue;
  float trees;
  vec2 edge;
  float edgeAcross;
  float edgeSeed;
};

vec2 districtPoint(vec2 cell) {
  return cell + 0.15 + 0.7 * hash22(cell + seedOffset * 0.13);
}

float cityCore(vec2 p) {
  vec2 q = p * shape.x + seedOffset + 53.1;
  return smoothstep(0.52, 0.66, fbm(q, 0.35, 3.0)) + near(p, 0.75) * (0.3 + 0.6 * (land.z + harbor * 0.15));
}

District districtAt(vec2 p) {
  vec2 q = p / DISTRICT_SIZE;
  vec2 base = floor(q);
  float best = 1e9;
  vec2 nearest = vec2(0.0);
  vec2 owner = base;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = base + vec2(float(x), float(y));
      vec2 offset = districtPoint(cell) - q;
      float gapSq = dot(offset, offset);
      if (gapSq < best) {
        best = gapSq;
        nearest = offset;
        owner = cell;
      }
    }
  }
  float border = 1e9;
  vec2 edge = vec2(1.0, 0.0);
  vec2 neighbor = owner;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = base + vec2(float(x), float(y));
      vec2 offset = districtPoint(cell) - q;
      vec2 between = offset - nearest;
      if (dot(between, between) > 1e-6) {
        float gap = dot(0.5 * (offset + nearest), normalize(between));
        if (gap < border) {
          border = gap;
          edge = normalize(between);
          neighbor = cell;
        }
      }
    }
  }
  District d;
  d.cell = owner;
  d.border = border * DISTRICT_SIZE;
  bool lower = owner.x < neighbor.x || (owner.x == neighbor.x && owner.y < neighbor.y);
  float flip = lower ? 1.0 : -1.0;
  d.edge = edge * flip;
  d.edgeAcross = -d.border * flip;
  d.edgeSeed = hash12((lower ? owner : neighbor) * 3.17 + (lower ? neighbor : owner) * 7.73 + seedOffset);
  vec2 h = hash22(owner * 1.37 + seedOffset * 0.71);
  float core = cityCore(districtPoint(owner) * DISTRICT_SIZE);
  float heading = fract(seedOffset.y * 0.0137) * 1.5708;
  d.angle = heading + (h.x < 0.65 ? 0.0 : (h.x - 0.82) * 1.4);
  d.kind = core > 0.72 ? 2.0 : core > 0.4 ? (h.y < 0.22 ? 3.0 : 1.0) : (h.y < 0.07 ? 3.0 : 0.0);
  float stretch = mix(0.88, 1.15, fract(h.y * 7.7));
  if (d.kind == 0.0) {
    d.block = vec2(0.105, 0.046) * stretch;
    d.street = 0.0032;
    d.avenue = 0.0055;
    d.trees = 0.42;
  } else if (d.kind == 1.0) {
    d.block = vec2(0.078, 0.056) * stretch;
    d.street = 0.0038;
    d.avenue = 0.006;
    d.trees = 0.24;
  } else if (d.kind == 2.0) {
    d.block = vec2(0.06, 0.052) * stretch;
    d.street = 0.0042;
    d.avenue = 0.0065;
    d.trees = 0.14;
  } else {
    d.block = vec2(0.15, 0.095) * stretch;
    d.street = 0.0045;
    d.avenue = 0.0065;
    d.trees = 0.06;
  }
  return d;
}

struct Grid {
  vec2 district;
  float kind;
  float angle;
  vec2 block;
};

Grid neonGrid(vec2 p) {
  Grid grid;
  vec2 warp = vec2(noise(p * 0.45 + seedOffset), noise(p * 0.45 + seedOffset + 3.3)) - 0.5;
  grid.district = floor(p / 2.6 + warp * 0.7);
  vec2 dh = hash22(grid.district + seedOffset);
  grid.kind = dh.y < 0.62 ? 0.0 : dh.y < 0.88 ? 1.0 : 2.0;
  grid.angle = (dh.x - 0.5) * 1.3;
  grid.block = vec2(0.115, 0.085) * (grid.kind == 0.0 ? mix(0.7, 1.0, dh.x) : grid.kind == 1.0 ? 1.15 : 1.6);
  return grid;
}`;

const generatorShader = `#version 300 es
precision highp float;
uniform vec2 origin;
uniform vec2 span;
uniform vec2 size;
uniform float texel;
uniform vec2 seedOffset;
uniform vec4 shape;
uniform vec4 land;
uniform vec4 anchors;
uniform vec4 seaward;
uniform float harbor;
uniform int digital;
uniform vec3 palette[4];
layout(location = 0) out vec4 outputColor;
layout(location = 1) out vec4 roadMask;

const vec3 LIGHT = vec3(-0.45, -0.57, 0.69);
vec2 carMask = vec2(0.0);

${worldGlsl}
float octaves(float frequency) {
  float nyquist = log2(0.5 / (texel * shape.x * frequency)) + 1.0;
  return clamp(nyquist, 1.0, 3.0 + 6.0 * shape.z);
}
float ridged(vec2 p, float frequency, float count) {
  float sum = 0.0;
  float amplitude = 0.5;
  float total = 0.0;
  vec2 q = p * frequency;
  int layers = int(ceil(clamp(count, 0.0, 8.0)));
  for (int i = 0; i < layers; i++) {
    float weight = clamp(count - float(i), 0.0, 1.0);
    float n = 1.0 - abs(noise(q) * 2.0 - 1.0);
    sum += amplitude * mix(0.42, n * n, weight);
    total += amplitude;
    q = mat2(0.8, -0.6, 0.6, 0.8) * q * 2.07 + vec2(3.7, 11.3);
    amplitude *= 0.5;
  }
  float rest = 2.0 * amplitude * (1.0 - exp2(float(layers) - 8.0));
  return (sum + 0.42 * rest) / (total + rest);
}
float fine(vec2 p, float frequency) {
  float visible = clamp(0.5 / (texel * frequency) - 0.5, 0.0, 1.0);
  return visible > 0.0 ? mix(0.5, noise(p * frequency), visible) : 0.5;
}
vec3 relief(vec2 p, float shift) {
  vec2 q = p * shape.x + seedOffset;
  float warpCount = max(1.0, min(4.0, octaves(0.03) - shift));
  vec2 warp = vec2(fbm(q, 0.03, warpCount), fbm(q + vec2(5.2, 1.3), 0.03, warpCount)) - 0.5;
  float continent = fbm(q + warp * 16.0, 0.05, max(1.0, octaves(0.05) - shift));
  float home = near(p, 2.8);
  continent = mix(continent, max(continent, land.x + 0.07), home);
  if (harbor > 0.0) {
    vec2 a = p - anchors.xy;
    vec2 b = p - anchors.zw;
    float acrossA = dot(a, seaward.xy);
    float acrossB = dot(b, seaward.zw);
    float alongA = dot(a, vec2(-seaward.y, seaward.x));
    float alongB = dot(b, vec2(-seaward.w, seaward.z));
    float wa = exp(-alongA * alongA / 7.0 - acrossA * acrossA / (acrossA > 0.0 ? 40.0 : 3.0));
    float wb = exp(-alongB * alongB / 7.0 - acrossB * acrossB / (acrossB > 0.0 ? 40.0 : 3.0));
    float shoreA = clamp((0.42 - acrossA) * 0.08, -0.14, 0.1);
    float shoreB = clamp((0.42 - acrossB) * 0.08, -0.14, 0.1);
    float wiggle = (fbm(q + vec2(9.1, 3.3), 1.6, max(1.0, octaves(1.6) - shift)) - 0.5) * 0.05;
    float waterfront = land.x + (wa * shoreA + wb * shoreB) / max(wa + wb, 1e-4) + wiggle;
    continent = mix(continent, waterfront, harbor * clamp(max(wa, wb) * 1.3, 0.0, 1.0));
  }
  float inland = smoothstep(land.x + 0.03, land.x + 0.2, continent);
  float rock = inland * land.y * (1.0 - home * 0.92);
  float ridges = ridged(q + warp * 5.0, 0.2, max(1.0, octaves(0.2) - shift));
  float hills = fbm(q + vec2(41.0, 7.0), 0.8, max(1.0, octaves(0.8) - shift)) - 0.5;
  float height = continent + rock * ridges * (0.16 + 0.32 * shape.y)
    + hills * 0.05 * (0.4 + shape.y) * inland;
  return vec3(height, rock * ridges, home);
}

struct Lot {
  float road;
  float curb;
  float kind;
  float building;
  float edge;
  float height;
  float park;
  float seed;
  float green;
  float lineGap;
  float avenueGap;
  float blockSize;
  vec2 local;
};

Lot cityAt(vec2 p) {
  Lot lot;
  Grid grid = neonGrid(p);
  vec2 district = grid.district;
  float kind = grid.kind;
  lot.kind = kind;
  vec2 block = grid.block;
  vec2 local = turn(p, grid.angle) / block;
  vec2 id = floor(local);
  vec2 f = fract(local);
  float left = mod(id.x, 4.0) < 0.5 ? 0.011 : 0.0052;
  float right = mod(id.x + 1.0, 4.0) < 0.5 ? 0.011 : 0.0052;
  float top = mod(id.y, 3.0) < 0.5 ? 0.0095 : 0.0048;
  float bottom = mod(id.y + 1.0, 3.0) < 0.5 ? 0.0095 : 0.0048;
  vec2 toEdge = min(f, 1.0 - f) * block;
  lot.lineGap = min(toEdge.x, toEdge.y);
  float avenueX = min(mod(id.x, 4.0) < 0.5 ? f.x * block.x : 1e3, mod(id.x + 1.0, 4.0) < 0.5 ? (1.0 - f.x) * block.x : 1e3);
  float avenueY = min(mod(id.y, 3.0) < 0.5 ? f.y * block.y : 1e3, mod(id.y + 1.0, 3.0) < 0.5 ? (1.0 - f.y) * block.y : 1e3);
  lot.avenueGap = min(avenueX, avenueY);
  lot.blockSize = min(block.x, block.y);
  vec2 inner = f * block - vec2(left, top);
  vec2 innerSize = block - vec2(left + right, top + bottom);
  float inside = min(min(inner.x, inner.y), min(innerSize.x - inner.x, innerSize.y - inner.y));
  lot.road = 1.0 - smoothstep(-texel * 0.6, texel * 0.6, inside);
  lot.curb = (1.0 - smoothstep(0.0016, 0.0016 + texel, inside)) * (1.0 - lot.road);
  vec2 bh = hash22(id + district * 17.0 + seedOffset);
  lot.park = step(bh.x, kind == 2.0 ? 0.02 : 0.07);
  lot.green = step(kind == 0.0 ? 0.35 : kind == 1.0 ? 0.8 : 0.9, fract(bh.x * 13.1));
  vec2 count = kind == 0.0
    ? vec2(2.0 + floor(bh.y * 3.0), 2.0)
    : vec2(1.0 + floor(bh.y * 2.0), 1.0 + floor(fract(bh.y * 7.3) * 2.0));
  vec2 cell = clamp(inner / innerSize, 0.0, 0.9999) * count;
  vec2 lotId = floor(cell);
  vec2 lf = fract(cell);
  vec2 lh = hash22(lotId + id * 13.0 + district * 7.0 + seedOffset);
  float margin = kind == 0.0 ? mix(0.14, 0.26, lh.x) : mix(0.03, 0.12, lh.x);
  vec2 lotSize = innerSize / count;
  vec2 edgeDistance = min(lf - margin, 1.0 - margin - lf) * lotSize;
  float building = min(edgeDistance.x, edgeDistance.y);
  lot.edge = building;
  lot.building = smoothstep(-texel * 0.6, texel * 0.6, building) * (1.0 - lot.road) * (1.0 - lot.park);
  lot.building *= step(0.08, lh.y);
  lot.height = kind == 1.0 ? mix(0.6, 2.2, fract(lh.y * 5.1)) : mix(0.15, 0.5, fract(lh.y * 5.1));
  lot.seed = fract(lh.x * 11.7 + lh.y * 3.1);
  lot.local = lf;
  return lot;
}

const float SHADOW_LENGTH = 0.85;
const float WALK = 0.0016;

float box(float gap, float halfWidth) {
  float reach = 0.5 * texel;
  return max(0.0, min(gap + reach, halfWidth) - max(gap - reach, -halfWidth)) / texel;
}
float band(float gap, float halfWidth, float period) {
  return mix(box(gap, halfWidth), min(1.0, 2.0 * halfWidth / period), smoothstep(0.3, 0.8, texel / period));
}
float fill(float inside) {
  return clamp(inside / texel + 0.5, 0.0, 1.0);
}
float resolved(float size, float low, float high) {
  return smoothstep(low, high, size / texel);
}
float grain(vec2 p, float frequency) {
  float visible = clamp(0.9 / (texel * frequency) - 0.5, 0.0, 1.0);
  return visible > 0.0 ? (noise(p * frequency) - 0.5) * visible : 0.0;
}
float speckle(vec2 p) {
  return grain(p, 230.0) * 0.5 + grain(p, 800.0) * 0.4 + grain(p, 2600.0) * 0.35 + grain(p, 7600.0) * 0.3;
}

struct Site {
  float road;
  float wide;
  float walk;
  float curbGap;
  float present;
  float green;
  float building;
  float built;
  float height;
  float seed;
  float lotSeed;
  vec2 lotOrigin;
  vec4 partA;
  vec4 partB;
  vec2 heights;
  vec2 roofUv;
  vec2 roofSize;
  float roofInside;
  float outside;
  float pool;
  float parking;
  vec2 parkingPosition;
  float lotDetail;
};

Site siteAt(vec2 p, District d, float urban) {
  Site s;
  vec2 local = turn(p, -d.angle) + d.cell * 0.37;
  vec2 cellPosition = local / d.block;
  vec2 id = floor(cellPosition);
  vec2 blockPosition = (cellPosition - id) * d.block;
  float left = mod(id.x, 4.0) < 0.5 ? d.avenue : d.street;
  float right = mod(id.x + 1.0, 4.0) < 0.5 ? d.avenue : d.street;
  float top = mod(id.y, 3.0) < 0.5 ? d.avenue : d.street;
  float bottom = mod(id.y + 1.0, 3.0) < 0.5 ? d.avenue : d.street;
  float gapX = min(blockPosition.x, d.block.x - blockPosition.x);
  float gapY = min(blockPosition.y, d.block.y - blockPosition.y);
  float halfX = blockPosition.x < d.block.x * 0.5 ? left : right;
  float halfY = blockPosition.y < d.block.y * 0.5 ? top : bottom;
  float roadX = band(gapX, halfX, d.block.x);
  float roadY = band(gapY, halfY, d.block.y);
  float arterial = band(d.border, ARTERIAL, DISTRICT_SIZE);
  s.road = max(max(roadX, roadY), arterial);
  s.wide = max(max(halfX > d.street ? roadX : 0.0, halfY > d.street ? roadY : 0.0), arterial);
  s.walk = max(max(band(gapX, halfX + WALK, d.block.x), band(gapY, halfY + WALK, d.block.y)), band(d.border, ARTERIAL + WALK, DISTRICT_SIZE));
  s.walk = max(s.walk - s.road, 0.0);
  s.curbGap = min(min(gapX - halfX, gapY - halfY), d.border - ARTERIAL);
  vec2 innerMin = vec2(left, top) + WALK;
  vec2 innerSize = max(d.block - innerMin - vec2(right, bottom) - WALK, vec2(0.002));
  vec2 inner = blockPosition - innerMin;
  vec2 bh = hash22(id + d.cell * 31.7 + seedOffset);
  s.present = step(bh.y, urban * 1.7 - 0.35) * step(ARTERIAL + WALK, d.border);
  s.green = step(hash12(floor(id / vec2(2.0, 3.0)) + d.cell * 5.1 + seedOffset), d.kind == 2.0 ? 0.06 : d.kind == 3.0 ? 0.02 : 0.035);
  float kind = d.kind;
  float use = fract(bh.x * 13.7 + bh.y * 5.3);
  float openBlock = kind == 1.0 ? step(use, 0.12) : kind == 2.0 ? step(use, 0.14) : kind == 3.0 ? step(use, 0.1) : 0.0;
  float lowBlock = kind == 2.0 ? step(0.14, use) * step(use, 0.4) : 0.0;
  float bigBlock = kind == 1.0 ? step(0.12, use) * step(use, 0.22) : 0.0;
  float row = step(0.5, inner.y / innerSize.y);
  float rowHash = fract(bh.x * 3.7 + row * 0.53);
  vec2 count = kind == 0.0 ? vec2(max(1.0, floor(innerSize.x / mix(0.0085, 0.0125, rowHash))), 2.0)
    : bigBlock > 0.5 ? vec2(1.0)
    : kind == 1.0 ? vec2(2.0 + floor(rowHash * 4.0), 2.0)
    : kind == 2.0 ? vec2(1.0 + floor(bh.x * 2.0), 1.0 + floor(fract(bh.x * 5.3) * 2.0))
    : vec2(1.0 + floor(bh.x * 2.0), 1.0 + floor(fract(bh.x * 5.3) * 1.6));
  vec2 lotPosition = clamp(inner / innerSize, 0.0, 0.9999) * count;
  vec2 lotId = floor(lotPosition);
  vec2 lotSize = innerSize / count;
  vec2 lp = (lotPosition - lotId) * lotSize;
  vec2 lh = hash22(lotId + id * 13.1 + d.cell * 7.3 + seedOffset);
  float pick = hash12(lotId * 3.7 + id * 1.3 + d.cell + seedOffset);
  vec4 margin;
  if (kind == 0.0) {
    float side = mix(0.0006, 0.0018, lh.x);
    float front = mix(0.002, 0.0042, lh.y);
    float back = max(lotSize.y * mix(0.12, 0.34, pick), 0.0028);
    margin = lotId.y < 0.5 ? vec4(side, front, side, back) : vec4(side, back, side, front);
  } else if (kind == 1.0) {
    margin = vec4(mix(0.0004, 0.0022, lh.x), mix(0.0006, 0.0028, lh.y), mix(0.0004, 0.0022, pick), mix(0.0006, 0.0028, fract(pick * 7.1)));
  } else if (kind == 2.0) {
    margin = vec4(mix(0.001, 0.0045, lh.x), mix(0.001, 0.0045, lh.y), mix(0.001, 0.0045, pick), mix(0.001, 0.0045, fract(pick * 7.1)));
  } else {
    margin = vec4(mix(0.002, 0.007, lh.x), mix(0.002, 0.007, lh.y), mix(0.002, 0.007, pick), mix(0.002, 0.007, fract(pick * 7.1)));
  }
  vec2 roofMin = margin.xy;
  vec2 roofMax = max(lotSize - margin.zw, roofMin + 0.0005);
  float rise = fract(lh.y * 7.31 + lh.x * 3.1);
  float towerLot = step(fract(pick * 23.1), 0.62);
  float heightA = kind == 0.0 ? mix(0.0032, 0.0058, rise)
    : kind == 1.0 || lowBlock > 0.5 ? mix(0.006, 0.028, rise * rise)
    : kind == 2.0 ? (towerLot > 0.5 ? mix(0.025, 0.13, pow(rise, 2.0)) : mix(0.008, 0.024, rise))
    : mix(0.005, 0.011, rise);
  vec4 partA = vec4(roofMin, roofMax);
  vec4 partB = vec4(0.0);
  float heightB = 0.0;
  float form = fract(pick * 41.3);
  if (kind == 2.0 && lowBlock < 0.5 && towerLot > 0.5 && form < 0.7) {
    vec2 inset = vec2(mix(0.002, 0.008, fract(form * 7.0)), mix(0.002, 0.008, fract(form * 13.0)));
    vec4 tower = vec4(roofMin + inset, roofMax - inset.yx);
    if (min(tower.z - tower.x, tower.w - tower.y) > 0.01) {
      partB = partA;
      heightB = mix(0.007, 0.016, fract(form * 3.3));
      partA = tower;
    }
  } else if ((kind == 1.0 || kind == 3.0) && form < 0.45) {
    float depth = (roofMax.y - roofMin.y) * mix(0.35, 0.55, fract(form * 5.7));
    partB = form < 0.22
      ? vec4(min(0.0008, roofMin.x), roofMin.y, max(lotSize.x - 0.0008, roofMax.x), roofMin.y + depth)
      : vec4(min(0.0008, roofMin.x), roofMax.y - depth, max(lotSize.x - 0.0008, roofMax.x), roofMax.y);
    heightB = heightA * mix(0.45, 0.9, fract(form * 9.1));
  }
  float insideA = min(min(lp.x - partA.x, partA.z - lp.x), min(lp.y - partA.y, partA.w - lp.y));
  float insideB = heightB > 0.0 ? min(min(lp.x - partB.x, partB.z - lp.x), min(lp.y - partB.y, partB.w - lp.y)) : -1.0;
  bool useA = insideA >= 0.0 || insideB < insideA;
  vec4 part = useA ? partA : partB;
  s.roofSize = part.zw - part.xy;
  s.roofUv = (lp - part.xy) / s.roofSize;
  float inside = max(insideA, insideB);
  s.roofInside = useA ? insideA : insideB;
  s.outside = max(-inside, 0.0);
  float empty = kind == 0.0 ? 0.0 : kind == 1.0 ? 0.12 : kind == 2.0 ? 0.12 : 0.08;
  s.parking = max(step(pick, empty), openBlock * step(0.3, fract(use * 7.7))) * s.present * (1.0 - s.green);
  s.green = max(s.green, openBlock * (1.0 - step(0.3, fract(use * 7.7))) * s.present);
  s.built = s.present * (1.0 - s.parking) * (1.0 - s.green) * step(0.03, lh.y);
  s.lotDetail = resolved(min(lotSize.x, lotSize.y), 0.8, 2.2);
  vec2 sizeA = partA.zw - partA.xy;
  vec2 sizeB = partB.zw - partB.xy;
  float meanFill = max(sizeA.x * sizeA.y, sizeB.x * sizeB.y) / (lotSize.x * lotSize.y);
  s.building = mix(meanFill, fill(inside), s.lotDetail) * s.built * (1.0 - s.road) * (1.0 - s.walk);
  s.height = useA ? heightA : heightB;
  s.heights = vec2(heightA, heightB) * s.built;
  s.partA = partA;
  s.partB = partB;
  s.lotOrigin = id * d.block + innerMin + lotId * lotSize;
  s.lotSeed = fract(lh.x * 11.7 + lh.y * 3.1);
  s.seed = fract(s.lotSeed + (useA ? 0.0 : 0.37));
  vec2 poolCenter = vec2(lotSize.x * mix(0.35, 0.65, fract(pick * 3.1)), lotId.y < 0.5 ? lotSize.y - margin.w * 0.5 : margin.y * 0.5);
  vec2 poolGap = vec2(0.0022, 0.0013) * mix(0.8, 1.25, fract(pick * 5.9)) - abs(lp - poolCenter);
  s.pool = kind == 0.0 ? fill(min(poolGap.x, poolGap.y)) * step(fract(pick * 17.3), 0.4) * s.built * s.lotDetail : 0.0;
  s.parkingPosition = lp;
  return s;
}

const vec2 LEAN = vec2(-0.3, 0.24);

vec3 slab(vec2 origin, vec2 travel, vec4 rect) {
  vec2 safe = vec2(abs(travel.x) < 1e-6 ? 1e-6 : travel.x, abs(travel.y) < 1e-6 ? 1e-6 : travel.y);
  vec2 t0 = (rect.xy - origin) / safe;
  vec2 t1 = (rect.zw - origin) / safe;
  vec2 low = min(t0, t1);
  vec2 high = max(t0, t1);
  return vec3(max(low.x, low.y), min(high.x, high.y), high.x < high.y ? 0.0 : 1.0);
}

float buildingShadow(vec2 p, District d, float urban, float ownHeight) {
  vec2 toward = normalize(SUN);
  vec2 travel = turn(toward, -d.angle);
  vec2 local = turn(p, -d.angle) + d.cell * 0.37;
  float reach = (d.kind == 2.0 ? 0.13 : d.kind == 1.0 ? 0.028 : 0.011) * SHADOW_LENGTH;
  int taps = d.kind == 2.0 ? 10 : d.kind == 1.0 ? 5 : 3;
  float stride = reach / float(taps);
  float shade = 0.0;
  for (int i = 0; i <= taps; i++) {
    Site c = siteAt(p + toward * (float(i) * stride), d, urban);
    if (c.built < 0.5) continue;
    vec2 origin = local - c.lotOrigin;
    for (int k = 0; k < 2; k++) {
      float rise = (k == 0 ? c.heights.x : c.heights.y) - ownHeight;
      if (rise <= 0.0) continue;
      vec3 span = slab(origin, travel, k == 0 ? c.partA : c.partB);
      float enter = max(span.x, 0.0);
      if (span.y > enter) shade = max(shade, clamp((rise * SHADOW_LENGTH - enter) / texel + 0.5, 0.0, 1.0));
    }
  }
  return shade;
}

vec4 canopy(vec2 p, float density, float size) {
  vec2 q = p / size;
  vec2 base = floor(q);
  float cover = 0.0;
  float light = 0.0;
  float tint = 0.0;
  float shadow = 0.0;
  vec2 sunward = normalize(SUN) * 0.55;
  vec3 lamp = normalize(vec3(normalize(SUN) * 0.75, 0.66));
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = base + vec2(float(x), float(y));
      vec2 h = hash22(cell + seedOffset * 0.31);
      float chance = hash12(cell * 1.31 + 17.0);
      vec2 center = cell + 0.15 + 0.7 * h;
      float clump = noise((center * size + seedOffset) * 30.0);
      if (chance > density * (0.35 + 1.3 * clump)) continue;
      float radius = mix(0.4, 0.75, fract(chance * 13.7 + h.x));
      vec2 offset = (q - center) / radius;
      float spread = length(offset) + (noise(q * 3.1 + h * 17.0) - 0.5) * 0.45;
      float c = fill((1.0 - spread) * radius * size);
      if (c > cover) {
        cover = c;
        vec3 normal = vec3(offset, sqrt(max(0.0, 1.0 - spread * spread)));
        light = 0.5 + 0.75 * max(dot(normal, lamp), 0.0);
        tint = h.x;
      }
      shadow = max(shadow, fill((1.0 - length((q + sunward - center) / radius)) * radius * size));
    }
  }
  float leaves = 1.0 + grain(p, 3.0 / size) * 0.5;
  float close = resolved(size * 0.6, 0.7, 2.2);
  float mean = 1.0 - exp(-max(density, 0.0) * 0.95);
  return vec4(mix(mean, cover, close), mix(0.82, light * leaves, close), tint, mix(mean * 0.5, shadow * (1.0 - cover), close));
}

vec3 foliage(float tint) {
  vec3 dark = palette[1] * 0.55;
  vec3 deep = palette[1] * 0.85;
  vec3 bright = mix(palette[1], tone(vec3(0.58, 0.6, 0.32)), 0.55);
  return tint < 0.45 ? mix(dark, deep, tint / 0.45) : mix(deep, bright, (tint - 0.45) / 0.55);
}

vec3 withTrees(vec3 ground, vec4 trees) {
  vec3 shaded = mix(ground, ground * SHADE, trees.w);
  return mix(shaded, foliage(trees.z) * trees.y, trees.x);
}

vec3 farmland(vec2 p, vec3 lush, vec3 dry, vec3 soil) {
  vec2 r = turn(p, 0.35 + seedOffset.x);
  vec2 cell = r * vec2(3.2, 5.0) + (vec2(noise(p * 0.6), noise(p * 0.6 + 9.0)) - 0.5) * 1.2;
  vec2 id = floor(cell);
  vec2 f = fract(cell);
  float h = hash12(id + seedOffset);
  float strip = floor(f.x * (1.0 + floor(hash12(id * 2.3) * 4.0)));
  float h2 = hash12(id * 1.7 + strip * 3.1);
  vec3 crop = h2 < 0.3 ? mix(lush, dry, 0.35) : h2 < 0.55 ? dry : h2 < 0.75 ? mix(soil, dry, 0.3) : mix(lush, soil, 0.45);
  crop *= mix(0.84, 1.1, h);
  float rows = clamp(0.012 / texel - 1.0, 0.0, 1.0);
  crop *= 1.0 + 0.05 * rows * sin(f.y * 160.0 + h * 6.0);
  vec2 edge = min(f, 1.0 - f) / vec2(3.2, 5.0);
  float track = box(min(edge.x, edge.y), 0.0012);
  return mix(crop, mix(soil, dry, 0.5) * 1.15, track * 0.6);
}

float urbanMask(vec2 p, vec3 r, float elevation, float coast) {
  vec2 q = p * shape.x + seedOffset + 31.7;
  vec2 warp = vec2(fbm(q, 0.18, 3.0), fbm(q + 4.1, 0.18, 3.0)) - 0.5;
  float field = fbm(q + warp * 4.0, 0.11, octaves(0.11));
  float lowland = 1.0 - smoothstep(0.03, 0.22, elevation);
  float urbanity = land.z + harbor * 0.15;
  float bias = urbanity * 0.36 - 0.28 + lowland * 0.07 + (1.0 - smoothstep(0.0, 0.6, coast)) * 0.05;
  float urban = smoothstep(0.53, 0.61, field + bias + r.z * (digital == 1 ? 0.32 : 0.3 + 0.3 * urbanity));
  urban *= 1.0 - smoothstep(0.18, 0.32, r.y);
  return urban * smoothstep(0.0, 0.012, coast);
}

float highwayGap(vec2 p) {
  vec2 q = p * 0.11 + seedOffset * 0.37;
  float a = fbm(q, 1.0, 3.0);
  float b = fbm(q + vec2(19.3, 7.1), 1.0, 3.0);
  float wa = abs(a - 0.5) / max(length(vec2(fbm(q + vec2(0.01, 0.0), 1.0, 3.0) - a, fbm(q + vec2(0.0, 0.01), 1.0, 3.0) - a)) / (0.01 / 0.11), 1e-4);
  float wb = abs(b - 0.5) / max(length(vec2(fbm(q + vec2(19.31, 7.1), 1.0, 3.0) - b, fbm(q + vec2(19.3, 7.11), 1.0, 3.0) - b)) / (0.01 / 0.11), 1e-4);
  return min(wa, wb);
}

vec3 waterColor(vec2 p, float depth, float coast) {
  vec2 q = p * shape.x + seedOffset;
  vec3 w = palette[0];
  vec3 shallow = mix(w * 1.7, palette[2], 0.18);
  vec3 deep = w * vec3(0.3, 0.6, 1.35);
  vec3 abyss = w * vec3(0.2, 0.42, 1.05);
  vec3 color = mix(shallow, w, smoothstep(0.0, 0.03, depth));
  color = mix(color, deep, smoothstep(0.025, 0.08, depth));
  color = mix(color, abyss, smoothstep(0.09, 0.2, depth));
  float patches = fbm(q + 13.0, 16.0, octaves(16.0));
  float reef = smoothstep(0.5, 0.66, patches) * (1.0 - smoothstep(0.02, 0.07, depth));
  color = mix(color, color * vec3(0.62, 0.76, 0.7), reef * 0.45);
  float bars = smoothstep(0.58, 0.7, fbm(q * vec2(1.0, 2.2) + 41.0, 4.0, octaves(4.0))) * (1.0 - smoothstep(0.004, 0.025, depth));
  color = mix(color, shallow * 1.2, bars * 0.5);
  color *= 0.9 + 0.2 * fbm(q + 3.0, 1.3, octaves(1.3));
  color *= 1.0 + speckle(p * vec2(1.0, 2.6)) * 0.12;
  float crests = band(abs(fract(coast / 0.0042 + noise(p * 60.0) * 0.6) - 0.5) * 0.0042, 0.00028, 0.0042);
  crests *= smoothstep(0.55, 0.7, noise(p * 140.0 + 7.0)) * (1.0 - smoothstep(0.004, 0.02, coast));
  float surf = box(coast, 0.0009) + crests * 0.5;
  return mix(color, tone(vec3(0.9, 0.93, 0.92)), clamp(surf, 0.0, 1.0) * 0.75);
}

vec3 roofColor(vec2 p, Site s, District d) {
  float pick = s.seed;
  vec3 light = palette[3];
  vec3 tile = tone(vec3(0.74, 0.43, 0.31));
  vec3 dark = tone(vec3(0.4, 0.41, 0.42));
  vec3 c;
  bool pitched = false;
  if (d.kind == 0.0) {
    c = pick < 0.12 ? tile : pick < 0.18 ? tile * vec3(0.85, 0.8, 0.8) : pick < 0.42 ? light : pick < 0.64 ? light * 1.2 : pick < 0.84 ? tone(vec3(0.74, 0.7, 0.62)) : dark;
    pitched = true;
  } else if (d.kind == 2.0) {
    c = pick < 0.45 ? light * 1.25 : pick < 0.76 ? light : pick < 0.86 ? tone(vec3(0.5, 0.56, 0.6)) : dark;
  } else if (d.kind == 3.0) {
    c = pick < 0.5 ? light * 1.3 : pick < 0.74 ? light * 0.85 : pick < 0.88 ? tone(vec3(0.52, 0.44, 0.38)) : tone(vec3(0.38, 0.43, 0.47));
  } else {
    c = pick < 0.48 ? light * 1.2 : pick < 0.8 ? light * 0.9 : pick < 0.86 ? tile : dark;
    pitched = pick >= 0.8 && pick < 0.86 && max(s.roofSize.x, s.roofSize.y) < 0.014;
  }
  c *= mix(0.88, 1.08, fract(pick * 29.0));
  float size = min(s.roofSize.x, s.roofSize.y);
  float close = resolved(size, 3.0, 9.0) * s.lotDetail;
  vec2 position = s.roofUv * s.roofSize;
  if (pitched) {
    vec2 e = min(s.roofUv, 1.0 - s.roofUv) * s.roofSize;
    vec2 axis = e.x < e.y ? vec2(s.roofUv.x < 0.5 ? -1.0 : 1.0, 0.0) : vec2(0.0, s.roofUv.y < 0.5 ? -1.0 : 1.0);
    float facing = dot(turn(axis, d.angle), normalize(SUN));
    float hip = box(abs(e.x - e.y) * 0.7071, 0.00018);
    c *= mix(1.0, (1.0 + 0.26 * facing) * (1.0 + 0.12 * hip), close);
    c *= 1.0 + grain(position, 2200.0) * 0.25 * close;
  } else {
    float parapet = box(s.roofInside, 0.0005);
    c *= 1.0 - 0.18 * parapet * close;
    vec2 unit = position / 0.0026;
    vec2 cellId = floor(unit);
    float has = step(hash12(cellId + pick * 97.0), 0.22) * step(0.0018, s.roofInside);
    vec2 inner = abs(fract(unit) - 0.5) - mix(0.18, 0.32, hash12(cellId * 1.9 + pick));
    float equipment = fill(-max(inner.x, inner.y) * 0.0026) * has;
    vec2 behind = abs(fract(unit + turn(normalize(SUN), -d.angle) * 0.22) - 0.5) - mix(0.18, 0.32, hash12(cellId * 1.9 + pick));
    float castShadow = fill(-max(behind.x, behind.y) * 0.0026) * has * (1.0 - equipment);
    float tiny = resolved(0.0012, 1.0, 2.6) * close;
    c = mix(c, c * 1.18 + 0.02, equipment * tiny);
    c = mix(c, c * SHADE, castShadow * tiny * 0.8);
    float pool = d.kind == 2.0 && pick > 0.58 && pick < 0.66 ? 1.0 : 0.0;
    vec2 poolGap = s.roofSize * vec2(0.18, 0.12) - abs(s.roofUv - 0.5) * s.roofSize;
    c = mix(c, tone(vec3(0.35, 0.78, 0.86)), fill(min(poolGap.x, poolGap.y)) * pool * close);
    c *= 1.0 + (fbm(position * 400.0 + pick * 50.0, 1.0, 3.0) - 0.5) * 0.25 * close;
  }
  return c * (1.0 + speckle(p) * 0.25);
}

vec3 facadeColor(float height, float along, vec2 normal, float seed) {
  vec3 wall = seed < 0.45 ? palette[3] * 0.92 : seed < 0.8 ? tone(vec3(0.5, 0.58, 0.64)) : tone(vec3(0.72, 0.69, 0.62));
  float floors = resolved(length(LEAN) * 0.0017, 1.2, 3.0);
  float columns = resolved(0.0021, 1.2, 3.0);
  float slabLine = box(abs(fract(height / 0.0017) - 0.5) * 0.0017, 0.00032) * floors;
  float mullion = box(abs(fract(along / 0.0021) - 0.5) * 0.0021, 0.00028) * columns;
  vec3 glass = tone(vec3(0.24, 0.31, 0.38));
  float windows = (1.0 - slabLine) * (1.0 - mullion);
  vec3 c = mix(wall, glass, mix(0.35, windows * 0.8, max(floors, columns)) * (seed < 0.45 ? 0.6 : 1.0));
  float light = dot(normal, normalize(SUN));
  return light > 0.0 ? c * (0.95 + 0.3 * light) : c * mix(vec3(1.0), SHADE, 0.85);
}

vec3 parkingColor(vec2 p, Site s, District d) {
  vec3 asphalt = tone(vec3(0.5, 0.5, 0.5));
  vec2 lot = s.parkingPosition;
  float row = fract(lot.y / 0.0115);
  float aisle = step(0.42, row) * step(row, 0.58);
  float stall = fract(lot.x / 0.0026);
  float lines = box(abs(stall - 0.5) * 0.0026, 0.00006) * (1.0 - aisle);
  vec2 slot = floor(vec2(lot.x / 0.0026, lot.y / 0.0115 * 2.0));
  float taken = step(hash12(slot + d.cell * 3.1), 0.62);
  vec2 car = abs(vec2(stall - 0.5, fract(lot.y / 0.0115 * 2.0) - 0.5)) - vec2(0.3, 0.36);
  float body = fill(-max(car.x * 0.0026, car.y * 0.00575)) * taken * (1.0 - aisle);
  float paint = hash12(slot * 1.7 + d.cell);
  vec3 carColor = paint < 0.34 ? tone(vec3(0.86)) : paint < 0.56 ? tone(vec3(0.2)) : paint < 0.8 ? tone(vec3(0.6, 0.61, 0.62)) : paint < 0.9 ? tone(vec3(0.5, 0.26, 0.24)) : tone(vec3(0.3, 0.36, 0.46));
  float visible = resolved(0.0011, 1.0, 2.5);
  vec3 color = mix(asphalt, tone(vec3(0.85)), lines * visible * 0.7);
  color = mix(color, carColor, body * visible);
  return mix(color, tone(vec3(0.58, 0.58, 0.57)), (1.0 - visible) * 0.6);
}

vec3 cityColor(vec2 p, District d, float urban, vec3 ground) {
  Site s = siteAt(p, d, urban);
  vec3 lawn = mix(mix(palette[1] * vec3(1.9, 1.7, 1.25), tone(vec3(0.6, 0.6, 0.54)), 0.4), ground, 0.25);
  vec3 yard = d.kind == 0.0 ? lawn
    : d.kind == 1.0 ? mix(tone(vec3(0.6, 0.59, 0.56)), lawn, 0.25)
    : d.kind == 2.0 ? tone(vec3(0.68, 0.67, 0.64))
    : tone(vec3(0.66, 0.65, 0.61));
  yard *= 1.0 + speckle(p * 1.3) * 0.45;
  vec3 color = mix(ground, yard, s.present);
  color = mix(color, lawn * 1.05, s.green * s.present);
  color = mix(color, parkingColor(p, s, d), s.parking);
  color = mix(color, tone(vec3(0.33, 0.77, 0.86)), s.pool);
  color *= 1.0 - 0.32 * exp(-s.outside / 0.0012) * s.built * s.lotDetail * (1.0 - s.road);
  vec3 asphalt = mix(tone(vec3(0.66, 0.65, 0.62)), tone(vec3(0.55, 0.555, 0.55)), s.wide / max(s.road, 1e-3));
  asphalt *= 1.0 + speckle(p * 0.7) * 0.3;
  color = mix(color, tone(vec3(0.78, 0.77, 0.74)), s.walk * step(0.5, urban));
  color = mix(color, asphalt, s.road * smoothstep(0.1, 0.3, urban));
  float density = d.trees * mix(1.0, 0.25, s.road) + s.green * 0.7;
  density += (1.0 - smoothstep(0.0, 0.004, s.curbGap)) * 0.3 * step(d.kind, 1.5);
  vec4 trees = canopy(p, density * s.present + (1.0 - s.present) * 0.25, 0.0058);
  bool leaning = d.kind != 0.0 && s.lotDetail > 0.5;
  trees.xw *= 1.0 - s.building;
  carMask = vec2(s.road * smoothstep(0.1, 0.3, urban) * (1.0 - trees.x), trees.w);
  color = withTrees(color, trees);
  if (!leaning) color = mix(color, roofColor(p, s, d), s.building);
  float best = -1.0;
  float bestHeight = 0.0;
  vec2 bestPoint = vec2(0.0);
  vec4 bestRect = vec4(0.0);
  float bestAxis = 0.0;
  float bestPart = 0.0;
  Site top = s;
  vec2 travel = turn(-LEAN, -d.angle);
  if (leaning) {
    vec2 local = turn(p, -d.angle) + d.cell * 0.37;
    float reach = d.kind == 2.0 ? 0.13 : d.kind == 1.0 ? 0.028 : 0.011;
    int taps = d.kind == 2.0 ? 16 : 6;
    float stride = reach / float(taps);
    for (int i = 0; i <= taps; i++) {
      float t = reach - float(i) * stride;
      if (best > t + stride) break;
      Site c = siteAt(p - LEAN * t, d, urban);
      if (c.built < 0.5) continue;
      vec2 origin = local - c.lotOrigin;
      for (int k = 0; k < 2; k++) {
        float h = k == 0 ? c.heights.x : c.heights.y;
        if (h <= 0.0) continue;
        vec4 rect = k == 0 ? c.partA : c.partB;
        vec3 span = slab(origin, travel, rect);
        float seen = min(h, span.y);
        if (seen >= max(span.x, 0.0) && seen > best) {
          best = seen;
          bestHeight = h;
          bestPoint = origin + travel * seen;
          bestRect = rect;
          bestAxis = span.z;
          bestPart = float(k);
          top = c;
        }
      }
    }
  }
  bool roof = best >= 0.0 && best >= bestHeight - 1e-6;
  if (best >= 0.0) carMask.x = 0.0;
  if (best >= 0.0 && !roof) {
    vec2 normal = bestAxis < 0.5 ? vec2(sign(travel.x), 0.0) : vec2(0.0, sign(travel.y));
    float along = bestAxis < 0.5 ? bestPoint.y : bestPoint.x;
    return facadeColor(best, along, turn(normal, d.angle), fract(top.lotSeed * 3.7 + bestPart * 0.37));
  }
  vec2 shadowPoint = roof ? p - LEAN * bestHeight : p;
  float own = roof ? bestHeight : !leaning && s.building > 0.5 ? s.height : 0.0;
  float shade = s.lotDetail > 0.05 ? buildingShadow(shadowPoint, d, urban, own) : 0.0;
  if (roof) {
    top.roofSize = bestRect.zw - bestRect.xy;
    top.roofUv = (bestPoint - bestRect.xy) / top.roofSize;
    top.roofInside = min(min(bestPoint.x - bestRect.x, bestRect.z - bestPoint.x), min(bestPoint.y - bestRect.y, bestRect.w - bestPoint.y));
    top.seed = fract(top.lotSeed + bestPart * 0.37);
    vec3 surface = roofColor(shadowPoint, top, d);
    return mix(surface, surface * SHADE, shade);
  }
  shade = mix(s.built * 0.45 * min(1.0, s.height * SHADOW_LENGTH / max(d.block.x * 0.3, 1e-3)), shade, s.lotDetail);
  carMask.y = max(carMask.y, shade);
  return mix(color, color * SHADE, shade);
}

vec4 satellite(vec2 p, vec3 r, vec2 gradient) {
  float elevation = r.x - land.x;
  float steep = max(length(gradient), 1e-4);
  float coast = abs(elevation) / steep;
  if (elevation < 0.0) return vec4(waterColor(p, -elevation, coast), 0.0);
  vec2 q = p * shape.x + seedOffset;
  float moisture = fbm(q + 77.0, 0.22, octaves(0.22)) + elevation * 0.5 + land.w * 0.12;
  vec3 lush = palette[1];
  vec3 dry = mix(palette[1], palette[2], 0.38) * vec3(1.02, 1.0, 0.9);
  vec3 soil = palette[2] * vec3(0.78, 0.7, 0.6);
  vec3 ground = mix(dry, lush, smoothstep(0.4, 0.66, moisture));
  vec2 parcelCell = turn(p, 0.6 + seedOffset.y) * vec2(3.4, 4.6) + (vec2(noise(p * 0.9 + 4.0), noise(p * 0.9 + 11.0)) - 0.5) * 1.4;
  vec2 parcel = hash22(floor(parcelCell) + seedOffset);
  ground *= mix(vec3(0.86, 0.9, 0.86), vec3(1.12, 1.08, 1.02), parcel.x);
  ground = mix(ground, mix(lush, dry, 0.5) * 0.8, step(0.8, parcel.y) * 0.5);
  ground *= 1.0 + speckle(p) * 0.4 + (fbm(q + 9.0, 3.0, octaves(3.0)) - 0.5) * 0.45;
  float lowland = 1.0 - smoothstep(0.04, 0.16, elevation);
  float farmed = smoothstep(0.42, 0.5, fbm(q + 140.0, 0.5, 3.0)) * lowland * (1.0 - smoothstep(0.5, 0.58, moisture));
  vec3 color = mix(ground, farmland(p, lush, dry, soil) * (1.0 + speckle(p) * 0.3), farmed);
  float wooded = smoothstep(0.575, 0.6, moisture + (fbm(q + 61.0, 6.0, octaves(6.0)) - 0.5) * 0.12);
  if (wooded > 0.0) {
    vec4 trees = canopy(p, 0.9, 0.0055);
    color = mix(color, withTrees(palette[1] * 0.35, trees), wooded);
  }
  float rocky = smoothstep(0.3, 0.48, r.y + clamp(steep * 0.05, 0.0, 0.2));
  vec3 rock = palette[2] * (0.62 + 0.45 * fine(p * vec2(1.0, 3.0) + r.y * 4.0, 18.0)) * (1.0 + speckle(p) * 0.4);
  color = mix(color, rock, rocky);
  float snowLine = 0.6 + (1.0 - land.y) * 0.6;
  float snow = smoothstep(snowLine, snowLine + 0.05, r.y + (fine(p, 6.0) - 0.5) * 0.08);
  color = mix(color, vec3(0.8, 0.82, 0.85), snow);
  vec3 normal = normalize(vec3(-gradient * 3.2, 1.0));
  color *= clamp(dot(normal, LIGHT) / LIGHT.z, 0.3, 1.8);
  float sandy = fbm(q + 21.0, 1.4, 3.0);
  float beachWidth = (0.004 + 0.034 * smoothstep(0.38, 0.72, sandy)) * (1.0 - smoothstep(0.12, 0.3, r.y)) * (1.0 - smoothstep(0.05, 0.14, elevation + steep * 0.004));
  float beach = fill(beachWidth - coast);
  vec3 sand = palette[2] * vec3(1.22, 1.18, 1.08) + 0.03;
  sand = mix(sand * vec3(0.72, 0.72, 0.74), sand, smoothstep(0.0, 0.005, coast)) * (1.0 + speckle(p) * 0.15);
  float urban = urbanMask(p, r, elevation, coast) * fill(coast - beachWidth - 0.004);
  if (urban > 0.01) {
    District d = districtAt(p);
    float city = smoothstep(0.0, 0.2, urban);
    color = mix(color, cityColor(p, d, urban, color), city);
    carMask.x *= city;
  }
  color = mix(color, sand, beach);
  carMask.x *= 1.0 - beach;
  float gap = highwayGap(p);
  float onLand = fill(coast - 0.002) * (1.0 - smoothstep(0.12, 0.2, elevation)) * smoothstep(0.1, 0.3, land.z);
  float road = band(gap, 0.0085, 2.0) * onLand;
  if (road > 0.0 || gap < 0.03) {
    float lift = band(highwayGap(p + normalize(SUN) * 0.006), 0.0085, 2.0) * onLand * (1.0 - road);
    carMask = vec2(carMask.x * (1.0 - road), max(carMask.y, lift * 0.85));
    color = mix(color, color * SHADE, lift * 0.85);
    vec3 concrete = tone(vec3(0.68, 0.7, 0.69)) * (1.0 + speckle(p * 0.8) * 0.2);
    float median = box(gap, 0.0006);
    float lanes = box(abs(fract(gap / 0.0021) - 0.5) * 0.0021, 0.00007) * resolved(0.0021, 2.0, 4.0) * step(0.0012, gap);
    concrete = mix(concrete, tone(vec3(0.42, 0.42, 0.42)), median);
    concrete = mix(concrete, tone(vec3(0.9)), lanes * 0.5);
    color = mix(color, concrete, road);
  }
  return vec4(color, 0.0);
}

float pixelLine(float gap, float pixels) {
  float width = pixels * texel;
  return 1.0 - smoothstep(width * 0.5, width * 0.5 + texel, gap);
}
float shown(float spacing, float pixels) {
  return smoothstep(pixels, pixels * 2.0, spacing / texel);
}

vec4 digitalWorld(vec2 p, vec3 r, vec2 gradient) {
  float elevation = r.x - land.x;
  float steep = max(length(gradient), 1e-4);
  float coast = abs(elevation) / steep;
  vec3 color;
  float glow = 0.0;
  if (elevation < 0.0) {
    float depth = smoothstep(0.0, 0.12, -elevation);
    color = mix(palette[3] * 0.16, palette[0] * 0.6, depth);
    float scan = pixelLine(abs(fract(p.y * 30.0) - 0.5) / 30.0, 1.0) * shown(1.0 / 30.0, 4.0);
    color += palette[3] * scan * 0.3 * (1.0 - depth * 0.6);
    glow += scan * 0.15;
  } else {
    color = mix(palette[0] * 1.8, palette[3] * 0.3, smoothstep(0.0, 0.5, elevation));
    float level = r.x * 55.0;
    float spacing = 1.0 / (steep * 55.0);
    float minor = pixelLine(abs(fract(level + 0.5) - 0.5) * spacing, 1.0) * shown(spacing, 5.0);
    float major = pixelLine(abs(fract(level / 5.0 + 0.5) - 0.5) * spacing * 5.0, 1.6) * shown(spacing * 5.0, 4.0);
    color += palette[1] * (minor * 0.3 + major * 0.9);
    glow += minor * 0.2 + major * 0.75;
  }
  vec2 coarse = abs(fract(p + 0.5) - 0.5);
  vec2 dense = abs(fract(p * 4.0 + 0.5) - 0.5) / 4.0;
  float grid = pixelLine(min(coarse.x, coarse.y), 1.2) * shown(1.0, 6.0) * 0.6
    + pixelLine(min(dense.x, dense.y), 1.0) * shown(0.25, 8.0) * 0.25;
  color += palette[3] * grid * 0.6;
  glow += grid * 0.3;
  float shore = pixelLine(coast, 2.2);
  color += palette[2] * shore * 1.5;
  glow += shore;
  float urban = urbanMask(p, r, elevation, coast) * step(0.0, elevation);
  if (urban > 0.01) {
    Lot lot = cityAt(p);
    float built = step(lot.seed, urban * 1.5 - 0.2) * lot.building;
    float streets = pixelLine(lot.lineGap, 1.0) * shown(lot.blockSize, 6.0);
    float avenues = pixelLine(lot.avenueGap, 1.8) * shown(lot.blockSize * 3.5, 5.0);
    float outline = pixelLine(abs(lot.edge), 1.0) * built * shown(lot.blockSize * 0.4, 7.0);
    float windows = step(0.8, hash12(floor(p * 260.0) + seedOffset)) * step(0.0, lot.edge - texel) * built
      * shown(1.0 / 260.0, 2.5);
    vec3 city = palette[0] * 1.4 + palette[2] * built * 0.07;
    city += palette[2] * (outline * 1.0 + windows * 0.7 * lot.height);
    city += palette[1] * max(streets * 0.55, avenues);
    color = mix(color, city, urban);
    glow = mix(glow, outline * 0.7 + max(streets * 0.4, avenues) + windows * 0.5 + built * 0.06, urban);
    carMask = vec2(urban, 0.0);
  }
  return vec4(color, clamp(glow, 0.0, 1.0));
}

void main() {
  vec2 p = origin + gl_FragCoord.xy / size * span;
  vec3 r = relief(p, 0.0);
  float delta = max(texel * 1.5, 0.008 / shape.x);
  float rx = relief(p + vec2(delta, 0.0), 1.5).x;
  float ry = relief(p + vec2(0.0, delta), 1.5).x;
  float lowR = relief(p, 1.5).x;
  vec2 gradient = vec2(rx - lowR, ry - lowR) / delta;
  vec4 color = digital == 1 ? digitalWorld(p, r, gradient) : satellite(p, r, gradient);
  outputColor = vec4(sqrt(clamp(color.rgb, 0.0, 1.0)), color.a);
  roadMask = vec4(clamp(carMask, 0.0, 1.0), 0.0, 1.0);
}`;

const trafficGlsl = `const float CAR_SPEED = 0.015;
const float CAR_LENGTH = 0.0038;
const vec2 CAR_SHADOW = vec2(0.00026, 0.00033);

float cover(float x, float halfSize, float pixel) {
  return clamp((min(x + 0.5 * pixel, halfSize) - max(x - 0.5 * pixel, -halfSize)) / pixel, 0.0, 1.0);
}
vec3 carPaint(float pick) {
  return pick < 0.3 ? vec3(0.74)
    : pick < 0.5 ? vec3(0.035)
    : pick < 0.72 ? vec3(0.36, 0.37, 0.38)
    : pick < 0.82 ? vec3(0.4, 0.03, 0.025)
    : pick < 0.93 ? vec3(0.09, 0.13, 0.21)
    : vec3(0.72, 0.5, 0.05);
}

struct Lane {
  float local;
  float slot;
  float pace;
  float dir;
  float side;
  float y;
  vec2 h;
  float jitter;
};

Lane laneAt(float along, float across, float halfWidth, float lanes, float flow, float speed, float slotSize, float seed, float time) {
  Lane lane;
  lane.side = across < 0.0 ? -1.0 : 1.0;
  lane.dir = lane.side * flow;
  float width = halfWidth / lanes;
  float offset = abs(across);
  float index = min(floor(offset / width), lanes - 1.0);
  lane.y = offset - (index + 0.5) * width;
  float pick = hash12(vec2(seed * 97.0 + index * lane.side * 13.0, lane.side * 5.0 + 3.1));
  lane.pace = speed * mix(0.8, 1.2, pick);
  lane.slot = slotSize * mix(1.0, 1.5, fract(pick * 7.31));
  float u = along - lane.dir * lane.pace * time;
  float n = floor(u / lane.slot);
  lane.local = u - n * lane.slot;
  lane.h = hash22(vec2(n, pick * 113.0 + 17.0));
  lane.jitter = hash12(vec2(n * 1.7, pick * 71.0 + 5.0));
  return lane;
}

void drive(float along, float across, float halfWidth, float lanes, float flow, float speed, float density, float seed, vec2 shadowShift, float time, float pixel, inout vec4 car, inout float shadow) {
  Lane lane = laneAt(along, across, halfWidth, lanes, flow, speed, 0.0075, seed, time);
  if (lane.h.x >= density) return;
  float big = step(fract(lane.h.y * 13.7), 0.07);
  float len = big > 0.5 ? 0.0064 : mix(0.0034, 0.0044, fract(lane.h.y * 5.3));
  float wide = big > 0.5 ? 0.0019 : 0.0016;
  float center = lane.slot * 0.5 + (lane.jitter - 0.5) * max(0.0, lane.slot - len - 0.0012);
  float x = (lane.local - center) * lane.dir;
  vec2 shift = vec2(lane.dir * shadowShift.x, lane.side * shadowShift.y);
  float body = cover(x, len * 0.5, pixel) * cover(lane.y, wide * 0.5, pixel);
  float shade = cover(x - shift.x, len * 0.5, pixel) * cover(lane.y - shift.y, wide * 0.5, pixel);
  float glass = max(cover(x - len * 0.18, len * 0.09, pixel), cover(x + len * 0.3, len * 0.06, pixel)) * cover(lane.y, wide * 0.38, pixel);
  float detail = smoothstep(2.0, 5.0, wide / pixel) * (big > 0.5 ? 0.3 : 0.85);
  vec3 paint = big > 0.5 ? vec3(0.7, 0.7, 0.68) : carPaint(fract(lane.h.y * 7.9 + lane.jitter * 3.3));
  paint = mix(paint, vec3(0.012, 0.014, 0.018), glass * detail);
  car.rgb += (1.0 - car.a) * paint * body;
  car.a += (1.0 - car.a) * body;
  shadow = max(shadow, shade);
}

void cityTraffic(vec2 p, vec2 anchor, District d, float pixel, float time, inout vec4 car, inout float shadow) {
  float edgeAcross = d.edgeAcross + dot(p - anchor, d.edge);
  bool arterial = abs(edgeAcross) < ARTERIAL;
  if (!arterial && edgeAcross * d.edgeAcross < 0.0) return;
  vec2 tangent = vec2(-d.edge.y, d.edge.x);
  vec2 local = turn(p, -d.angle) + d.cell * 0.37;
  vec2 cell = local / d.block;
  vec2 k = floor(cell + 0.5);
  vec2 across = (cell - k) * d.block;
  vec2 shift = turn(CAR_SHADOW, -d.angle);
  float wideX = step(mod(k.x, 4.0), 0.5);
  float wideY = step(mod(k.y, 3.0), 0.5);
  float halfX = mix(d.street, d.avenue, wideX);
  float halfY = mix(d.street, d.avenue, wideY);
  if (arterial || abs(across.x) < halfX) {
    float seed = arterial ? d.edgeSeed : hash12(vec2(k.x, 0.5) + d.cell * 7.13 + seedOffset);
    drive(
      arterial ? dot(p, tangent) : local.y,
      arterial ? edgeAcross : across.x,
      arterial ? ARTERIAL : halfX,
      arterial ? 3.0 : 1.0 + wideX,
      -1.0,
      CAR_SPEED * (arterial ? 1.25 : mix(0.8, 1.0, wideX)),
      traffic * (arterial ? 0.8 : mix(0.55, 0.75, wideX)),
      seed,
      arterial ? vec2(dot(CAR_SHADOW, tangent), dot(CAR_SHADOW, d.edge)) : shift.yx,
      time, pixel, car, shadow);
  }
  if (!arterial && abs(across.y) < halfY) {
    float seed = hash12(vec2(0.5, k.y) + d.cell * 3.71 + seedOffset * 1.3);
    drive(local.x, across.y, halfY, 1.0 + wideY, 1.0, CAR_SPEED * mix(0.8, 1.0, wideY), traffic * mix(0.55, 0.75, wideY), seed, shift, time, pixel, car, shadow);
  }
}

void neonDrive(float along, float across, float halfWidth, float lanes, float flow, float density, float seed, float time, float pixel, inout vec3 light) {
  Lane lane = laneAt(along, across, halfWidth, lanes, flow, CAR_SPEED * 1.2, 0.014, seed, time);
  if (lane.h.x >= density) return;
  float tail = lane.pace * 0.4;
  float extent = tail + 0.0012;
  float center = lane.slot * 0.5 + (lane.jitter - 0.5) * max(0.0, lane.slot - extent - 0.002);
  float x = (lane.local - center) * lane.dir - extent * 0.5 + 0.0006;
  float thick = cover(lane.y, max(0.00045, 0.5 * pixel), pixel);
  float head = cover(x, 0.0006, pixel);
  float trail = cover(x + 0.0006 + tail * 0.5, tail * 0.5, pixel) * clamp(1.0 + (x + 0.0006) / tail, 0.0, 1.0);
  float fade = smoothstep(1.5, 4.0, halfWidth / lanes / pixel);
  light += (lane.dir > 0.0 ? trafficLights[0] : trafficLights[1]) * thick * (head * 1.6 + trail * 0.6) * fade;
}

void neonTraffic(vec2 p, Grid grid, float pixel, float time, inout vec3 light) {
  vec2 local = turn(p, grid.angle) / grid.block;
  vec2 k = floor(local + 0.5);
  vec2 across = (local - k) * grid.block;
  float halfX = mod(k.x, 4.0) < 0.5 ? 0.011 : 0.0052;
  float halfY = mod(k.y, 3.0) < 0.5 ? 0.0095 : 0.0048;
  vec2 seed = vec2(hash12(vec2(k.x, 0.5) + grid.district * 7.13 + seedOffset), hash12(vec2(0.5, k.y) + grid.district * 3.71 + seedOffset * 1.3));
  if (abs(across.x) < halfX) neonDrive(local.y * grid.block.y, across.x, halfX, halfX > 0.008 ? 2.0 : 1.0, -1.0, traffic * 0.7, seed.x, time, pixel, light);
  if (abs(across.y) < halfY) neonDrive(local.x * grid.block.x, across.y, halfY, halfY > 0.008 ? 2.0 : 1.0, 1.0, traffic * 0.7, seed.y, time, pixel, light);
}`;

const samplingGlsl = `float interleavedNoise(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}
vec4 pathAt(vec4 open, vec4 close, float s) {
  vec4 slope = close - open;
  vec4 curve = 2.0 * (close + open - 2.0 * cameraMid);
  return cameraMid + s * slope + s * s * curve;
}`;

const compositeShader = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 resolution;
uniform sampler2D plate0;
uniform sampler2D plate1;
uniform sampler2D plate2;
uniform sampler2D plate3;
uniform sampler2D plate4;
uniform sampler2D plate5;
uniform vec4 plateTransform[${PLATE_SLOTS}];
uniform vec4 plateInfo[${PLATE_SLOTS}];
uniform int plateCount;
uniform vec3 fallback;
uniform sampler2D scene;
uniform float sceneMix;
uniform vec4 sceneOpen;
uniform vec4 sceneClose;
uniform sampler2D noiseMap;
uniform vec4 cameraOpen;
uniform vec4 cameraMid;
uniform vec4 cameraClose;
uniform int sampleCount;
uniform float stride;
uniform vec4 cloudLow;
uniform vec4 cloudHigh;
uniform vec4 cloudLayers;
uniform float haze;
uniform float look;
uniform float worldMix;
uniform vec4 tint;
uniform float glare;
uniform float defocus;
uniform float fringe;
uniform float flash;
uniform vec2 audio;
uniform int digital;
uniform vec3 airColor;
uniform vec3 cloudShade;
uniform vec3 cloudLight;
out vec4 outputColor;
#ifdef TRAFFIC
uniform sampler2D trafficPaint;
uniform sampler2D trafficShade;
#endif

vec2 turn(vec2 point, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * point.x - s * point.y, s * point.x + c * point.y);
}

${samplingGlsl}
vec4 plateTexel(int slot, vec2 uv, float lod) {
  if (slot == 0) return textureLod(plate0, uv, lod);
  if (slot == 1) return textureLod(plate1, uv, lod);
  if (slot == 2) return textureLod(plate2, uv, lod);
  if (slot == 3) return textureLod(plate3, uv, lod);
  if (slot == 4) return textureLod(plate4, uv, lod);
  return textureLod(plate5, uv, lod);
}
vec4 sceneSample(vec2 pixel, float s, float lod) {
  vec4 camera = pathAt(sceneOpen, sceneClose, s);
  vec2 local = turn(turn(pixel, camera.w) * camera.z + camera.xy, -cameraMid.w);
  vec4 texel = textureLod(scene, local / resolution + 0.5, lod);
  return vec4(texel.rgb * texel.rgb * texel.a, texel.a);
}
void addPlate(int slot, vec2 ground, float scale, float spread, bool bloom, inout vec3 color, inout float remaining, inout vec3 glow) {
  vec4 transform = plateTransform[slot];
  vec4 info = plateInfo[slot];
  vec2 uv = ground * transform.xy + transform.zw;
  vec2 edge = min(uv, 1.0 - uv);
  float inside = min(edge.x, edge.y);
  if (inside <= 0.0) return;
  float lod = max(0.0, log2(scale * info.x) - 0.25 + spread);
  vec4 texel = plateTexel(slot, uv, lod);
  float weight = (info.y > 0.0 ? smoothstep(0.0, info.y, inside) : 1.0) * info.w;
  if (info.z > 0.5) {
    weight *= texel.a;
  } else if (bloom) {
    vec4 wide = plateTexel(slot, uv, lod + 3.0);
    glow += remaining * weight * (wide.rgb * wide.rgb * wide.a * 2.2 + texel.rgb * texel.rgb * texel.a * 0.6);
  }
  color += remaining * weight * texel.rgb * texel.rgb;
  remaining *= 1.0 - weight;
}
vec3 sampleGround(vec2 ground, float scale, float spread, bool bloom, inout vec3 glow) {
  vec3 world = vec3(0.0);
  float open = 1.0;
  for (int slot = 0; slot < plateCount; slot++) {
    addPlate(slot, ground, scale, spread, bloom, world, open, glow);
    if (open < 0.004) break;
  }
  return world + fallback * open;
}
float cloudShape(vec2 uv, float lod) {
  float broad = textureLod(noiseMap, uv, lod).r;
  float patches = textureLod(noiseMap, uv * 2.0 + vec2(0.13, 0.57), lod + 1.0).r;
  float puffs = textureLod(noiseMap, uv * 5.0 + vec2(0.31, 0.77), lod + 2.3).r;
  float wisps = textureLod(noiseMap, uv * 13.0 + vec2(0.67, 0.19), lod + 3.7).r;
  return broad * 0.56 + patches * 0.26 + puffs * 0.12 + wisps * 0.06;
}
float cloudDensity(float puff, float amount) {
  float threshold = mix(0.8, 0.42, amount);
  return smoothstep(threshold, threshold + 0.13, puff);
}
vec2 cloudLayer(vec2 turned, vec4 camera, vec4 transform, float ceiling, float amount, float band) {
  float lift = camera.z - ceiling;
  if (amount <= 0.0 || lift <= 0.0) return vec2(0.0);
  float ratio = lift / camera.z;
  float visible = smoothstep(0.02, 0.4, ratio);
  if (band > 0.0) visible *= 1.0 - smoothstep(band, band * 2.4, camera.z / ceiling);
  if (visible <= 0.0) return vec2(0.0);
  vec2 uv = (turned * lift + camera.xy) * transform.x + transform.yz;
  float lod = max(0.0, log2(max(lift, 1e-4) * transform.w));
  float blur = log2(max(1.0, stride)) * 0.5;
  float puff = cloudShape(uv, lod + blur);
  float density = cloudDensity(puff, amount) * visible;
  float relief = puff - cloudShape(uv + vec2(0.006, 0.01), lod + blur + 0.6);
  return vec2(density, density * clamp(0.62 + relief * 7.0, 0.0, 1.0));
}
vec3 saturate3(vec3 color, float amount) {
  return mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, amount);
}
vec3 filmic(vec3 color) {
  vec3 x = color * 0.92;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec2 frame = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) - resolution * 0.5;
  float jitter = interleavedNoise(gl_FragCoord.xy);
  float spread = sampleCount > 1 ? max(0.0, log2(max(1.0, stride)) * 0.5) : 0.0;
  spread += defocus > 0.0 ? max(0.0, log2(max(1.0, defocus * inversesqrt(float(sampleCount))))) : 0.0;
  vec3 total = vec3(0.0);
  vec3 weights = vec3(0.0);
  vec3 glow = vec3(0.0);
  vec4 layer = vec4(0.0);
  vec4 sky = vec4(0.0);
  float skySamples = 0.0;
  int skyInterval = max(1, sampleCount / 6);
  for (int index = 0; index < sampleCount; index++) {
    float s = sampleCount > 1 ? (float(index) + jitter) / float(sampleCount) - 0.5 : 0.0;
    vec4 camera = pathAt(cameraOpen, cameraClose, s);
    vec2 lens = defocus > 0.0 ? turn(vec2(defocus * sqrt((float(index) + 0.5) / float(sampleCount)), 0.0), float(index) * 2.39996 + jitter * 6.28318) : vec2(0.0);
    vec2 turned = turn(frame + lens, camera.w);
    vec2 ground = turned * camera.z + camera.xy;
    vec3 weight = vec3(1.0 - fringe * s, 1.0, 1.0 + fringe * s);
    total += sampleGround(ground, camera.z, spread, index == 0, glow) * weight;
    weights += weight;
    if (sceneMix > 0.0) layer += sceneSample(frame + lens, s, spread);
    if (index % skyInterval == 0 && cloudLayers.z + cloudLayers.w > 0.0) {
      vec2 high = cloudLayer(turned, camera, cloudHigh, cloudLayers.y, cloudLayers.w, 0.0);
      vec2 low = cloudLayer(turned, camera, cloudLow, cloudLayers.x, cloudLayers.z, 3.0);
      vec2 shadowUv = ground * cloudHigh.x + cloudHigh.yz + vec2(0.035, 0.05);
      float shadow = cloudLayers.w > 0.0
        ? cloudDensity(cloudShape(shadowUv, max(0.0, log2(camera.z * cloudHigh.w)) + 1.5), cloudLayers.w) * smoothstep(0.0, 0.8, 1.0 - cloudLayers.y / camera.z + 0.3)
        : 0.0;
      sky += vec4(shadow, high.x + low.x * (1.0 - high.x), high.y + low.y * (1.0 - high.x), 0.0);
      skySamples += 1.0;
    }
  }
  vec3 color = total / max(weights, vec3(0.001));
#ifdef TRAFFIC
  ivec2 carTexel = ivec2(gl_FragCoord.xy);
  vec3 lift = texelFetch(trafficPaint, carTexel, 0).rgb;
  lift *= lift * (digital == 1 ? 4.0 : 1.0);
  color = color * texelFetch(trafficShade, carTexel, 0).rgb + lift;
  if (digital == 1) glow += lift * 0.5;
#endif
  vec2 centered = frame / min(resolution.x, resolution.y);
  float radius = dot(centered, centered);
  if (skySamples > 0.0) {
    sky /= skySamples;
    color *= 1.0 - sky.x * 0.5;
    float clouds = clamp(sky.y, 0.0, 1.0);
    float light = sky.z / max(clouds, 0.001);
    vec3 cloud = mix(cloudShade, cloudLight, clamp(light, 0.0, 1.0));
    if (digital == 1) {
      color = mix(color, cloud * 0.2, clouds * 0.35) + cloud * clouds * 0.12;
    } else {
      color = mix(color, cloud, clouds * 0.94);
    }
  }
  color += glow * (digital == 1 ? 0.6 : 0.1) * look;
  color = mix(color, airColor, haze * (0.06 + 0.14 * smoothstep(0.1, 1.0, radius)));
  color *= 1.0 + flash;
  vec3 graded;
  if (digital == 1) {
    graded = filmic(color * 1.05);
    graded = saturate3(graded, 1.25);
    graded *= 1.0 - 0.07 * step(0.5, fract(gl_FragCoord.y * 0.5));
  } else {
    graded = filmic(color * 0.8);
    graded = mix(graded, graded * graded * (3.0 - 2.0 * graded), 0.25);
    graded = saturate3(graded, 1.0);
    float luminance = dot(graded, vec3(0.2126, 0.7152, 0.0722));
    graded *= mix(vec3(0.9, 1.0, 1.1), vec3(1.07, 1.0, 0.9), smoothstep(0.03, 0.55, luminance));
  }
  graded *= 1.0 - 0.5 * smoothstep(0.1, 1.1, radius);
  color = mix(color, max(graded, 0.0), look);
  layer *= sceneMix / float(sampleCount);
  float alpha = clamp(layer.a + (1.0 - layer.a) * worldMix, 0.0, 1.0);
  vec3 blended = layer.rgb + color * worldMix * (1.0 - layer.a);
  vec3 encoded = sqrt(clamp(blended * (1.0 + audio.x) / max(alpha, 0.001), 0.0, 1.0));
  encoded = mix(encoded, encoded * encoded * (3.0 - 2.0 * encoded), audio.y);
  encoded = 1.0 - (1.0 - encoded) * exp(-glare * (0.35 + 0.7 * encoded));
  vec3 overlay = mix(2.0 * encoded * tint.rgb, 1.0 - 2.0 * (1.0 - encoded) * (1.0 - tint.rgb), step(0.5, encoded));
  encoded = mix(encoded, overlay, tint.a) + (jitter - 0.5) / 255.0 * look;
  outputColor = vec4(clamp(encoded, 0.0, 1.0) * alpha, alpha);
}`;

const carShader = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 resolution;
uniform sampler2D roads0;
uniform sampler2D roads1;
uniform sampler2D roads2;
uniform sampler2D roads3;
uniform sampler2D roads4;
uniform sampler2D roads5;
uniform vec4 plateTransform[${PLATE_SLOTS}];
uniform vec4 plateInfo[${PLATE_SLOTS}];
uniform int plateCount;
uniform vec4 cameraOpen;
uniform vec4 cameraMid;
uniform vec4 cameraClose;
uniform int sampleCount;
uniform float stride;
uniform float defocus;
uniform vec2 seedOffset;
uniform vec4 shape;
uniform vec4 land;
uniform vec4 anchors;
uniform float harbor;
uniform float traffic;
uniform vec2 trafficOrigin;
uniform float trafficScale;
uniform float trafficTime;
uniform float trafficShutter;
uniform vec3 trafficLights[2];
layout(location = 0) out vec4 paintLayer;
layout(location = 1) out vec4 shadeLayer;

${worldGlsl}

${trafficGlsl}

${samplingGlsl}
void addRoads(sampler2D roads, int slot, vec2 ground, float scale, float spread, inout vec4 found) {
  if (slot >= plateCount || found.z < 0.004) return;
  vec4 transform = plateTransform[slot];
  vec4 info = plateInfo[slot];
  vec2 uv = ground * transform.xy + transform.zw;
  vec2 edge = min(uv, 1.0 - uv);
  float inside = min(edge.x, edge.y);
  if (inside <= 0.0) return;
  vec4 texel = textureLod(roads, uv, max(0.0, log2(scale * info.x) - 0.25 + spread));
  float weight = (info.y > 0.0 ? smoothstep(0.0, info.y, inside) : 1.0) * info.w * mix(1.0, texel.a, info.z);
  float share = found.z * weight * (1.0 - info.z);
  found.xy += share * texel.rg;
  found.w += share;
  found.z *= 1.0 - weight;
}
vec2 roadsAt(vec2 ground, float scale, float spread) {
  vec4 found = vec4(0.0, 0.0, 1.0, 0.0);
  addRoads(roads0, 0, ground, scale, spread, found);
  addRoads(roads1, 1, ground, scale, spread, found);
  addRoads(roads2, 2, ground, scale, spread, found);
  addRoads(roads3, 3, ground, scale, spread, found);
  addRoads(roads4, 4, ground, scale, spread, found);
  addRoads(roads5, 5, ground, scale, spread, found);
  return vec2(found.x, found.y / max(found.w, 0.001));
}

void main() {
  vec2 frame = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) - resolution * 0.5;
  float jitter = interleavedNoise(gl_FragCoord.xy);
  float spread = sampleCount > 1 ? max(0.0, log2(max(1.0, stride)) * 0.5) : 0.0;
  spread += defocus > 0.0 ? max(0.0, log2(max(1.0, defocus * inversesqrt(float(sampleCount))))) : 0.0;
  vec2 middle = turn(frame, cameraMid.w);
  float before = length(turn(frame, cameraOpen.w) * cameraOpen.z + cameraOpen.xy - middle);
  float after = length(turn(frame, cameraClose.w) * cameraClose.z + cameraClose.xy - middle);
  float smear = (before + after + defocus) * trafficScale / CAR_LENGTH;
  float visible = 1.0 - smoothstep(16.0, 32.0, smear);
  float reach = 2.0 + 2.0 * (max(before, after) + defocus);
  if (visible <= 0.0 || roadsAt(middle, 1.0, spread + log2(reach)).x < 0.0005) {
    paintLayer = vec4(0.0, 0.0, 0.0, 1.0);
    shadeLayer = vec4(1.0);
    return;
  }
  vec4 car = vec4(0.0);
  float carShadow = 0.0;
  float carShade = 0.0;
  vec3 carLight = vec3(0.0);
  vec2 anchor = trafficOrigin + middle * trafficScale;
#ifdef DIGITAL
  Grid grid = neonGrid(anchor);
#else
  District district = districtAt(anchor);
#endif
  for (int index = 0; index < sampleCount; index++) {
    float s = sampleCount > 1 ? (float(index) + jitter) / float(sampleCount) - 0.5 : 0.0;
    vec4 camera = pathAt(cameraOpen, cameraClose, s);
    vec2 lens = defocus > 0.0 ? turn(vec2(defocus * sqrt((float(index) + 0.5) / float(sampleCount)), 0.0), float(index) * 2.39996 + jitter * 6.28318) : vec2(0.0);
    vec2 ground = turn(frame + lens, camera.w) * camera.z + camera.xy;
    float pixel = camera.z * trafficScale;
    vec2 roads = pixel < 0.0055 ? roadsAt(ground, camera.z, spread) : vec2(0.0);
    if (roads.x > 0.02) {
      vec2 p = trafficOrigin + ground * trafficScale;
      float moment = trafficTime + s * trafficShutter;
#ifdef DIGITAL
      vec3 light = vec3(0.0);
      neonTraffic(p, grid, pixel, moment, light);
      carLight += light * roads.x;
#else
      vec4 found = vec4(0.0);
      float shadow = 0.0;
      cityTraffic(p, anchor, district, pixel, moment, found, shadow);
      float fade = roads.x * smoothstep(0.3, 0.9, 0.0016 / pixel);
      car += found * fade;
      carShadow += shadow * fade;
      carShade += roads.y * found.a * fade;
#endif
    }
  }
  float samples = float(sampleCount);
  float cover = min(1.0, car.a / samples);
  vec3 paint = car.rgb / max(car.a, 0.0001) * mix(vec3(1.0), SHADE, carShade / max(car.a, 0.0001));
  vec3 keep = mix(vec3(1.0), SHADE, min(1.0, carShadow / samples) * 0.75) * (1.0 - cover);
  vec3 lift = (paint * cover + carLight / samples) * visible;
#ifdef DIGITAL
  float range = 4.0;
#else
  float range = 1.0;
#endif
  paintLayer = vec4(sqrt(clamp(lift / range, 0.0, 1.0)), 1.0);
  shadeLayer = vec4(mix(vec3(1.0), keep, visible), 1.0);
}`;

const neonCarShader = carShader.replace('#version 300 es\n', '#version 300 es\n#define DIGITAL\n');
const trafficShader = compositeShader.replace(
	'#version 300 es\n',
	'#version 300 es\n#define TRAFFIC\n',
);
const trafficSources = {traffic: trafficShader, cars: carShader, neonCars: neonCarShader};

type Program = {
	readonly program: WebGLProgram;
	readonly uniform: (name: string) => WebGLUniformLocation | null;
};

type PendingProgram = {
	readonly program: WebGLProgram;
	readonly shaders: readonly WebGLShader[];
	readonly label: string;
};

function startProgram(gl: WebGL2RenderingContext, fragment: string, label: string): PendingProgram {
	const program = gl.createProgram();
	const sources = [
		[gl.VERTEX_SHADER, vertexShader],
		[gl.FRAGMENT_SHADER, fragment],
	] as const;
	const shaders = sources.map(([type, source]) => {
		const shader = gl.createShader(type);
		if (!shader) throw new Error(`Sky Shift could not create the ${label} shader.`);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		return shader;
	});
	gl.bindAttribLocation(program, 0, 'position');
	gl.linkProgram(program);
	return {program, shaders, label};
}

function finishProgram(gl: WebGL2RenderingContext, {program, shaders, label}: PendingProgram) {
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		const logs = shaders.map((shader) => gl.getShaderInfoLog(shader)).filter(Boolean);
		throw new Error(
			`Sky Shift ${label} shader: ${logs.join('\n') || gl.getProgramInfoLog(program)}`,
		);
	}
	for (const shader of shaders) {
		gl.detachShader(program, shader);
		gl.deleteShader(shader);
	}
}

function uniformLookup(gl: WebGL2RenderingContext, program: WebGLProgram) {
	const locations = new Map<string, WebGLUniformLocation | null>();
	return (name: string) => {
		if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
		return locations.get(name) ?? null;
	};
}

function mipLevels(width: number, height: number) {
	return Math.floor(Math.log2(Math.max(width, height))) + 1;
}

function linearTexture(gl: WebGL2RenderingContext, mipmapped: boolean, wrap: number) {
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
	gl.texParameteri(
		gl.TEXTURE_2D,
		gl.TEXTURE_MIN_FILTER,
		mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
	);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	return texture;
}

type CachedTexture = {
	readonly texture: WebGLTexture;
	readonly roads: WebGLTexture | null;
	readonly bytes: number;
	readonly width: number;
	used: number;
};

type ImagePlate = {
	readonly kind: 'image';
	readonly key: string;
	readonly bounds: Bounds;
	readonly bitmap: ImageBitmap;
	readonly order: number;
};
type ProceduralPlate = PlateSpec & {readonly kind: 'procedural'};
type AnyPlate = ImagePlate | ProceduralPlate;

function texelSize(plate: AnyPlate) {
	const width = plate.kind === 'image' ? plate.bitmap.width : plate.width;
	return (plate.bounds.maxX - plate.bounds.minX) / Math.max(1, width);
}

function onScreenArea(bounds: Bounds, view: Bounds) {
	const width = Math.min(bounds.maxX, view.maxX) - Math.max(bounds.minX, view.minX);
	const height = Math.min(bounds.maxY, view.maxY) - Math.max(bounds.minY, view.minY);
	return Math.max(0, width) * Math.max(0, height);
}

function selectPlates(
	procedural: readonly PlateSpec[],
	images: readonly ImagePlate[],
	cameras: readonly Camera[],
	route: Route,
): AnyPlate[] {
	const view = cameras
		.map((camera) => footprint(camera, route.width, route.height))
		.reduce((a, b) => union(a, b));
	const finest = Math.min(...cameras.map((camera) => camera.level));
	const visibleImages = images.filter((image) => overlaps(image.bounds, view));
	while (visibleImages.length > IMAGE_SLOTS) {
		const smallest = visibleImages.reduce((a, b) =>
			onScreenArea(a.bounds, view) <= onScreenArea(b.bounds, view) ? a : b,
		);
		visibleImages.splice(visibleImages.indexOf(smallest), 1);
	}
	visibleImages.sort((a, b) => texelSize(a) - texelSize(b) || a.order - b.order);
	const visibleProcedural = procedural
		.filter((plate) => plate.level >= finest - 1 && overlaps(plate.bounds, view))
		.sort((a, b) => a.level - b.level)
		.map((plate): ProceduralPlate => ({...plate, kind: 'procedural'}));
	return [...visibleImages, ...visibleProcedural].slice(0, PLATE_SLOTS);
}

type ShaderState = {
	readonly canvas: OffscreenCanvas;
	readonly gl: WebGL2RenderingContext;
	readonly parallel: KHR_parallel_shader_compile | null;
	readonly composite: WebGLProgram;
	readonly generator: WebGLProgram;
	readonly compositeUniform: (name: string) => WebGLUniformLocation | null;
	readonly generatorUniform: (name: string) => WebGLUniformLocation | null;
	readonly vao: WebGLVertexArrayObject;
	readonly buffer: WebGLBuffer;
	readonly framebuffer: WebGLFramebuffer;
	readonly noise: WebGLTexture;
	readonly scene: WebGLTexture;
	readonly cache: Map<string, CachedTexture>;
	readonly plans: Map<string, PlateSpec[]>;
	readonly maxSize: number;
	compiling: readonly PendingProgram[] | null;
	readonly extras: Map<string, Program>;
	readonly extrasCompiling: Map<string, PendingProgram>;
	layers: {
		readonly paint: WebGLTexture;
		readonly shade: WebGLTexture;
		readonly width: number;
		readonly height: number;
	} | null;
	primed: boolean;
	frame: number;
	users: number;
	disposal: ReturnType<typeof setTimeout> | null;
	warmup: {world: World; bitmaps: readonly ImageBitmap[]} | null;
};

function setup(): ShaderState {
	const canvas = new OffscreenCanvas(1, 1);
	const gl = canvas.getContext('webgl2', {premultipliedAlpha: true, antialias: false});
	if (!gl) throw new Error('Sky Shift requires WebGL2.');
	const parallel = gl.getExtension('KHR_parallel_shader_compile');
	const composite = startProgram(gl, compositeShader, 'composite');
	const generator = startProgram(gl, generatorShader, 'world');
	const vao = gl.createVertexArray();
	const buffer = gl.createBuffer();
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	const noise = linearTexture(gl, true, gl.REPEAT);
	gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.R8,
		NOISE_SIZE,
		NOISE_SIZE,
		0,
		gl.RED,
		gl.UNSIGNED_BYTE,
		cloudNoise(),
	);
	gl.generateMipmap(gl.TEXTURE_2D);
	return {
		canvas,
		gl,
		parallel,
		composite: composite.program,
		generator: generator.program,
		compositeUniform: uniformLookup(gl, composite.program),
		generatorUniform: uniformLookup(gl, generator.program),
		vao,
		buffer,
		framebuffer: gl.createFramebuffer(),
		noise,
		scene: linearTexture(gl, true, gl.CLAMP_TO_EDGE),
		cache: new Map(),
		plans: new Map(),
		maxSize: Math.min(MAX_PLATE_SIZE, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number),
		compiling: [composite, generator],
		extras: new Map(),
		extrasCompiling: new Map(),
		layers: null,
		primed: false,
		frame: 0,
		users: 0,
		disposal: null,
		warmup: null,
	};
}

function destroy(state: ShaderState) {
	const {gl} = state;
	for (const entry of state.cache.values()) {
		gl.deleteTexture(entry.texture);
		gl.deleteTexture(entry.roads);
	}
	state.cache.clear();
	gl.deleteTexture(state.noise);
	gl.deleteTexture(state.scene);
	gl.deleteFramebuffer(state.framebuffer);
	gl.deleteBuffer(state.buffer);
	gl.deleteVertexArray(state.vao);
	gl.deleteProgram(state.composite);
	for (const {program} of [...state.extras.values(), ...state.extrasCompiling.values()])
		gl.deleteProgram(program);
	if (state.layers) {
		gl.deleteTexture(state.layers.paint);
		gl.deleteTexture(state.layers.shade);
	}
	gl.deleteProgram(state.generator);
}

let sharedState: ShaderState | null = null;

function acquireState() {
	if (!sharedState || sharedState.gl.isContextLost()) sharedState = setup();
	const state = sharedState;
	state.users++;
	if (state.disposal) clearTimeout(state.disposal);
	state.disposal = null;
	return state;
}

function releaseState(state: ShaderState) {
	state.users--;
	if (state.users > 0) return;
	state.disposal = setTimeout(() => {
		if (state.users > 0) return;
		destroy(state);
		if (sharedState === state) sharedState = null;
	}, RELEASE_DELAY_MS);
}

function compiled(state: ShaderState) {
	const {compiling, parallel, gl} = state;
	if (!compiling || !parallel) return true;
	return compiling.every(({program}) =>
		gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR),
	);
}

function startTraffic(state: ShaderState, digital: boolean) {
	for (const name of ['traffic', digital ? 'neonCars' : 'cars'] as const) {
		if (state.extras.has(name) || state.extrasCompiling.has(name)) continue;
		state.extrasCompiling.set(name, startProgram(state.gl, trafficSources[name], name));
	}
}

function extraProgram(state: ShaderState, name: keyof typeof trafficSources) {
	const ready = state.extras.get(name);
	if (ready) return ready;
	const pending =
		state.extrasCompiling.get(name) ?? startProgram(state.gl, trafficSources[name], name);
	finishProgram(state.gl, pending);
	state.extrasCompiling.delete(name);
	const program = {program: pending.program, uniform: uniformLookup(state.gl, pending.program)};
	state.extras.set(name, program);
	return program;
}

function trafficPrograms(state: ShaderState, digital: boolean) {
	return {
		composite: extraProgram(state, 'traffic'),
		cars: extraProgram(state, digital ? 'neonCars' : 'cars'),
	};
}

function trafficLayers(state: ShaderState, width: number, height: number) {
	const {gl} = state;
	if (state.layers?.width === width && state.layers.height === height) return state.layers;
	if (state.layers) {
		gl.deleteTexture(state.layers.paint);
		gl.deleteTexture(state.layers.shade);
	}
	gl.activeTexture(gl.TEXTURE0 + LAYER_UNIT);
	const layer = () => {
		const texture = linearTexture(gl, false, gl.CLAMP_TO_EDGE);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
		return texture;
	};
	state.layers = {paint: layer(), shade: layer(), width, height};
	return state.layers;
}

function carsVisible(
	world: World,
	middle: Camera,
	open: readonly number[],
	close: readonly number[],
) {
	if (world.traffic <= 0) return false;
	const lowest = Math.min(1, open[2], close[2]) * 0.9;
	return (middle.scale / world.terrainUnit) * lowest < CAR_PIXEL_LIMIT;
}

function finishCompiling(state: ShaderState) {
	if (!state.compiling) return;
	for (const pending of state.compiling) finishProgram(state.gl, pending);
	state.compiling = null;
}

function planFor(state: ShaderState, world: World) {
	const key = `${world.key}|${world.routeKey}`;
	const cached = state.plans.get(key);
	if (cached) return cached;
	const plates = world.procedural ? planPlates(world.route, state.maxSize) : [];
	if (state.plans.size >= 4) state.plans.clear();
	state.plans.set(key, plates);
	return plates;
}

function cachedBytes(state: ShaderState) {
	return [...state.cache.values()].reduce((sum, entry) => sum + entry.bytes, 0);
}

function evict(state: ShaderState, keep: ReadonlySet<string>, limit = PLATE_BUDGET) {
	let bytes = cachedBytes(state);
	const entries = [...state.cache.entries()].sort((a, b) => a[1].used - b[1].used);
	for (const [key, entry] of entries) {
		if (bytes <= limit) break;
		if (keep.has(key)) continue;
		state.gl.deleteTexture(entry.texture);
		state.gl.deleteTexture(entry.roads);
		state.cache.delete(key);
		bytes -= entry.bytes;
	}
}

function generatePlate(state: ShaderState, world: World, plate: PlateSpec) {
	const {gl, generatorUniform: uniform} = state;
	const levels = mipLevels(plate.width, plate.height);
	const texture = linearTexture(gl, true, gl.CLAMP_TO_EDGE);
	gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, plate.width, plate.height);
	const roads = world.traffic > 0 ? linearTexture(gl, true, gl.CLAMP_TO_EDGE) : null;
	if (roads) gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RG8, plate.width, plate.height);
	gl.bindVertexArray(state.vao);
	gl.bindFramebuffer(gl.FRAMEBUFFER, state.framebuffer);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, roads, 0);
	gl.drawBuffers(roads ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]);
	gl.viewport(0, 0, plate.width, plate.height);
	gl.useProgram(state.generator);
	const {from} = world.route;
	const unit = world.terrainUnit;
	gl.uniform2f(
		uniform('origin'),
		(plate.bounds.minX - from.x) / unit,
		(plate.bounds.minY - from.y) / unit,
	);
	gl.uniform2f(
		uniform('span'),
		(plate.bounds.maxX - plate.bounds.minX) / unit,
		(plate.bounds.maxY - plate.bounds.minY) / unit,
	);
	gl.uniform2f(uniform('size'), plate.width, plate.height);
	gl.uniform1f(uniform('texel'), (plate.bounds.maxX - plate.bounds.minX) / plate.width / unit);
	gl.uniform2f(uniform('seedOffset'), ...world.seedOffset);
	gl.uniform4f(uniform('shape'), ...world.shape);
	gl.uniform4f(uniform('land'), world.land[0], world.land[1], world.land[2], world.land[3]);
	gl.uniform4f(uniform('anchors'), ...world.anchors);
	gl.uniform4f(uniform('seaward'), ...world.seaward);
	gl.uniform1f(uniform('harbor'), world.harbor);
	gl.uniform1i(uniform('digital'), world.digital ? 1 : 0);
	gl.uniform3fv(uniform('palette'), world.palette.flat());
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.generateMipmap(gl.TEXTURE_2D);
	if (roads) {
		gl.bindTexture(gl.TEXTURE_2D, roads);
		gl.generateMipmap(gl.TEXTURE_2D);
	}
	const entry = {
		texture,
		roads,
		bytes: Math.round(plate.width * plate.height * (roads ? 6 : 4) * 1.34),
		width: plate.width,
		used: state.frame,
	};
	state.cache.set(`${world.key}|${plate.key}`, entry);
	return entry;
}

function imageTexture(state: ShaderState, plate: ImagePlate) {
	const {gl} = state;
	const texture = linearTexture(gl, true, gl.CLAMP_TO_EDGE);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate.bitmap);
	gl.generateMipmap(gl.TEXTURE_2D);
	const entry = {
		texture,
		roads: null,
		bytes: Math.round(plate.bitmap.width * plate.bitmap.height * 4 * 1.34),
		width: plate.bitmap.width,
		used: state.frame,
	};
	state.cache.set(plate.key, entry);
	return entry;
}

function cacheKey(world: World, plate: AnyPlate) {
	return plate.kind === 'image' ? plate.key : `${world.key}|${plate.key}`;
}

function imagePlates(world: World, bitmaps: readonly ImageBitmap[]) {
	return world.images.flatMap((image, order): ImagePlate[] => {
		const bitmap = bitmaps[order];
		if (!bitmap) return [];
		return [
			{
				kind: 'image',
				key: `image:${order}:${image.src}`,
				bounds: {
					minX: image.x,
					minY: image.y,
					maxX: image.x + image.width,
					maxY: image.y + image.height,
				},
				bitmap,
				order,
			},
		];
	});
}

function plateTexture(state: ShaderState, world: World, plate: AnyPlate) {
	const key = cacheKey(world, plate);
	const cached = state.cache.get(key);
	if (cached) {
		cached.used = state.frame;
		return cached;
	}
	return plate.kind === 'image' ? imageTexture(state, plate) : generatePlate(state, world, plate);
}

function uploadScene(state: ShaderState, image: OffscreenCanvas) {
	const {gl} = state;
	gl.activeTexture(gl.TEXTURE0 + PLATE_SLOTS);
	gl.bindTexture(gl.TEXTURE_2D, state.scene);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
	gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
	gl.generateMipmap(gl.TEXTURE_2D);
}

function relativeCamera(camera: Camera, middle: Camera) {
	return [
		(camera.x - middle.x) / middle.scale,
		(camera.y - middle.y) / middle.scale,
		camera.scale / middle.scale,
		camera.bearing,
	] as const;
}

function screenTravel(open: readonly number[], close: readonly number[], route: Route) {
	const corner = Math.hypot(route.width, route.height) / 2;
	const pan = Math.hypot(close[0] - open[0], close[1] - open[1]);
	const zoom = Math.abs(close[2] - open[2]) * corner;
	const turn = Math.abs(close[3] - open[3]) * corner;
	return pan + zoom + turn;
}

function cloudTransform(middle: Camera, tile: number, seed: number) {
	const perPixel = middle.scale / tile;
	const wrap = (value: number) => ((value % 1) + 1) % 1;
	return [
		perPixel,
		wrap(middle.x / tile + seed),
		wrap(middle.y / tile + seed * 1.7),
		perPixel * NOISE_SIZE,
	] as const;
}

function drawWorld(
	state: ShaderState,
	params: HtmlInCanvasShaderDrawParams<ShaderProps>,
	world: World,
	progress: number,
) {
	const {gl} = state;
	const {width, height, passedProps} = params;
	const {route} = world;
	state.frame++;
	const frameLength = 1 / Math.max(1, params.presentationDurationInFrames - 1);
	const ends = Math.min(progress, 1 - progress);
	const look = smooth(0, route.jumpShare * 0.3, ends) * world.grade;
	const shutter = world.motionBlur * frameLength * smooth(0, route.jumpShare * 0.4, ends);
	const seconds = (params.presentationDurationInFrames - 1) / passedProps.fps;
	const [push = 0, pushSpeed = 0, mids = 0, highs = 0] = passedProps.reaction;
	const drive = reactionAt(world, progress);
	const camera = (at: number) => {
		const lift = Math.max(0, push + pushSpeed * (at - progress) * seconds);
		const dip = Math.log2(1 + KICK_PUSH * reactionAt(world, at) * lift);
		const base = cameraAt(route, at);
		return dip > 0 ? {...base, scale: base.scale * 2 ** -dip, level: base.level - dip} : base;
	};
	const middle = camera(progress);
	const openCamera = camera(progress - shutter / 2);
	const closeCamera = camera(progress + shutter / 2);
	const open = relativeCamera(openCamera, middle);
	const close = relativeCamera(closeCamera, middle);
	const sceneMix = sceneCoverAt(route, progress);
	const sceneShutter = shutter * SCENE_BLUR_GAIN;
	const sceneOpen = relativeCamera(camera(progress - sceneShutter / 2), middle);
	const sceneClose = relativeCamera(camera(progress + sceneShutter / 2), middle);
	const travel = Math.max(
		screenTravel(open, close, route),
		sceneMix > 0 ? screenTravel(sceneOpen, sceneClose, route) : 0,
	);
	const glare = glareAt(route, progress);
	const defocus = world.blur * glare * Math.min(width, height) * 0.04;
	const samples = Math.round(
		bounded(
			Math.max(Math.ceil(travel / 3.5), defocus > 0.5 ? Math.ceil(4 + defocus * 0.5) : 1),
			1,
			MAX_SAMPLES,
			1,
		),
	);

	const images = imagePlates(world, passedProps.bitmaps);
	const plates = selectPlates(
		planFor(state, world),
		images,
		[openCamera, middle, closeCamera],
		route,
	);
	const textures = plates.map((plate) => plateTexture(state, world, plate));
	evict(state, new Set(plates.map((plate) => cacheKey(world, plate))));

	const cars = carsVisible(world, middle, open, close);
	const traffic = cars ? trafficPrograms(state, world.digital) : null;
	const layers = traffic ? trafficLayers(state, width, height) : null;
	gl.disable(gl.BLEND);
	gl.bindVertexArray(state.vao);
	for (let slot = 0; slot < PLATE_SLOTS; slot++) {
		gl.activeTexture(gl.TEXTURE0 + slot);
		gl.bindTexture(gl.TEXTURE_2D, textures[slot]?.texture ?? state.noise);
		if (!traffic) continue;
		gl.activeTexture(gl.TEXTURE0 + ROAD_UNIT + slot);
		gl.bindTexture(gl.TEXTURE_2D, textures[slot]?.roads ?? textures[slot]?.texture ?? state.noise);
	}
	const shared = (uniform: Program['uniform']) => {
		plates.forEach((plate, slot) => {
			const spanX = plate.bounds.maxX - plate.bounds.minX;
			const spanY = plate.bounds.maxY - plate.bounds.minY;
			gl.uniform4f(
				uniform(`plateTransform[${slot}]`),
				middle.scale / spanX,
				middle.scale / spanY,
				(middle.x - plate.bounds.minX) / spanX,
				(middle.y - plate.bounds.minY) / spanY,
			);
			gl.uniform4f(
				uniform(`plateInfo[${slot}]`),
				(textures[slot].width * middle.scale) / spanX,
				plate.kind === 'image' ? 0.02 : 0.03,
				plate.kind === 'image' ? 1 : 0,
				plate.kind === 'image' ? 1 : 1 - smooth(0.5, 1, middle.level - plate.level),
			);
		});
		for (let slot = 0; slot < PLATE_SLOTS; slot++) {
			gl.uniform1i(uniform(`plate${slot}`), slot);
			gl.uniform1i(uniform(`roads${slot}`), ROAD_UNIT + slot);
		}
		gl.uniform1i(uniform('plateCount'), plates.length);
		gl.uniform2f(uniform('resolution'), width, height);
		gl.uniform4f(uniform('cameraOpen'), ...open);
		gl.uniform4f(uniform('cameraMid'), 0, 0, 1, middle.bearing);
		gl.uniform4f(uniform('cameraClose'), ...close);
		gl.uniform1i(uniform('sampleCount'), samples);
		gl.uniform1f(uniform('stride'), travel / samples);
		gl.uniform1f(uniform('defocus'), defocus);
		gl.uniform1i(uniform('digital'), world.digital ? 1 : 0);
	};

	if (traffic && layers) {
		const {uniform} = traffic.cars;
		gl.bindFramebuffer(gl.FRAMEBUFFER, state.framebuffer);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, layers.paint, 0);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, layers.shade, 0);
		gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
		gl.viewport(0, 0, width, height);
		gl.useProgram(traffic.cars.program);
		shared(uniform);
		gl.uniform1f(uniform('traffic'), world.traffic);
		gl.uniform2f(
			uniform('trafficOrigin'),
			(middle.x - route.from.x) / world.terrainUnit,
			(middle.y - route.from.y) / world.terrainUnit,
		);
		gl.uniform1f(uniform('trafficScale'), middle.scale / world.terrainUnit);
		gl.uniform1f(uniform('trafficTime'), progress * seconds);
		gl.uniform1f(uniform('trafficShutter'), shutter * seconds);
		gl.uniform2f(uniform('seedOffset'), ...world.seedOffset);
		gl.uniform4f(uniform('shape'), ...world.shape);
		gl.uniform4f(uniform('land'), world.land[0], world.land[1], world.land[2], world.land[3]);
		gl.uniform4f(uniform('anchors'), ...world.anchors);
		gl.uniform1f(uniform('harbor'), world.harbor);
		gl.uniform3fv(uniform('trafficLights'), [...world.palette[2], ...world.palette[1]]);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}

	const {program, uniform} = traffic?.composite ?? {
		program: state.composite,
		uniform: state.compositeUniform,
	};
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.viewport(0, 0, width, height);
	gl.useProgram(program);
	shared(uniform);
	if (layers) {
		gl.activeTexture(gl.TEXTURE0 + LAYER_UNIT);
		gl.bindTexture(gl.TEXTURE_2D, layers.paint);
		gl.uniform1i(uniform('trafficPaint'), LAYER_UNIT);
		gl.activeTexture(gl.TEXTURE0 + LAYER_UNIT + 1);
		gl.bindTexture(gl.TEXTURE_2D, layers.shade);
		gl.uniform1i(uniform('trafficShade'), LAYER_UNIT + 1);
	}
	gl.uniform3f(uniform('fallback'), ...world.fallback);

	const scene = progress < 0.5 ? params.nextImage : params.prevImage;
	if (sceneMix > 0 && scene) uploadScene(state, scene);
	else {
		gl.activeTexture(gl.TEXTURE0 + PLATE_SLOTS);
		gl.bindTexture(gl.TEXTURE_2D, state.scene);
	}
	gl.uniform1i(uniform('scene'), PLATE_SLOTS);
	gl.uniform1f(uniform('sceneMix'), scene ? sceneMix : 0);
	gl.uniform4f(uniform('sceneOpen'), ...sceneOpen);
	gl.uniform4f(uniform('sceneClose'), ...sceneClose);

	gl.activeTexture(gl.TEXTURE0 + PLATE_SLOTS + 1);
	gl.bindTexture(gl.TEXTURE_2D, state.noise);
	gl.uniform1i(uniform('noiseMap'), PLATE_SLOTS + 1);

	const short = Math.min(width, height);
	const topScale = 2 ** route.topLevel;
	const endScale = 2 ** (progress < 0.5 ? route.fromLevel : route.toLevel);
	const seed = world.seedOffset[0] / 1000;
	gl.uniform4f(uniform('cloudHigh'), ...cloudTransform(middle, topScale * short * 1.9, seed));
	gl.uniform4f(uniform('cloudLow'), ...cloudTransform(middle, endScale * short * 2.4, seed + 0.31));
	gl.uniform4f(
		uniform('cloudLayers'),
		(endScale * 1.35) / middle.scale,
		(topScale * 0.42) / middle.scale,
		world.clouds * 0.6,
		world.clouds,
	);
	const altitude = clamp01(
		(middle.level - Math.min(route.fromLevel, route.toLevel)) /
			Math.max(0.1, route.topLevel - Math.min(route.fromLevel, route.toLevel)),
	);
	gl.uniform1f(uniform('haze'), world.haze * altitude * 1.6);
	gl.uniform1f(uniform('look'), look);
	gl.uniform1f(uniform('worldMix'), smooth(0, 0.02, ends));
	const [tintRed, tintGreen, tintBlue] = world.tintColor;
	gl.uniform4f(
		uniform('tint'),
		Math.sqrt(tintRed),
		Math.sqrt(tintGreen),
		Math.sqrt(tintBlue),
		world.tint * tintAt(route, progress),
	);
	gl.uniform1f(uniform('glare'), world.bloom * glare);
	gl.uniform1f(uniform('fringe'), 0.55 * smooth(4, 90, travel) * look);
	gl.uniform1f(
		uniform('flash'),
		0.14 * smooth(0.06, 0.5, Math.abs(Math.log2(close[2] / open[2]))) * look,
	);
	gl.uniform2f(uniform('audio'), MID_EXPOSURE * mids * drive, HIGH_CONTRAST * highs * drive);
	const accent = world.palette[3];
	const glowColor = world.palette[2];
	if (world.digital) {
		gl.uniform3f(uniform('airColor'), accent[0] * 0.5, accent[1] * 0.5, accent[2] * 0.5);
		gl.uniform3f(uniform('cloudShade'), accent[0] * 0.5, accent[1] * 0.5, accent[2] * 0.5);
		gl.uniform3f(uniform('cloudLight'), glowColor[0], glowColor[1], glowColor[2]);
	} else {
		gl.uniform3f(uniform('airColor'), 0.2, 0.34, 0.5);
		gl.uniform3f(uniform('cloudShade'), 0.46, 0.53, 0.64);
		gl.uniform3f(uniform('cloudLight'), 1, 0.98, 0.95);
	}
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function transitionProgress(params: HtmlInCanvasShaderDrawParams<ShaderProps>) {
	if (!params.nextImage) return 1;
	if (!params.prevImage) return 0;
	const frames = Math.max(1, params.presentationDurationInFrames);
	return clamp01((params.time * frames) / Math.max(1, frames - 1));
}

const whenIdle = (callback: () => void) => {
	if (typeof requestIdleCallback === 'function') requestIdleCallback(callback, {timeout: 250});
	else setTimeout(callback, 16);
};

function primeComposite(state: ShaderState) {
	const {gl} = state;
	gl.bindFramebuffer(gl.FRAMEBUFFER, null);
	gl.viewport(0, 0, 1, 1);
	gl.useProgram(state.composite);
	gl.bindVertexArray(state.vao);
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	gl.flush();
	state.primed = true;
}

function warmUpStep(state: ShaderState) {
	const job = state.warmup;
	if (!job || state.users === 0 || state.gl.isContextLost()) {
		state.warmup = null;
		return;
	}
	if (!compiled(state)) {
		whenIdle(() => warmUpStep(state));
		return;
	}
	finishCompiling(state);
	if (!state.primed) {
		primeComposite(state);
		whenIdle(() => warmUpStep(state));
		return;
	}
	const {world, bitmaps} = job;
	const plates: AnyPlate[] = [
		...imagePlates(world, bitmaps),
		...planFor(state, world).map((plate): ProceduralPlate => ({...plate, kind: 'procedural'})),
	];
	const next = plates.find((plate) => !state.cache.has(cacheKey(world, plate)));
	if (!next) {
		state.warmup = null;
		return;
	}
	const pixels =
		next.kind === 'image' ? next.bitmap.width * next.bitmap.height : next.width * next.height;
	const texelBytes = next.kind === 'procedural' && world.traffic > 0 ? 6 : 4;
	const limit = PLATE_BUDGET * 0.9 - pixels * texelBytes * 1.34;
	evict(state, new Set(plates.map((plate) => cacheKey(world, plate))), limit);
	if (cachedBytes(state) > limit) {
		state.warmup = null;
		return;
	}
	plateTexture(state, world, next);
	state.gl.flush();
	whenIdle(() => warmUpStep(state));
}

function warmUp(state: ShaderState, world: World, bitmaps: readonly ImageBitmap[]) {
	if (getRemotionEnvironment().isRendering) return;
	const running = state.warmup !== null;
	state.warmup = {world, bitmaps};
	if (world.traffic > 0) startTraffic(state, world.digital);
	if (!running) whenIdle(() => warmUpStep(state));
}

function skyShiftShader(output: OffscreenCanvas) {
	const state = acquireState();
	const context = output.getContext('2d');
	if (!context) throw new Error('Sky Shift could not create its output canvas.');
	let resolved: {key: string; world: World} | null = null;
	return {
		clear: () => context.clearRect(0, 0, output.width, output.height),
		cleanup: () => releaseState(state),
		draw: (params: HtmlInCanvasShaderDrawParams<ShaderProps>) => {
			if (!params.prevImage && !params.nextImage) return;
			const {passedProps, width, height} = params;
			const settings = JSON.stringify(passedProps, (name: string, value: unknown) =>
				PROPS_OUTSIDE_WORLD.has(name) ? undefined : value,
			);
			const frames = params.presentationDurationInFrames;
			const key = `${settings}|${width}|${height}|${frames}`;
			if (!resolved || resolved.key !== key)
				resolved = {key, world: resolveWorld(passedProps, width, height, frames)};
			const progress = transitionProgress(params);
			const scene = progress < 0.5 ? params.nextImage : params.prevImage;
			context.clearRect(0, 0, width, height);
			if (scene && (progress <= 0 || progress >= 1)) {
				context.drawImage(scene, 0, 0, width, height);
				warmUp(state, resolved.world, passedProps.bitmaps);
				return;
			}
			finishCompiling(state);
			if (state.canvas.width !== width || state.canvas.height !== height) {
				state.canvas.width = width;
				state.canvas.height = height;
			}
			drawWorld(state, params, resolved.world, progress);
			context.drawImage(state.canvas, 0, 0);
		},
	};
}

const presentation = makeHtmlInCanvasPresentation<ShaderProps>(skyShiftShader);
const BasePresentation = presentation({
	bitmaps: NO_BITMAPS,
	reaction: SILENT_REACTION,
	fps: 30,
}).component;

const bitmapCache = new Map<string, Promise<ImageBitmap>>();
function loadBitmap(src: string) {
	const cached = bitmapCache.get(src);
	if (cached) return cached;
	const pending = fetch(src)
		.then((response) => {
			if (!response.ok) throw new Error(`Sky Shift could not load ${src} (${response.status}).`);
			return response.blob();
		})
		.then((blob) => createImageBitmap(blob));
	pending.catch(() => bitmapCache.delete(src));
	bitmapCache.set(src, pending);
	return pending;
}

function useWorldImages(images: readonly SkyShiftImage[] | undefined) {
	const sources = useMemo(() => validImages(images).map((image) => image.src), [images]);
	const key = sources.join('\n');
	const [state, setState] = useState<{key: string; bitmaps: readonly ImageBitmap[]} | null>(null);
	const {delayRender, continueRender, cancelRender} = useDelayRender();
	const pending = useRef<number | null>(null);
	const latest = useRef(sources);
	latest.current = sources;
	useLayoutEffect(() => {
		if (key === '') return;
		let active = true;
		const handle = delayRender(`Loading Sky Shift images`, {timeoutInMilliseconds: 120_000});
		pending.current = handle;
		Promise.all(latest.current.map(loadBitmap)).then(
			(bitmaps) => active && setState({key, bitmaps}),
			(error: Error) => active && cancelRender(error),
		);
		return () => {
			active = false;
			pending.current = null;
			continueRender(handle);
		};
	}, [key, delayRender, continueRender, cancelRender]);
	useEffect(() => {
		if (state?.key !== key || pending.current === null) return;
		continueRender(pending.current);
		pending.current = null;
	}, [state, key, continueRender]);
	if (key === '') return NO_BITMAPS;
	return state?.key === key ? state.bitmaps : null;
}

const decodeWindowSeconds = 20;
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

type AudioWindow = {
	readonly id: number;
	readonly samples: Float32Array;
	readonly start: number;
	readonly sampleRate: number;
	readonly durationInSeconds: number;
};

type AudioTrackInfo = {
	readonly track: InputAudioTrack;
	readonly durationInSeconds: number;
	readonly sampleRate: number;
	readonly decodeFromZero: boolean;
};

type AudioSegment = {readonly samples: Float32Array; readonly sampleRate: number};

type AudioSource = {
	readonly src: string;
	readonly input: Input;
	readonly info: Promise<AudioTrackInfo>;
	readonly segments: Map<number, Promise<AudioSegment>>;
	users: number;
};

const idleAudioSources = 2;
const cachedAudioSegments = 6;
const cachedAudioWindows = 4;
const audioSources = new Map<string, AudioSource>();
const audioDurations = new Map<string, number>();
const audioWindows = new Map<string, AudioWindow>();
const audioWindowLoads = new Map<string, Promise<AudioWindow>>();
let nextAudioWindowId = 0;

function keepRecent<K, V>(cache: Map<K, V>, key: K, value: V, limit: number) {
	cache.delete(key);
	cache.set(key, value);
	for (const oldest of cache.keys()) {
		if (cache.size <= limit) return;
		cache.delete(oldest);
	}
}

async function readAudioTrack(input: Input): Promise<AudioTrackInfo> {
	const track = await input.getPrimaryAudioTrack();
	if (!track || (await track.isLive()) || (await track.isRelativeToUnixEpoch()))
		throw new Error('Sky Shift audio needs a finite, non-live audio track.');
	const [durationInSeconds, sampleRate, format] = await Promise.all([
		track.computeDuration(),
		track.getSampleRate(),
		input.getFormat(),
	]);
	// EXTERNAL: Matroska/WebM may need to decode from zero.
	const decodeFromZero = format === MATROSKA || format === WEBM;
	return {track, durationInSeconds, sampleRate, decodeFromZero};
}

function openAudioSource(src: string) {
	let source = audioSources.get(src);
	if (!source) {
		const input = new Input({
			formats: ALL_FORMATS,
			source: new UrlSource(src, {
				// EXTERNAL: A failed read-ahead is otherwise an unhandled rejection, which fails a render.
				handleUnhandledError: (error) =>
					console.warn(`Sky Shift could not prefetch ${src}.`, error),
			}),
		});
		source = {src, input, info: readAudioTrack(input), segments: new Map(), users: 0};
	}
	source.users++;
	keepRecent(audioSources, src, source, Infinity);
	return source;
}

function closeAudioSource(source: AudioSource) {
	source.users--;
	if (source.users === 0 && audioSources.get(source.src) !== source) source.input.dispose();
	const idle = [...audioSources.values()].filter((entry) => entry.users === 0);
	for (const entry of idle.slice(0, -idleAudioSources)) {
		audioSources.delete(entry.src);
		entry.input.dispose();
	}
}

async function decodeAudioSegment(info: AudioTrackInfo, index: number): Promise<AudioSegment> {
	const from = index * decodeWindowSeconds;
	const to = Math.min(info.durationInSeconds, from + decodeWindowSeconds);
	// EXTERNAL: Codecs need preroll before `from`.
	const seek = info.decodeFromZero ? 0 : Math.max(0, from - 1.5);
	let segment: AudioSegment | null = null;
	for await (const {buffer, timestamp} of new AudioBufferSink(info.track).buffers(seek, to)) {
		// EXTERNAL: The decoded rate can differ from the rate the container reports.
		segment ??= {
			samples: new Float32Array(Math.max(0, Math.round((to - from) * buffer.sampleRate))),
			sampleRate: buffer.sampleRate,
		};
		const at = Math.round((timestamp - from) * segment.sampleRate);
		const first = Math.max(0, -at);
		const last = Math.min(buffer.length, segment.samples.length - at);
		if (first < last)
			segment.samples.set(buffer.getChannelData(0).subarray(first, last), at + first);
	}
	return segment ?? {samples: new Float32Array(0), sampleRate: info.sampleRate};
}

function audioSegment(source: AudioSource, info: AudioTrackInfo, index: number) {
	const segment = source.segments.get(index) ?? decodeAudioSegment(info, index);
	keepRecent(source.segments, index, segment, cachedAudioSegments);
	return segment;
}

async function loadAudioWindow(src: string, chunk: number) {
	const source = openAudioSource(src);
	try {
		const info = await source.info;
		audioDurations.set(src, info.durationInSeconds);
		const indices = [chunk - 1, chunk, chunk + 1].filter(
			(index) => index >= 0 && index * decodeWindowSeconds < info.durationInSeconds,
		);
		const segments = await Promise.all(indices.map((index) => audioSegment(source, info, index)));
		const start = Math.max(0, chunk - 1) * decodeWindowSeconds;
		const end = Math.min(info.durationInSeconds, (chunk + 2) * decodeWindowSeconds);
		const sampleRate =
			segments.find((part) => part.samples.length > 0)?.sampleRate ?? info.sampleRate;
		const samples = new Float32Array(Math.max(0, Math.round((end - start) * sampleRate)));
		for (const [position, part] of segments.entries()) {
			const segmentStart = indices[position] * decodeWindowSeconds;
			const at = Math.round((segmentStart - start) * sampleRate);
			samples.set(part.samples.subarray(0, samples.length - at), at);
		}
		const decoded: AudioWindow = {
			id: nextAudioWindowId++,
			samples,
			start,
			sampleRate,
			durationInSeconds: info.durationInSeconds,
		};
		keepRecent(audioWindows, `${src}\n${chunk}`, decoded, cachedAudioWindows);
		return decoded;
	} catch (error) {
		if (audioSources.get(src) === source) audioSources.delete(src);
		throw error;
	} finally {
		closeAudioSource(source);
	}
}

function requestAudioWindow(src: string, chunk: number) {
	const key = `${src}\n${chunk}`;
	const pending =
		audioWindowLoads.get(key) ??
		loadAudioWindow(src, chunk).finally(() => {
			audioWindowLoads.delete(key);
		});
	audioWindowLoads.set(key, pending);
	return pending;
}

function bandLevels(audioData: AudioWindow, tap: number) {
	const time = tap / bandRate;
	if (time < 0 || time >= audioData.durationInSeconds) return silentBandLevels;
	const key = `${audioData.id}:${tap}`;
	const cached = bandLevelCache.get(key);
	if (cached) return cached;
	const {samples} = audioData;
	const first = Math.floor((time - audioData.start) * audioData.sampleRate) - bandFftSize / 2;
	const real = new Float64Array(bandFftSize);
	const imaginary = new Float64Array(bandFftSize);
	for (let index = 0; index < bandFftSize; index++)
		real[bandReversed[index]] = (samples[first + index] ?? 0) * bandWindow[index];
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

const silentEnvelopes = audioBandRanges.map(() => 0);
const bandEnvelopeCache = new Map<string, number[]>();

function bandEnvelopes(audioData: AudioWindow, now: number) {
	if (now < 0 || now / bandRate >= audioData.durationInSeconds) return silentEnvelopes;
	const key = `${audioData.id}:${now}`;
	const cached = bandEnvelopeCache.get(key);
	if (cached) return cached;
	const envelopes = audioBandRanges.map(({floorDb, releaseSeconds}, band) => {
		let reference = Math.max(floorDb, bandLevels(audioData, now)[band]);
		const first = now - bandPeakSeconds * bandRate;
		for (
			let tap = first - (first % bandPeakStep);
			tap <= now + bandPeakSeconds * bandRate;
			tap += bandPeakStep
		)
			reference = Math.max(
				reference,
				bandLevels(audioData, tap)[band] -
					(Math.abs(now - tap) / bandRate) * bandPeakDecayDbPerSecond,
			);
		const releaseTaps = Math.round(releaseSeconds * bandRate);
		let envelope = 0;
		for (let step = 0; step <= releaseTaps; step++) {
			const level = bandLevels(audioData, now - step)[band];
			const value = (level - reference + bandRangeDb) / bandRangeDb;
			envelope = Math.max(envelope, Math.min(1, value) - step / releaseTaps);
		}
		return envelope;
	});
	if (bandEnvelopeCache.size >= 4096) bandEnvelopeCache.clear();
	bandEnvelopeCache.set(key, envelopes);
	return envelopes;
}

const kickFloor = 0.2;
const kickFull = 0.85;
const kickDecay = Math.exp(-1 / (0.2 * bandRate));
const pushStiffness = 40;
const pushWindowTaps = Math.round(0.9 * bandRate);
const levelRise = 1 - Math.exp(-1 / (0.12 * bandRate));
const levelFall = 1 - Math.exp(-1 / (0.5 * bandRate));
const levelWindowTaps = Math.round(1.5 * bandRate);

function kickPush(audioData: AudioWindow, tapTime: number) {
	let kick = 0;
	let position = 0;
	let velocity = 0;
	for (let tap = Math.floor(tapTime) - pushWindowTaps; tap < Math.ceil(tapTime); tap++) {
		const low = bandEnvelopes(audioData, tap)[0] ?? 0;
		kick = Math.max(clamp01((low ** 3 - kickFloor) / (kickFull - kickFloor)), kick * kickDecay);
		const step = Math.min(1, tapTime - tap) / bandRate;
		const error = position - kick;
		const swing = velocity + pushStiffness * error;
		const fade = Math.exp(-pushStiffness * step);
		position = kick + (error + swing * step) * fade;
		velocity = (velocity - pushStiffness * swing * step) * fade;
	}
	return [position, velocity] as const;
}

function smoothedLevel(audioData: AudioWindow, now: number, band: number) {
	const first = now - levelWindowTaps;
	let level = bandEnvelopes(audioData, first)[band] ?? 0;
	for (let tap = first + 1; tap <= now; tap++) {
		const value = bandEnvelopes(audioData, tap)[band] ?? 0;
		level += (value - level) * (value > level ? levelRise : levelFall);
	}
	return level;
}

function audioReaction(audioData: AudioWindow, time: number) {
	if (time < 0 || time >= audioData.durationInSeconds) return SILENT_REACTION;
	const now = Math.floor(time * bandRate + 1e-6);
	const [push, pushSpeed] = kickPush(audioData, time * bandRate);
	return [push, pushSpeed, smoothedLevel(audioData, now, 1), smoothedLevel(audioData, now, 2)];
}

function useAudioReaction(src: string, offsetInSeconds: number, needed: boolean) {
	const {fps} = useVideoConfig();
	const absoluteFrame = Internals.useTimelinePosition();
	const time = Math.max(0, absoluteFrame / fps + bounded(offsetInSeconds, 0, 86400, 0));
	const chunk = Math.floor(time / decodeWindowSeconds);
	const key = `${src}\n${chunk}`;
	const [held, setHeld] = useState<{key: string; audio: AudioWindow} | null>(null);
	const audible = needed && time < (audioDurations.get(src) ?? Infinity);
	const current = held?.key === key ? held.audio : audioWindows.get(key);
	const audio = audible ? current : undefined;
	const missing = audible && !audio;
	const {delayRender, continueRender, cancelRender} = useDelayRender();
	useLayoutEffect(() => {
		if (!missing) return;
		let active = true;
		const handle = delayRender('Loading Sky Shift audio');
		requestAudioWindow(src, chunk).then(
			(decoded) => active && setHeld({key: `${src}\n${chunk}`, audio: decoded}),
			(error: unknown) => active && cancelRender(error),
		);
		return () => {
			active = false;
			continueRender(handle);
		};
	}, [missing, src, chunk, delayRender, continueRender, cancelRender]);
	return audio ? audioReaction(audio, time) : SILENT_REACTION;
}

type PresentationProps = TransitionPresentationComponentProps<SkyShiftProps>;

function withExtras(
	props: PresentationProps,
	extras: Pick<ShaderProps, 'bitmaps' | 'reaction' | 'fps'>,
): TransitionPresentationComponentProps<ShaderProps> {
	return {...props, passedProps: {...props.passedProps, ...extras}};
}

function ReactivePresentation({
	bitmaps,
	audio,
	...props
}: PresentationProps & {bitmaps: readonly ImageBitmap[]; audio: string}) {
	// EXTERNAL: TransitionSeries draws through the entering instance, premounted at progress 0.
	const reaction = useAudioReaction(
		audio,
		props.passedProps.audioOffsetInSeconds ?? 0,
		props.presentationDirection === 'entering' && props.presentationProgress < 1,
	);
	const {fps} = useVideoConfig();
	const forwardImage = props.onElementImage;
	// EXTERNAL: HtmlInCanvasPresentation repaints on a new onElementImage, not on new passedProps.
	const onElementImage: typeof forwardImage = (image, draw) => forwardImage(image, draw);
	return <BasePresentation {...withExtras({...props, onElementImage}, {bitmaps, reaction, fps})} />;
}

function ActivePresentation(props: PresentationProps) {
	const bitmaps = useWorldImages(props.passedProps.images);
	const {fps} = useVideoConfig();
	if (!bitmaps)
		return (
			<AbsoluteFill
				style={{visibility: props.presentationDirection === 'entering' ? 'hidden' : 'visible'}}
			>
				{props.children}
			</AbsoluteFill>
		);
	const {audio} = props.passedProps;
	if (audio) return <ReactivePresentation {...props} bitmaps={bitmaps} audio={audio} />;
	return <BasePresentation {...withExtras(props, {bitmaps, reaction: SILENT_REACTION, fps})} />;
}

function SkyShiftSound({
	src,
	volume,
	handoffInSeconds,
	durationInFrames,
}: {
	src: string;
	volume: number | undefined;
	handoffInSeconds: number | undefined;
	durationInFrames: number;
}) {
	const {fps} = useVideoConfig();
	const share = jumpShareFor(handoffInSeconds, fps, durationInFrames);
	const hitHalfwayThroughLanding = Math.round((1 - share / 2) * (durationInFrames - 1));
	const descentInSound = Math.round(SOUND_DESCENT_STARTS_AT_SECONDS * fps);
	const descentStart =
		hitHalfwayThroughLanding -
		Math.round((SOUND_HIT_AT_SECONDS - SOUND_DESCENT_STARTS_AT_SECONDS) * fps);
	const climbFrames = Math.min(descentStart, descentInSound);
	const fade = Math.max(1, Math.round(SOUND_FADE_SECONDS * fps));
	const level = bounded(volume, 0, 2, 1);
	return (
		<>
			{climbFrames > fade ? (
				<Sequence durationInFrames={climbFrames} layout="none" name="Sky Shift climb">
					<Html5Audio
						name="Sky Shift climb sound"
						src={src}
						trimAfter={climbFrames}
						volume={(frame) => level * clamp01((climbFrames - frame) / fade)}
					/>
				</Sequence>
			) : null}
			<Sequence from={Math.max(0, descentStart)} layout="none" name="Sky Shift descent">
				<Html5Audio
					name="Sky Shift descent sound"
					src={src}
					trimBefore={descentInSound + Math.max(0, -descentStart)}
					volume={(frame) => level * clamp01((frame + 1) / fade)}
				/>
			</Sequence>
		</>
	);
}

function SkyShiftPresentation(props: PresentationProps) {
	const {fps} = useVideoConfig();
	if (props.bothEnteringAndExiting && props.presentationDirection === 'exiting')
		return (
			<BasePresentation
				{...withExtras(props, {bitmaps: NO_BITMAPS, reaction: SILENT_REACTION, fps})}
			/>
		);
	const {sound} = props.passedProps;
	// EXTERNAL: TransitionSeries keeps the entering instance mounted, so the tail outlives the transition.
	return (
		<>
			{sound && props.presentationDirection === 'entering' ? (
				<SkyShiftSound
					src={sound}
					volume={props.passedProps.soundVolume}
					handoffInSeconds={props.passedProps.handoffInSeconds}
					durationInFrames={props.presentationDurationInFrames}
				/>
			) : null}
			<ActivePresentation {...props} />
		</>
	);
}

export const skyShift = (props: SkyShiftProps = {}): TransitionPresentation<SkyShiftProps> => ({
	component: SkyShiftPresentation,
	props,
});
