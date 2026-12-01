import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
	createEffect,
	Easing,
	HtmlInCanvas,
	Interactive,
	random,
	useCurrentFrame,
	useDelayRender,
	useRemotionEnvironment,
	useVideoConfig,
	type InteractivitySchema,
} from 'remotion';

type ImageryProvider = 'usgs' | 'eox' | 'custom';

type SatelliteJumpProps = {
	readonly fromScene?: React.ReactNode;
	readonly toScene?: React.ReactNode;
	readonly fromLongitude?: number;
	readonly fromLatitude?: number;
	readonly toLongitude?: number;
	readonly toLatitude?: number;
	readonly startZoom?: number;
	readonly endZoom?: number;
	readonly steps?: number;
	readonly rotation?: number;
	readonly motionBlur?: number;
	readonly clouds?: number;
	readonly grade?: number;
	readonly provider?: ImageryProvider;
	readonly tileUrl?: string;
	readonly tileSize?: number;
	readonly maxTileZoom?: number;
	readonly attribution?: string;
	readonly showAttribution?: boolean;
};

const satelliteJumpSchema = {
	fromLongitude: {
		type: 'number',
		default: -80.1918,
		min: -180,
		max: 180,
		step: 0.0001,
		description: 'Origin longitude',
		keyframable: false,
		hiddenFromList: false,
	},
	fromLatitude: {
		type: 'number',
		default: 25.7617,
		min: -85,
		max: 85,
		step: 0.0001,
		description: 'Origin latitude',
		keyframable: false,
		hiddenFromList: false,
	},
	toLongitude: {
		type: 'number',
		default: -80.13,
		min: -180,
		max: 180,
		step: 0.0001,
		description: 'Destination longitude',
		keyframable: false,
		hiddenFromList: false,
	},
	toLatitude: {
		type: 'number',
		default: 25.79,
		min: -85,
		max: 85,
		step: 0.0001,
		description: 'Destination latitude',
		keyframable: false,
		hiddenFromList: false,
	},
	startZoom: {
		type: 'number',
		default: 18.75,
		min: 8,
		max: 21,
		step: 0.05,
		description: 'Closest zoom above the origin, for a 1080 px short side',
		keyframable: false,
		hiddenFromList: false,
	},
	endZoom: {
		type: 'number',
		default: 18.75,
		min: 8,
		max: 21,
		step: 0.05,
		description: 'Closest zoom above the destination, for a 1080 px short side',
		keyframable: false,
		hiddenFromList: false,
	},
	steps: {
		type: 'number',
		default: 3,
		min: 0,
		max: 5,
		step: 1,
		description: 'Camera snaps on the way up and down; zero is one smooth move',
		keyframable: false,
		hiddenFromList: false,
	},
	rotation: {
		type: 'number',
		default: 12,
		min: -90,
		max: 90,
		step: 1,
		description: 'Camera turn across the jump in degrees',
		keyframable: false,
		hiddenFromList: false,
	},
	motionBlur: {
		type: 'number',
		default: 0.9,
		min: 0,
		max: 2,
		step: 0.05,
		description: 'Shutter length in frames',
		hiddenFromList: false,
	},
	clouds: {
		type: 'number',
		default: 0.4,
		min: 0,
		max: 1,
		step: 0.05,
		description: 'Cloud cover; zero is a clear sky',
		hiddenFromList: false,
	},
	grade: {
		type: 'number',
		default: 0.7,
		min: 0,
		max: 1,
		step: 0.05,
		description: 'Cinematic color treatment',
		hiddenFromList: false,
	},
	provider: {
		type: 'enum',
		default: 'usgs',
		description: 'Imagery source',
		keyframable: false,
		variants: {
			usgs: {},
			eox: {},
			custom: {
				tileUrl: {
					type: 'string',
					default: '',
					description: 'Tile URL with {z}, {x} and {y}, or {bbox-epsg-3857}',
					keyframable: false,
				},
				tileSize: {
					type: 'number',
					default: 256,
					min: 128,
					max: 1024,
					step: 128,
					description: 'Tile size in pixels',
					keyframable: false,
					hiddenFromList: false,
				},
				maxTileZoom: {
					type: 'number',
					default: 19,
					min: 0,
					max: 22,
					step: 1,
					description: 'Highest zoom the tile source serves',
					keyframable: false,
					hiddenFromList: false,
				},
				attribution: {
					type: 'string',
					default: '',
					description: 'Credit line the tile source requires',
					keyframable: false,
				},
			},
		},
	},
	showAttribution: {
		type: 'boolean',
		default: true,
		description: 'Show the imagery credit',
		keyframable: false,
	},
} as const satisfies InteractivitySchema;

type TileSource = {
	readonly url: string;
	readonly tileSize: number;
	readonly maxZoom: number;
};
type Imagery = {
	readonly ground: TileSource;
	readonly backdrop: TileSource;
	readonly credits: readonly string[];
};

const naipPlus: TileSource = {
	url: 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image',
	tileSize: 512,
	maxZoom: 18,
};
const sentinel2016: TileSource = {
	url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',
	tileSize: 256,
	maxZoom: 14,
};
const USGS_CREDIT =
	'Map services and data available from U.S. Geological Survey, National Geospatial Program.';
const EOX_CREDIT =
	'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)';

function resolveImagery(
	provider: ImageryProvider,
	custom: TileSource,
	attribution: string,
): Imagery {
	if (provider === 'custom') {
		return {ground: custom, backdrop: custom, credits: attribution ? [attribution] : []};
	}
	if (provider === 'eox') {
		return {ground: sentinel2016, backdrop: sentinel2016, credits: [EOX_CREDIT]};
	}
	return {ground: naipPlus, backdrop: sentinel2016, credits: [USGS_CREDIT, EOX_CREDIT]};
}

function bounded(value: number, min: number, max: number, fallback: number) {
	return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (edge0: number, edge1: number, value: number) => {
	const t = clamp01((value - edge0) / (edge1 - edge0));
	return t * t * (3 - 2 * t);
};

const snapEase = Easing.bezier(0.5, 0, 0.1, 1);
const glideEase = Easing.bezier(0.5, 0, 0.2, 1);
const liftEase = Easing.bezier(0.55, 0, 0.2, 1);

const LAUNCH_END = 0.1;
const RISE_END = 0.35;
const TRAVEL_END = 0.65;
const DESCENT_END = 0.9;
const LAUNCH_ZOOM = 1.3;
const SNAP_SHARE = 0.68;
const HOLD_DRIFT = 0.08;
const TRAVEL_SPAN = 0.9;
const MIN_CLIMB = 2.4;
const SCENE_BLUR_GAIN = 1.8;
const PLATE_SPACING = 1.3;
const MAX_PLATE_SIZE = 4096;

type Point = {readonly x: number; readonly y: number};
type Route = {
	readonly from: Point;
	readonly to: Point;
	readonly startZoom: number;
	readonly endZoom: number;
	readonly overviewZoom: number;
	readonly steps: number;
	readonly rotation: number;
	readonly width: number;
	readonly height: number;
};
type Camera = Point & {readonly scale: number; readonly bearing: number; readonly zoom: number};

function mercator(longitude: number, latitude: number): Point {
	const radians = (bounded(latitude, -85, 85, 0) * Math.PI) / 180;
	return {
		x: (bounded(longitude, -180, 180, 0) + 180) / 360,
		y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2,
	};
}

function worldPerPixel(zoom: number, width: number, height: number) {
	return (2 ** -zoom / 256) * (1080 / Math.min(width, height));
}

function planRoute(options: Omit<Route, 'overviewZoom'>): Route {
	const spanX = Math.abs(options.to.x - options.from.x) / (options.width * TRAVEL_SPAN);
	const spanY = Math.abs(options.to.y - options.from.y) / (options.height * TRAVEL_SPAN);
	const scale = Math.max(spanX, spanY, 1e-12);
	const fitted = -Math.log2((scale * 256 * Math.min(options.width, options.height)) / 1080);
	const ceiling = Math.min(options.startZoom, options.endZoom) - MIN_CLIMB;
	return {...options, overviewZoom: Math.max(1, Math.min(fitted, ceiling))};
}

function snapped(t: number, steps: number) {
	const u = clamp01(t);
	if (steps < 1) return glideEase(u);
	const step = Math.min(steps - 1, Math.floor(u * steps));
	const snap = snapEase(clamp01((u * steps - step) / SNAP_SHARE));
	return mix((step + snap) / steps, u, HOLD_DRIFT);
}

function cameraAt(route: Route, progress: number): Camera {
	const t = clamp01(progress);
	const launch = liftEase(clamp01(t / LAUNCH_END));
	const rise = snapped((t - LAUNCH_END) / (RISE_END - LAUNCH_END), route.steps);
	const descent = snapped((t - TRAVEL_END) / (DESCENT_END - TRAVEL_END), route.steps);
	const landing = liftEase(clamp01((t - DESCENT_END) / (1 - DESCENT_END)));
	const travel = glideEase(clamp01((t - RISE_END + 0.02) / (TRAVEL_END - RISE_END + 0.04)));
	const arc = Math.sin(Math.PI * travel) * 0.2;
	const zoom =
		t < 0.5
			? mix(route.startZoom, route.overviewZoom, rise) + (1 - launch) * LAUNCH_ZOOM - arc
			: mix(route.overviewZoom, route.endZoom, descent) + landing * LAUNCH_ZOOM - arc;
	return {
		x: mix(route.from.x, route.to.x, travel),
		y: mix(route.from.y, route.to.y, travel),
		scale: worldPerPixel(zoom, route.width, route.height),
		bearing: route.rotation * (0.25 * rise + 0.5 * travel + 0.25 * descent),
		zoom,
	};
}

type Bounds = {
	readonly minX: number;
	readonly minY: number;
	readonly maxX: number;
	readonly maxY: number;
};
type Side = 'from' | 'to' | 'both';
type Plate = {
	readonly bounds: Bounds;
	readonly zoom: number;
	readonly scale: number;
	readonly side: Side;
	readonly source: TileSource;
	readonly feather: boolean;
};

function footprint(camera: Camera, width: number, height: number): Bounds {
	const cos = Math.abs(Math.cos(camera.bearing));
	const sin = Math.abs(Math.sin(camera.bearing));
	const halfX = ((width * cos + height * sin) / 2) * camera.scale;
	const halfY = ((width * sin + height * cos) / 2) * camera.scale;
	return {
		minX: camera.x - halfX,
		minY: camera.y - halfY,
		maxX: camera.x + halfX,
		maxY: camera.y + halfY,
	};
}

function union(a: Bounds | null, b: Bounds): Bounds {
	if (!a) return b;
	return {
		minX: Math.min(a.minX, b.minX),
		minY: Math.min(a.minY, b.minY),
		maxX: Math.max(a.maxX, b.maxX),
		maxY: Math.max(a.maxY, b.maxY),
	};
}

function expand(bounds: Bounds, amount: number): Bounds {
	const x = (bounds.maxX - bounds.minX) * amount;
	const y = (bounds.maxY - bounds.minY) * amount;
	return {
		minX: bounds.minX - x,
		minY: Math.max(0, bounds.minY - y),
		maxX: bounds.maxX + x,
		maxY: Math.min(1, bounds.maxY + y),
	};
}

function plateZooms(near: number, far: number, steps: number) {
	const gap = near - far;
	const snaps = Math.max(1, steps);
	const perSnap = Math.max(1, Math.ceil(gap / snaps / PLATE_SPACING));
	const count = snaps * perSnap;
	return Array.from({length: count}, (_, index) => near - (gap * index) / count);
}

function planPlates(route: Route, imagery: Imagery): Plate[] {
	const {width, height} = route;
	const cameras = Array.from({length: 481}, (_, index) => ({
		...cameraAt(route, index / 480),
		side: (index <= 240 ? 'from' : 'to') as Side,
	}));
	const cover = (zoom: number, side: Side) =>
		cameras
			.filter((camera) => (side === 'both' || camera.side === side) && camera.zoom >= zoom - 0.12)
			.reduce<Bounds | null>(
				(bounds, camera) => union(bounds, footprint(camera, width, height)),
				null,
			);
	const ground = (zoom: number, side: Side): Plate[] => {
		const bounds = cover(zoom, side);
		return bounds
			? [
					{
						bounds: expand(bounds, 0.04),
						zoom,
						scale: worldPerPixel(zoom, width, height),
						side,
						source: imagery.ground,
						feather: true,
					},
				]
			: [];
	};
	const lowest = Math.min(...cameras.map((camera) => camera.zoom));
	const overview = ground(lowest, 'both');
	const backdropBounds = overview.map((plate) => expand(plate.bounds, 0.6));
	return [
		...backdropBounds.map((bounds) => ({
			bounds,
			zoom: lowest - 3.2,
			scale: worldPerPixel(lowest - 3.2, width, height),
			side: 'both' as const,
			source: imagery.backdrop,
			feather: false,
		})),
		...overview,
		...plateZooms(route.startZoom, route.overviewZoom, route.steps).flatMap((zoom) =>
			ground(zoom, 'from'),
		),
		...plateZooms(route.endZoom, route.overviewZoom, route.steps).flatMap((zoom) =>
			ground(zoom, 'to'),
		),
	];
}

type Tile = {readonly x: number; readonly y: number; readonly z: number};

function plateTiles(plate: Plate): Tile[] {
	const {source, bounds} = plate;
	const wanted = -Math.log2(plate.scale * source.tileSize);
	const z = Math.round(bounded(Math.ceil(wanted - 0.35), 0, source.maxZoom, 0));
	const count = 2 ** z;
	const tiles: Tile[] = [];
	for (let y = Math.floor(bounds.minY * count); y <= Math.floor(bounds.maxY * count); y++) {
		if (y < 0 || y >= count) continue;
		for (let x = Math.floor(bounds.minX * count); x <= Math.floor(bounds.maxX * count); x++) {
			tiles.push({x, y, z});
		}
	}
	return tiles;
}

function tileUrl(template: string, {x, y, z}: Tile) {
	const count = 2 ** z;
	const column = ((x % count) + count) % count;
	const half = 20037508.342789244;
	const size = (2 * half) / count;
	const west = column * size - half;
	const north = half - y * size;
	return template
		.replace(/%7B/gi, '{')
		.replace(/%7D/gi, '}')
		.replaceAll('{bbox-epsg-3857}', [west, north - size, west + size, north].join(','))
		.replaceAll('{z}', String(z))
		.replaceAll('{x}', String(column))
		.replaceAll('{y}', String(y))
		.replaceAll('{-y}', String(count - 1 - y));
}

const MAX_PARALLEL_REQUESTS = 8;
const REQUEST_ATTEMPTS = 4;
const REQUEST_TIMEOUT = 60_000;

const requestQueue: (() => void)[] = [];
let activeRequests = 0;

async function withRequestSlot<T>(task: () => Promise<T>): Promise<T> {
	if (activeRequests >= MAX_PARALLEL_REQUESTS) {
		await new Promise<void>((resolve) => requestQueue.push(resolve));
	} else {
		activeRequests++;
	}
	try {
		return await task();
	} finally {
		const next = requestQueue.shift();
		if (next) next();
		else activeRequests--;
	}
}

async function requestTile(url: string) {
	const response = await fetch(url, {
		mode: 'cors',
		signal: AbortSignal.timeout(REQUEST_TIMEOUT),
	});
	if (response.status === 404 || response.status === 204) return null;
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	const type = response.headers.get('content-type') ?? '';
	if (/json|html|xml/.test(type)) throw new Error(`answered with ${type} instead of an image`);
	return createImageBitmap(await response.blob());
}

async function loadTile(url: string): Promise<ImageBitmap | null> {
	for (let attempt = 1; ; attempt++) {
		try {
			return await withRequestSlot(() => requestTile(url));
		} catch (error) {
			if (attempt === REQUEST_ATTEMPTS) {
				const host = new URL(url, window.location.href).host;
				const reason = error instanceof Error ? error.message : String(error);
				throw new Error(
					`Satellite Jump could not load imagery from ${host} (${reason}). Check the connection, or set provider="custom" with a local tileUrl.`,
				);
			}
			await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
		}
	}
}

type LoadedPlate = Plate & {
	readonly image: OffscreenCanvas;
	readonly coverage: Uint8ClampedArray;
	readonly holes: boolean;
};
const COVERAGE_SIZE = 64;
const EQUATOR_IN_METERS = 40_075_016.7;
const SEAM_REACH_IN_METERS = 11;
const COARSE_METERS_PER_PIXEL = 2;
const MAX_SEAM_BREAK = 4;

type Lane = {
	readonly lanes: number;
	readonly length: number;
	readonly across: number;
	readonly along: number;
};

function repairLanes(
	data: Uint8ClampedArray,
	{lanes, length, across, along}: Lane,
	reach: number,
	coarse: boolean,
) {
	const luma = (offset: number) =>
		data[offset] * 0.3 + data[offset + 1] * 0.59 + data[offset + 2] * 0.11;
	const isDark = (offset: number) =>
		coarse
			? Math.min(data[offset], data[offset + 2]) < 34
			: Math.max(data[offset], data[offset + 1], data[offset + 2]) < 16;
	const isSeam = (offset: number) => {
		if (!isDark(offset)) return false;
		const before = offset - reach * across;
		const after = offset + reach * across;
		if (data[before + 3] < 255 || data[after + 3] < 255) return false;
		const low = Math.min(luma(before), luma(after));
		const high = Math.max(luma(before), luma(after));
		return luma(offset) < low * 0.62 && high - low < high * (coarse ? 0.34 : 0.22);
	};
	const runs: {start: number; count: number}[] = [];
	for (let lane = reach + 1; lane < lanes - reach - 1; lane++) {
		let first = -1;
		let last = -1;
		for (let step = 0; step <= length; step++) {
			if (step < length && isSeam(lane * across + step * along)) {
				if (first < 0) first = step;
				last = step;
				continue;
			}
			if (first < 0 || (step < length && step - last <= MAX_SEAM_BREAK)) continue;
			if (last - first >= (coarse ? 16 : 40)) {
				runs.push({start: lane * across + first * along, count: last - first + 1});
			}
			first = -1;
		}
	}
	const fill = (offset: number) => {
		for (let channel = 0; channel < 3; channel++) {
			const before = data[offset - (reach + 1) * across + channel];
			const after = data[offset + (reach + 1) * across + channel];
			data[offset + channel] = (before + after) / 2;
		}
	};
	for (const {start, count} of runs) {
		for (let step = 0; step < count; step++) fill(start + step * along);
	}
}

function repairSeams(
	context: OffscreenCanvasRenderingContext2D,
	width: number,
	height: number,
	metersPerPixel: number,
) {
	const reach = Math.max(2, Math.ceil(SEAM_REACH_IN_METERS / metersPerPixel));
	const coarse = metersPerPixel > COARSE_METERS_PER_PIXEL;
	const image = context.getImageData(0, 0, width, height);
	const row = width * 4;
	repairLanes(image.data, {lanes: height, length: width, across: row, along: 4}, reach, coarse);
	repairLanes(image.data, {lanes: width, length: height, across: 4, along: row}, reach, coarse);
	context.putImageData(image, 0, 0);
}

function createContext(width: number, height: number) {
	const context = new OffscreenCanvas(width, height).getContext('2d', {willReadFrequently: true});
	if (!context) throw new Error('Satellite Jump could not create a 2D canvas.');
	return context;
}

async function loadPlate(plate: Plate): Promise<LoadedPlate> {
	const spanX = plate.bounds.maxX - plate.bounds.minX;
	const spanY = plate.bounds.maxY - plate.bounds.minY;
	const fit = Math.min(1, MAX_PLATE_SIZE / (Math.max(spanX, spanY) / plate.scale));
	const width = Math.max(1, Math.round((spanX / plate.scale) * fit));
	const height = Math.max(1, Math.round((spanY / plate.scale) * fit));
	const tiles = plateTiles(plate);
	const columns = tiles.map((tile) => tile.x);
	const rows = tiles.map((tile) => tile.y);
	const left = Math.min(...columns);
	const top = Math.min(...rows);
	const {tileSize} = plate.source;
	const mosaicWidth = (Math.max(...columns) - left + 1) * tileSize;
	const mosaicHeight = (Math.max(...rows) - top + 1) * tileSize;
	const mosaic = createContext(mosaicWidth, mosaicHeight);
	await Promise.all(
		tiles.map(async (tile) => {
			const bitmap = await loadTile(tileUrl(plate.source.url, tile));
			if (!bitmap) return;
			mosaic.drawImage(
				bitmap,
				(tile.x - left) * tileSize,
				(tile.y - top) * tileSize,
				tileSize,
				tileSize,
			);
			bitmap.close();
		}),
	);
	const pixelsPerWorld = 2 ** tiles[0].z * tileSize;
	if (plate.feather) {
		repairSeams(mosaic, mosaicWidth, mosaicHeight, EQUATOR_IN_METERS / pixelsPerWorld);
	}
	const context = createContext(width, height);
	context.imageSmoothingQuality = 'high';
	context.drawImage(
		mosaic.canvas,
		plate.bounds.minX * pixelsPerWorld - left * tileSize,
		plate.bounds.minY * pixelsPerWorld - top * tileSize,
		spanX * pixelsPerWorld,
		spanY * pixelsPerWorld,
		0,
		0,
		width,
		height,
	);
	const probe = createContext(COVERAGE_SIZE, COVERAGE_SIZE);
	probe.drawImage(context.canvas, 0, 0, COVERAGE_SIZE, COVERAGE_SIZE);
	const coverage = probe
		.getImageData(0, 0, COVERAGE_SIZE, COVERAGE_SIZE)
		.data.filter((_, index) => index % 4 === 3);
	return {...plate, image: context.canvas, coverage, holes: coverage.some((alpha) => alpha < 250)};
}

function coverageAt(plate: LoadedPlate, point: Point) {
	const u = (point.x - plate.bounds.minX) / (plate.bounds.maxX - plate.bounds.minX);
	const v = (point.y - plate.bounds.minY) / (plate.bounds.maxY - plate.bounds.minY);
	const column = Math.floor(clamp01(u) * (COVERAGE_SIZE - 1));
	const row = Math.floor(clamp01(v) * (COVERAGE_SIZE - 1));
	return plate.coverage[row * COVERAGE_SIZE + column];
}

function assertCoverage(plates: LoadedPlate[], route: Route) {
	for (const side of ['from', 'to'] as const) {
		const closest = plates
			.filter((plate) => plate.side === side)
			.reduce<LoadedPlate | null>(
				(best, plate) => (best && best.zoom >= plate.zoom ? best : plate),
				null,
			);
		if (closest && coverageAt(closest, route[side]) < 128) {
			const {host} = new URL(closest.source.url, window.location.href);
			throw new Error(
				`Satellite Jump found no imagery above the ${side === 'from' ? 'origin' : 'destination'} on ${host}. Move the coordinates, lower the zoom or change the provider.`,
			);
		}
	}
}

async function loadPlates(route: Route, imagery: Imagery) {
	const plates = await Promise.all(planPlates(route, imagery).map(loadPlate));
	assertCoverage(plates, route);
	return plates;
}

const plateCache = new Map<string, Promise<LoadedPlate[]>>();
const MAX_CACHED_ROUTES = 2;

function cachedPlates(key: string, route: Route, imagery: Imagery) {
	const existing = plateCache.get(key);
	if (existing) {
		plateCache.delete(key);
		plateCache.set(key, existing);
		return existing;
	}
	const loading = loadPlates(route, imagery);
	plateCache.set(key, loading);
	loading.catch(() => plateCache.delete(key));
	for (const oldest of plateCache.keys()) {
		if (plateCache.size <= MAX_CACHED_ROUTES) break;
		plateCache.delete(oldest);
	}
	return loading;
}

const NOISE_SIZE = 256;

function cloudNoise() {
	const gradients = Array.from({length: NOISE_SIZE}, (_, index) => {
		const angle = random(`satellite-jump-cloud-${index}`) * Math.PI * 2;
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
	return data;
}

const PLATE_SLOTS = 4;
const MAX_SAMPLES = 40;

const vertexShader = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const fragmentShader = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 resolution;
uniform sampler2D plate0;
uniform sampler2D plate1;
uniform sampler2D plate2;
uniform sampler2D plate3;
uniform sampler2D noiseMap;
uniform vec4 plateTransform[${PLATE_SLOTS}];
uniform vec4 plateInfo[${PLATE_SLOTS}];
uniform int plateCount;
uniform vec4 cameraOpen;
uniform vec4 cameraMid;
uniform vec4 cameraClose;
uniform int sampleCount;
uniform float stride;
uniform vec4 cloudTransform;
uniform float cloudCeiling;
uniform float cloudAmount;
uniform float haze;
uniform float grade;
uniform float fringe;
uniform float flash;
uniform float opacity;
out vec4 outputColor;

const vec3 DEEP_WATER = vec3(0.012, 0.036, 0.075);

float interleavedNoise(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}
vec4 cameraAt(float s) {
  vec4 slope = cameraClose - cameraOpen;
  vec4 curve = 2.0 * (cameraClose + cameraOpen - 2.0 * cameraMid);
  return cameraMid + s * slope + s * s * curve;
}
vec2 turn(vec2 point, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * point.x - s * point.y, s * point.x + c * point.y);
}
vec4 plateTexel(int slot, vec2 uv, float lod) {
  if (slot == 0) return textureLod(plate0, uv, lod);
  if (slot == 1) return textureLod(plate1, uv, lod);
  if (slot == 2) return textureLod(plate2, uv, lod);
  return textureLod(plate3, uv, lod);
}
vec4 samplePlate(int slot, vec2 ground, float scale, float spread) {
  vec4 transform = plateTransform[slot];
  vec4 info = plateInfo[slot];
  vec2 uv = ground * transform.xy + transform.zw;
  vec2 edge = min(uv, 1.0 - uv);
  float inside = min(edge.x, edge.y);
  if (inside <= 0.0) return vec4(0.0);
  float lod = max(0.0, log2(scale * info.x) - 0.3 + spread);
  vec4 texel = plateTexel(slot, uv, lod);
  float weight = texel.a;
  if (info.y > 0.5) weight *= smoothstep(0.5, 1.0, plateTexel(slot, uv, 5.0).a);
  if (info.z > 0.0) weight *= smoothstep(0.0, info.z, inside);
  vec3 color = texel.rgb / max(texel.a, 0.001);
  return vec4(color * color * weight, weight);
}
vec3 sampleGround(vec2 ground, float scale, float spread) {
  vec3 color = vec3(0.0);
  float remaining = 1.0;
  for (int slot = 0; slot < plateCount; slot++) {
    vec4 plate = samplePlate(slot, ground, scale, spread);
    color += plate.rgb * remaining;
    remaining *= 1.0 - plate.a;
    if (remaining < 0.004) break;
  }
  return color + DEEP_WATER * remaining;
}
float cloudShape(vec2 uv, float lod) {
  float broad = textureLod(noiseMap, uv, lod).r;
  float patches = textureLod(noiseMap, uv * 2.0 + vec2(0.13, 0.57), lod + 1.0).r;
  float puffs = textureLod(noiseMap, uv * 5.0 + vec2(0.31, 0.77), lod + 2.3).r;
  float wisps = textureLod(noiseMap, uv * 13.0 + vec2(0.67, 0.19), lod + 3.7).r;
  return broad * 0.56 + patches * 0.26 + puffs * 0.12 + wisps * 0.06;
}
float cloudDensity(float shape) {
  float threshold = mix(0.78, 0.42, cloudAmount);
  return smoothstep(threshold, threshold + 0.13, shape);
}
vec3 saturate3(vec3 color, float amount) {
  return mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, amount);
}
vec3 filmic(vec3 color) {
  vec3 x = color * 0.92;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec2 pixel = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) - resolution * 0.5;
  float jitter = interleavedNoise(gl_FragCoord.xy);
  float spread = sampleCount > 1 ? max(0.0, log2(max(1.0, stride)) * 0.5) : 0.0;
  vec3 total = vec3(0.0);
  vec3 weights = vec3(0.0);
  vec4 sky = vec4(0.0);
  float skySamples = 0.0;
  int skyInterval = max(1, sampleCount / 10);
  for (int index = 0; index < sampleCount; index++) {
    float s = sampleCount > 1 ? (float(index) + jitter) / float(sampleCount) - 0.5 : 0.0;
    vec4 camera = cameraAt(s);
    vec2 turned = turn(pixel, camera.w);
    vec2 ground = turned * camera.z + camera.xy;
    vec3 weight = vec3(1.0 - fringe * s, 1.0, 1.0 + fringe * s);
    total += sampleGround(ground, camera.z, spread) * weight;
    weights += weight;
    if (cloudAmount > 0.0 && index % skyInterval == 0) {
      vec2 shadowUv = ground * cloudTransform.x + cloudTransform.yz + vec2(0.035, 0.05);
      float shadow = cloudDensity(cloudShape(shadowUv, max(0.0, log2(camera.z * cloudTransform.w)) + 1.5));
      float lift = camera.z - cloudCeiling;
      float ratio = lift / camera.z;
      float visible = smoothstep(0.015, 0.4, ratio);
      vec2 skyUv = (turned * max(lift, 0.0) + camera.xy) * cloudTransform.x + cloudTransform.yz;
      float lod = max(0.0, log2(max(lift, 0.0001) * cloudTransform.w));
      float shape = cloudShape(skyUv, lod);
      float density = cloudDensity(shape);
      float relief = shape - cloudShape(skyUv + vec2(0.006, 0.01), lod + 0.6);
      float light = clamp(0.62 + relief * 7.0, 0.0, 1.0);
      float cover = density * visible;
      sky += vec4(shadow * smoothstep(0.0, 0.8, ratio + 0.3), cover, cover * light, 0.0);
      skySamples += 1.0;
    }
  }
  vec3 color = total / max(weights, vec3(0.001));
  vec2 centered = pixel / min(resolution.x, resolution.y);
  float radius = dot(centered, centered);
  if (skySamples > 0.0) {
    sky /= skySamples;
    color *= 1.0 - sky.x * 0.55;
    float cover = clamp(sky.y, 0.0, 1.0);
    float light = sky.z / max(cover, 0.001);
    vec3 cloud = mix(vec3(0.46, 0.53, 0.64), vec3(1.0, 0.98, 0.95), clamp(light, 0.0, 1.0));
    color = mix(color, cloud, cover * 0.94);
  }
  vec3 air = vec3(0.2, 0.34, 0.5);
  color = mix(color, air, haze * (0.05 + 0.1 * smoothstep(0.1, 1.0, radius)));
  color *= 1.0 + flash;
  vec3 graded = filmic(color * 0.8);
  graded = mix(graded, graded * graded * (3.0 - 2.0 * graded), 0.4);
  graded = saturate3(graded, 1.2);
  float luminance = dot(graded, vec3(0.2126, 0.7152, 0.0722));
  graded *= mix(vec3(0.9, 1.0, 1.1), vec3(1.07, 1.0, 0.9), smoothstep(0.03, 0.55, luminance));
  graded *= 1.0 - 0.5 * smoothstep(0.1, 1.1, radius);
  color = mix(color, max(graded, 0.0), grade);
  vec3 encoded = sqrt(clamp(color, 0.0, 1.0)) + (jitter - 0.5) / 255.0;
  outputColor = vec4(clamp(encoded, 0.0, 1.0) * opacity, opacity);
}`;

function compileProgram(gl: WebGL2RenderingContext, fragment: string) {
	const program = gl.createProgram();
	const shaders = [
		[gl.VERTEX_SHADER, vertexShader],
		[gl.FRAGMENT_SHADER, fragment],
	] as const;
	const compiled = shaders.map(([type, source]) => {
		const shader = gl.createShader(type);
		if (!shader) throw new Error('Satellite Jump could not create a shader.');
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		return shader;
	});
	gl.bindAttribLocation(program, 0, 'position');
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		const log = compiled.map((shader) => gl.getShaderInfoLog(shader)).join('\n');
		throw new Error(`Satellite Jump shader failed: ${gl.getProgramInfoLog(program)}\n${log}`);
	}
	for (const shader of compiled) gl.deleteShader(shader);
	return program;
}

function createQuad(gl: WebGL2RenderingContext) {
	const vao = gl.createVertexArray();
	const buffer = gl.createBuffer();
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	return {vao, buffer};
}

type JumpState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly quad: ReturnType<typeof createQuad>;
	readonly noise: WebGLTexture;
	readonly uniforms: (name: string) => WebGLUniformLocation | null;
	readonly textures: Map<LoadedPlate, WebGLTexture>;
};

function setupJump(canvas: HTMLCanvasElement): JumpState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl) throw new Error('Satellite Jump requires WebGL2.');
	const program = compileProgram(gl, fragmentShader);
	const quad = createQuad(gl);
	const noise = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, noise);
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
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	const locations = new Map<string, WebGLUniformLocation | null>();
	const uniforms = (name: string) => {
		if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
		return locations.get(name) ?? null;
	};
	return {gl, program, quad, noise, uniforms, textures: new Map()};
}

function cleanupJump({gl, program, quad, noise, textures}: JumpState) {
	for (const texture of textures.values()) gl.deleteTexture(texture);
	textures.clear();
	gl.deleteTexture(noise);
	gl.deleteBuffer(quad.buffer);
	gl.deleteVertexArray(quad.vao);
	gl.deleteProgram(program);
}

function plateTexture({gl, textures}: JumpState, plate: LoadedPlate) {
	const existing = textures.get(plate);
	if (existing) return existing;
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate.image);
	gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	textures.set(plate, texture);
	return texture;
}

function visiblePlates(plates: LoadedPlate[], camera: Camera, side: Side) {
	const ground = plates
		.filter((plate) => plate.feather && (plate.side === 'both' || plate.side === side))
		.sort((a, b) => b.zoom - a.zoom);
	const coarserIndex = ground.findIndex((plate) => plate.zoom <= camera.zoom - 0.12);
	const last = coarserIndex === -1 ? ground.length - 1 : coarserIndex;
	const first = Math.max(0, last - (PLATE_SLOTS - 2));
	return [
		...ground.slice(first, last + 1),
		...plates.filter((plate) => !plate.feather).slice(0, 1),
	].slice(0, PLATE_SLOTS);
}

type JumpFrame = {
	readonly route: Route;
	readonly plates: LoadedPlate[];
	readonly progress: number;
	readonly frameLength: number;
	readonly motionBlur: number;
	readonly clouds: number;
	readonly grade: number;
	readonly opacity: number;
};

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

function drawJump(state: JumpState, frame: JumpFrame) {
	const {gl, uniforms, quad, program} = state;
	const {route, progress, frameLength} = frame;
	const shutter = frame.motionBlur * frameLength;
	const middle = cameraAt(route, progress);
	const open = relativeCamera(cameraAt(route, progress - shutter / 2), middle);
	const close = relativeCamera(cameraAt(route, progress + shutter / 2), middle);
	const travel = screenTravel(open, close, route);
	const samples = Math.round(bounded(Math.ceil(travel / 2.5), 1, MAX_SAMPLES, 1));
	const side = progress <= 0.5 ? 'from' : 'to';
	const plates = visiblePlates(frame.plates, middle, side);

	gl.viewport(0, 0, route.width, route.height);
	gl.disable(gl.BLEND);
	gl.useProgram(program);
	gl.bindVertexArray(quad.vao);
	plates.forEach((plate, slot) => {
		const spanX = plate.bounds.maxX - plate.bounds.minX;
		const spanY = plate.bounds.maxY - plate.bounds.minY;
		gl.activeTexture(gl.TEXTURE0 + slot);
		gl.bindTexture(gl.TEXTURE_2D, plateTexture(state, plate));
		gl.uniform4f(
			uniforms(`plateTransform[${slot}]`),
			middle.scale / spanX,
			middle.scale / spanY,
			(middle.x - plate.bounds.minX) / spanX,
			(middle.y - plate.bounds.minY) / spanY,
		);
		gl.uniform4f(
			uniforms(`plateInfo[${slot}]`),
			(plate.image.width * middle.scale) / spanX,
			plate.holes ? 1 : 0,
			plate.feather ? 0.035 : 0,
			0,
		);
		gl.uniform1i(uniforms(`plate${slot}`), slot);
	});
	for (let slot = plates.length; slot < PLATE_SLOTS; slot++) {
		gl.uniform1i(uniforms(`plate${slot}`), 0);
	}
	gl.activeTexture(gl.TEXTURE0 + PLATE_SLOTS);
	gl.bindTexture(gl.TEXTURE_2D, state.noise);
	gl.uniform1i(uniforms('noiseMap'), PLATE_SLOTS);

	const overviewScale = worldPerPixel(route.overviewZoom, route.width, route.height);
	const cloudTile = overviewScale * Math.min(route.width, route.height) * 1.9;
	const cloudsPerPixel = middle.scale / cloudTile;
	const altitude = clamp01(
		(route.startZoom - middle.zoom) / Math.max(0.1, route.startZoom - route.overviewZoom),
	);
	gl.uniform2f(uniforms('resolution'), route.width, route.height);
	gl.uniform1i(uniforms('plateCount'), plates.length);
	gl.uniform4f(uniforms('cameraOpen'), ...open);
	gl.uniform4f(uniforms('cameraMid'), 0, 0, 1, middle.bearing);
	gl.uniform4f(uniforms('cameraClose'), ...close);
	gl.uniform1i(uniforms('sampleCount'), samples);
	gl.uniform1f(uniforms('stride'), travel / samples);
	gl.uniform4f(
		uniforms('cloudTransform'),
		cloudsPerPixel,
		(middle.x / cloudTile) % 1,
		(middle.y / cloudTile) % 1,
		cloudsPerPixel * NOISE_SIZE,
	);
	gl.uniform1f(uniforms('cloudCeiling'), (overviewScale * 0.42) / middle.scale);
	gl.uniform1f(uniforms('cloudAmount'), frame.clouds);
	gl.uniform1f(uniforms('haze'), altitude);
	gl.uniform1f(uniforms('grade'), frame.grade);
	gl.uniform1f(uniforms('fringe'), 0.55 * smooth(4, 90, travel) * frame.grade);
	gl.uniform1f(
		uniforms('flash'),
		0.14 * smooth(0.06, 0.5, Math.abs(Math.log2(close[2] / open[2]))) * frame.grade,
	);
	gl.uniform1f(uniforms('opacity'), frame.opacity);
	gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error(`Satellite Jump failed to draw: ${error}`);
}

function JumpCanvas(frame: JumpFrame) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<JumpState | null>(null);
	const {delayRender, continueRender, cancelRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		try {
			state.current = setupJump(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Satellite Jump lost its WebGL context.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			if (!current) return;
			cleanupJump(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, [cancelRender]);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Satellite Jump');
		try {
			drawJump(state.current, frame);
		} catch (error) {
			cancelRender(error);
		} finally {
			continueRender(handle);
		}
	}, [frame, delayRender, continueRender, cancelRender]);
	return (
		<canvas
			ref={canvasRef}
			width={frame.route.width}
			height={frame.route.height}
			style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
		/>
	);
}

type SceneParams = {readonly blur: number};
type SceneState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly quad: ReturnType<typeof createQuad>;
	readonly texture: WebGLTexture;
};

const sceneShader = `#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec2 resolution;
uniform float blur;
out vec4 outputColor;
void main() {
  vec2 uv = vec2(gl_FragCoord.x / resolution.x, 1.0 - gl_FragCoord.y / resolution.y);
  vec2 offset = uv - 0.5;
  float travel = length(offset * resolution) * (1.0 - 1.0 / (1.0 + blur));
  int count = int(clamp(ceil(travel / 2.0), 1.0, 48.0));
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec4 total = vec4(0.0);
  for (int index = 0; index < count; index++) {
    float s = count > 1 ? (float(index) + jitter) / float(count) : 0.0;
    vec4 texel = texture(scene, offset / (1.0 + blur * s) + 0.5);
    total += vec4(texel.rgb * texel.rgb, texel.a);
  }
  total /= float(count);
  outputColor = vec4(sqrt(total.rgb), total.a);
}`;

const sceneEffect = createEffect<SceneParams, SceneState>({
	type: 'dev.banger-elements.satellite-jump-scene',
	label: 'satelliteJumpScene()',
	documentationLink: 'https://banger-elements.dev',
	backend: 'webgl2',
	calculateKey: (params) => `satellite-jump-scene-${JSON.stringify(params)}`,
	setup: (canvas) => {
		const gl = canvas.getContext('webgl2', {premultipliedAlpha: true});
		if (!gl) throw new Error('Satellite Jump requires WebGL2.');
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		return {gl, program: compileProgram(gl, sceneShader), quad: createQuad(gl), texture};
	},
	apply: ({source, width, height, params, state, flipSourceY}) => {
		const {gl, program, quad, texture} = state;
		gl.viewport(0, 0, width, height);
		gl.useProgram(program);
		gl.bindVertexArray(quad.vao);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !flipSourceY);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource);
		gl.uniform1i(gl.getUniformLocation(program, 'scene'), 0);
		gl.uniform2f(gl.getUniformLocation(program, 'resolution'), width, height);
		gl.uniform1f(gl.getUniformLocation(program, 'blur'), params.blur);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	},
	cleanup: ({gl, program, quad, texture}) => {
		gl.deleteTexture(texture);
		gl.deleteBuffer(quad.buffer);
		gl.deleteVertexArray(quad.vao);
		gl.deleteProgram(program);
	},
	schema: {},
	validateParams: () => undefined,
});

function SceneLayer({
	children,
	width,
	height,
	blur,
}: SceneParams & {
	readonly children: React.ReactNode;
	readonly width: number;
	readonly height: number;
}) {
	if (HtmlInCanvas.isSupported()) {
		return (
			<HtmlInCanvas
				width={width}
				height={height}
				showInTimeline={false}
				effects={[sceneEffect({blur})]}
			>
				{children}
			</HtmlInCanvas>
		);
	}
	const radius = blur * Math.min(width, height) * 0.06;
	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				filter: radius > 0.2 ? `blur(${radius}px)` : undefined,
			}}
		>
			{children}
		</div>
	);
}

function sceneBlur(route: Route, progress: number, shutter: number) {
	const open = cameraAt(route, progress - shutter / 2).zoom;
	const close = cameraAt(route, progress + shutter / 2).zoom;
	return 2 ** (Math.abs(close - open) * SCENE_BLUR_GAIN) - 1;
}

type ImageryState = {
	readonly key: string;
	readonly plates: LoadedPlate[] | null;
	readonly error: Error | null;
};

function useImagery(key: string, route: Route, imagery: Imagery): ImageryState {
	const [state, setState] = useState<ImageryState>({key: '', plates: null, error: null});
	const {delayRender, continueRender, cancelRender} = useDelayRender();
	const {isRendering} = useRemotionEnvironment();
	const pending = useRef<number | null>(null);
	const request = useRef({route, imagery});
	useLayoutEffect(() => {
		request.current = {route, imagery};
	});
	useLayoutEffect(() => {
		let active = true;
		const handle = delayRender('Loading aerial imagery for Satellite Jump', {
			timeoutInMilliseconds: 240_000,
		});
		pending.current = handle;
		cachedPlates(key, request.current.route, request.current.imagery).then(
			(plates) => active && setState({key, plates, error: null}),
			(error: Error) => {
				if (!active) return;
				if (isRendering) cancelRender(error);
				setState({key, plates: null, error});
			},
		);
		return () => {
			active = false;
			continueRender(handle);
		};
	}, [key, delayRender, continueRender, cancelRender, isRendering]);
	useEffect(() => {
		if (state.key !== key || pending.current === null) return;
		continueRender(pending.current);
		pending.current = null;
	}, [state, key, continueRender]);
	return state.key === key ? state : {key, plates: null, error: null};
}

function ImageryMessage({error, size}: {readonly error: Error; readonly size: number}) {
	return (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				padding: size * 0.1,
				boxSizing: 'border-box',
				background: '#0b1220',
				color: '#ffffff',
				fontFamily: 'sans-serif',
				fontSize: size * 0.03,
				lineHeight: 1.4,
				textAlign: 'center',
			}}
		>
			{error.message}
		</div>
	);
}

const SatelliteJumpInner: React.FC<SatelliteJumpProps> = ({
	fromScene,
	toScene,
	fromLongitude = satelliteJumpSchema.fromLongitude.default,
	fromLatitude = satelliteJumpSchema.fromLatitude.default,
	toLongitude = satelliteJumpSchema.toLongitude.default,
	toLatitude = satelliteJumpSchema.toLatitude.default,
	startZoom = satelliteJumpSchema.startZoom.default,
	endZoom = satelliteJumpSchema.endZoom.default,
	steps = satelliteJumpSchema.steps.default,
	rotation = satelliteJumpSchema.rotation.default,
	motionBlur = satelliteJumpSchema.motionBlur.default,
	clouds = satelliteJumpSchema.clouds.default,
	grade = satelliteJumpSchema.grade.default,
	provider = satelliteJumpSchema.provider.default,
	tileUrl: customTileUrl = satelliteJumpSchema.provider.variants.custom.tileUrl.default,
	tileSize = satelliteJumpSchema.provider.variants.custom.tileSize.default,
	maxTileZoom = satelliteJumpSchema.provider.variants.custom.maxTileZoom.default,
	attribution = satelliteJumpSchema.provider.variants.custom.attribution.default,
	showAttribution = satelliteJumpSchema.showAttribution.default,
}) => {
	const frame = useCurrentFrame();
	const config = useVideoConfig();
	const width = Math.round(bounded(config.width, 16, 3840, 1920));
	const height = Math.round(bounded(config.height, 16, 3840, 1080));
	const frameLength = 1 / Math.max(1, config.durationInFrames - 1);
	const progress = clamp01(frame * frameLength);
	const route = useMemo(
		() =>
			planRoute({
				from: mercator(fromLongitude, fromLatitude),
				to: mercator(toLongitude, toLatitude),
				startZoom: bounded(startZoom, 8, 21, 18.75),
				endZoom: bounded(endZoom, 8, 21, 18.75),
				steps: Math.round(bounded(steps, 0, 5, 3)),
				rotation: (bounded(rotation, -90, 90, 0) * Math.PI) / 180,
				width,
				height,
			}),
		[
			fromLongitude,
			fromLatitude,
			toLongitude,
			toLatitude,
			startZoom,
			endZoom,
			steps,
			rotation,
			width,
			height,
		],
	);
	const imagery = useMemo(
		() =>
			resolveImagery(
				provider,
				{
					url: customTileUrl,
					tileSize: Math.round(bounded(tileSize, 128, 1024, 256)),
					maxZoom: Math.round(bounded(maxTileZoom, 0, 22, 19)),
				},
				attribution,
			),
		[provider, customTileUrl, tileSize, maxTileZoom, attribution],
	);
	const {plates, error} = useImagery(JSON.stringify([route, imagery]), route, imagery);
	const blur = bounded(motionBlur, 0, 2, 0.9);
	const launch = liftEase(clamp01(progress / LAUNCH_END));
	const landing = liftEase(clamp01((progress - DESCENT_END) / (1 - DESCENT_END)));
	const opacity = smooth(0.22, 0.7, launch) * (1 - smooth(0.3, 0.78, landing));
	const shutter = blur * frameLength;
	return (
		<>
			{fromScene && progress < LAUNCH_END + 0.04 ? (
				<SceneLayer width={width} height={height} blur={sceneBlur(route, progress, shutter)}>
					{fromScene}
				</SceneLayer>
			) : null}
			{toScene && progress > DESCENT_END - 0.04 ? (
				<SceneLayer width={width} height={height} blur={sceneBlur(route, progress, shutter)}>
					{toScene}
				</SceneLayer>
			) : null}
			{plates ? (
				<JumpCanvas
					route={route}
					plates={plates}
					progress={progress}
					frameLength={frameLength}
					motionBlur={blur}
					clouds={bounded(clouds, 0, 1, 0.4)}
					grade={bounded(grade, 0, 1, 0.7)}
					opacity={opacity}
				/>
			) : null}
			{error ? <ImageryMessage error={error} size={Math.min(width, height)} /> : null}
			{showAttribution && plates ? (
				<div
					style={{
						position: 'absolute',
						right: Math.min(width, height) * 0.014,
						bottom: Math.min(width, height) * 0.012,
						left: Math.min(width, height) * 0.014,
						opacity: opacity * 0.8,
						color: '#ffffff',
						textShadow: '0 1px 3px #000000b0',
						fontFamily: 'sans-serif',
						fontSize: Math.min(width, height) * 0.0125,
						lineHeight: 1.35,
						textAlign: 'right',
					}}
				>
					{imagery.credits.map((credit) => (
						<div key={credit}>{credit}</div>
					))}
				</div>
			) : null}
		</>
	);
};

export const SatelliteJump = Interactive.create({
	Component: SatelliteJumpInner,
	layout: 'absolute-fill',
	componentName: '<SatelliteJump>',
	schema: satelliteJumpSchema,
});
