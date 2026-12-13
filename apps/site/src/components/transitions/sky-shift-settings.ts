import {
	SKY_SHIFT_SOUND,
	type SkyShiftProps,
} from '../../../../../packages/elements/src/elements/sky-shift/sky-shift';
import type {PreviewValue} from '../preview-config';
import {
	booleanControl,
	color,
	numberControl,
	range,
	select,
	type Control,
} from '../preview/controls';

export type Settings = Readonly<Record<string, PreviewValue>>;
export type Tab = 'look' | 'camera' | 'audio';

const ELEMENT_DEFAULTS: Settings = {
	style: 'satellite',
	environment: 'coast',
	seed: 1,
	clouds: 0.5,
	haze: 0.5,
	traffic: 0,
	grade: 0.8,
	tint: 0.5,
	tintColor: '#ff8a3d',
	bloom: 0.5,
	blur: 0.5,
	speed: 1,
	handoffInSeconds: 0.4,
	zoomFrom: 16,
	zoomTill: 12,
	distance: 8,
	steps: 3,
	rotation: 30,
	motionBlur: 0.75,
	terrainScale: 1,
	roughness: 0.5,
	detail: 0.6,
	reactivity: 1,
};

export const DEFAULT_SETTINGS: Settings = {
	...ELEMENT_DEFAULTS,
	clouds: 0.65,
	haze: 0.75,
	grade: 0.25,
	tint: 0.75,
	bloom: 1,
	blur: 0.25,
	seconds: 6,
	speed: 0.7,
	handoffInSeconds: 0.65,
	zoomFrom: 19,
	zoomTill: 15.5,
	distance: 3,
	rotation: 0,
	sound: true,
	react: false,
	reactivity: 1.5,
	playAudio: false,
};

export const PRESETS: readonly {readonly label: string; readonly settings: Settings}[] = [
	{label: 'Coast', settings: {}},
	{label: 'Islands', settings: {environment: 'islands', seed: 4, clouds: 0.55, rotation: -40}},
	{label: 'Mountains', settings: {environment: 'mountains', seed: 9, roughness: 0.8, clouds: 0.35}},
	{
		label: 'Neon city that reacts to the track',
		settings: {style: 'digital', seed: 3, react: true, reactivity: 1.4},
	},
];

export const presetSettings = (index: number): Settings => ({
	...DEFAULT_SETTINGS,
	...PRESETS[index]?.settings,
});

export const activePreset = (settings: Settings) =>
	PRESETS.findIndex((_, index) => {
		const preset = presetSettings(index);
		return Object.keys(settings).every((key) => settings[key] === preset[key]);
	});

export const COLOR_KEYS = ['color0', 'color1', 'color2', 'color3'] as const;
const colorLabels = {
	satellite: ['Water', 'Vegetation', 'Rock', 'Roofs'],
	digital: ['Ground', 'Lines', 'Glow', 'Water and air'],
} as const;

export const colorControls = (settings: Settings) =>
	COLOR_KEYS.map((key, index) =>
		color(key, colorLabels[settings.style === 'digital' ? 'digital' : 'satellite'][index]!),
	);

export const CONTROLS: Readonly<Record<Tab, readonly Control[]>> = {
	look: [
		select('style', 'Style', [
			{value: 'satellite', label: 'Satellite'},
			{value: 'digital', label: 'Digital'},
		]),
		select('environment', 'Environment', [
			{value: 'coast', label: 'Coast'},
			{value: 'islands', label: 'Islands'},
			{value: 'mountains', label: 'Mountains'},
			{value: 'city', label: 'City'},
		]),
		numberControl('seed', 'Seed', 1, 9999, 1),
		range('clouds', 'Clouds', 0, 1, 0.05),
		range('haze', 'Haze', 0, 1, 0.05),
		range('traffic', 'Traffic', 0, 1, 0.05),
		range('grade', 'Grade', 0, 1, 0.05),
		range('tint', 'Tint', 0, 1, 0.05),
		color('tintColor', 'Tint color'),
		range('bloom', 'Bloom', 0, 3, 0.05),
		range('blur', 'Blur', 0, 1, 0.05),
	],
	camera: [
		range('seconds', 'Duration in seconds', 2, 8, 0.5),
		range('speed', 'Speed', 0.5, 2, 0.1),
		range('handoffInSeconds', 'Scene to world in seconds', 0.1, 1.2, 0.05),
		range('zoomFrom', 'Zoom from', 13, 19, 0.5),
		range('zoomTill', 'Zoom till', 6, 18, 0.5),
		range('distance', 'Distance', 2, 30, 1),
		range('steps', 'Zoom steps', 0, 5, 1),
		range('rotation', 'Rotation', -180, 180, 5),
		range('motionBlur', 'Motion blur', 0, 1, 0.05),
	],
	audio: [
		booleanControl('sound', 'Sound effect'),
		booleanControl('react', 'React to the track'),
		range('reactivity', 'Reactivity', 0, 3, 0.1),
		booleanControl('playAudio', 'Play audio'),
	],
};

export const TERRAIN_CONTROLS: readonly Control[] = [
	range('terrainScale', 'Terrain scale', 0.5, 3, 0.1),
	range('roughness', 'Roughness', 0, 1, 0.05),
	range('detail', 'Detail', 0, 1, 0.05),
];

const WORLD_REBUILDING_SLIDERS = [
	'seed',
	'traffic',
	'seconds',
	'speed',
	'handoffInSeconds',
	'zoomFrom',
	'zoomTill',
	'distance',
	'steps',
	'rotation',
	'terrainScale',
	'roughness',
	'detail',
	...COLOR_KEYS,
] as const;

/**
 * What the preview draws: `settled` values for sliders that move the camera path or change the
 * generated world, `live` values for the rest. Each new world value makes Sky Shift rebuild its
 * world textures, about 30 Mpx of shader work mid-flight, and the GPU stall freezes the whole page,
 * slider thumb included. The other settings only change shader uniforms.
 */
export function previewSettings(live: Settings, settled: Settings): Settings {
	const result: Record<string, PreviewValue> = {...live};
	for (const key of WORLD_REBUILDING_SLIDERS) {
		const value = settled[key];
		if (value === undefined) delete result[key];
		else result[key] = value;
	}
	return result;
}

const OPTION_KEYS = [
	'style',
	'environment',
	'seed',
	'terrainScale',
	'roughness',
	'detail',
	'clouds',
	'haze',
	'traffic',
	'distance',
	'speed',
	'handoffInSeconds',
	'steps',
	'rotation',
	'motionBlur',
	'grade',
	'tint',
	'tintColor',
	'bloom',
	'blur',
] as const;

type Option = {readonly key: string; readonly value: unknown; readonly code: string};

const literal = (value: PreviewValue) => (typeof value === 'string' ? `'${value}'` : String(value));

function options(settings: Settings, defaultColors: readonly string[], audio: string): Option[] {
	const result: Option[] = OPTION_KEYS.filter((key) => settings[key] !== ELEMENT_DEFAULTS[key]).map(
		(key) => ({key, value: settings[key], code: literal(settings[key]!)}),
	);
	if (
		settings.zoomFrom !== ELEMENT_DEFAULTS.zoomFrom ||
		settings.zoomTill !== ELEMENT_DEFAULTS.zoomTill
	) {
		const zoom = [Number(settings.zoomFrom), Number(settings.zoomTill)];
		result.push({key: 'zoom', value: zoom, code: `[${zoom.join(', ')}]`});
	}
	if (COLOR_KEYS.some((key) => settings[key] !== undefined)) {
		const colors = COLOR_KEYS.map((key, index) => String(settings[key] ?? defaultColors[index]));
		result.push({key: 'colors', value: colors, code: `[${colors.map(literal).join(', ')}]`});
	}
	if (settings.sound) result.push({key: 'sound', value: SKY_SHIFT_SOUND, code: 'SKY_SHIFT_SOUND'});
	if (settings.react) {
		result.push({key: 'audio', value: audio, code: "staticFile('song.mp3')"});
		if (settings.reactivity !== ELEMENT_DEFAULTS.reactivity)
			result.push({
				key: 'reactivity',
				value: settings.reactivity,
				code: literal(settings.reactivity!),
			});
	}
	return result;
}

export const toShiftProps = (
	settings: Settings,
	defaultColors: readonly string[],
	audio: string,
): SkyShiftProps =>
	Object.fromEntries(
		options(settings, defaultColors, audio).map(({key, value}) => [key, value]),
	) as SkyShiftProps;

/** The `skyShift(...)` call with every option that differs from the element defaults. */
export function configuredCall(settings: Settings, defaultColors: readonly string[], indent = '') {
	const list = options(settings, defaultColors, '');
	if (list.length === 0) return 'skyShift()';
	const lines = list.map(({key, code}) => `${indent}  ${key}: ${code},`);
	return `skyShift({\n${lines.join('\n')}\n${indent}})`;
}

export function configuredCode(
	settings: Settings,
	defaultColors: readonly string[],
	fps: number,
	holdFrames: number,
) {
	const call = configuredCall(settings, defaultColors, '    ');
	const frames = Math.round(Number(settings.seconds) * fps);
	const imports = [
		"import {linearTiming, TransitionSeries} from '@remotion/transitions';",
		...(settings.react ? ["import {staticFile} from 'remotion';"] : []),
		`import {${settings.sound ? 'SKY_SHIFT_SOUND, ' : ''}skyShift} from './sky-shift';`,
	];
	return `${imports.join('\n')}

// Frame counts assume ${fps} fps.
<TransitionSeries>
  <TransitionSeries.Sequence durationInFrames={${frames + holdFrames}}>
    <SceneA />
  </TransitionSeries.Sequence>
  <TransitionSeries.Transition
    presentation={${call}}
    timing={linearTiming({durationInFrames: ${frames}})}
  />
  <TransitionSeries.Sequence durationInFrames={${frames + holdFrames}} premountFor={${fps}}>
    <SceneB />
  </TransitionSeries.Sequence>
</TransitionSeries>`;
}
