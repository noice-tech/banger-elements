import type {
	WorldJumpImage,
	WorldJumpProps,
} from '../../../../../packages/elements/src/elements/world-jump/world-jump';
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
export type Tab = 'look' | 'camera' | 'audio' | 'more';

export const DEFAULT_SETTINGS: Settings = {
	imagery: 'procedural',
	scenes: 'music',
	style: 'satellite',
	environment: 'coast',
	seed: 1,
	clouds: 0.5,
	haze: 0.5,
	grade: 0.8,
	tint: 0.5,
	tintColor: '#ff8a3d',
	bloom: 0.5,
	blur: 0.5,
	seconds: 4,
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
	react: false,
	reactivity: 1,
	playAudio: true,
};

export const PRESETS: readonly {readonly label: string; readonly settings: Settings}[] = [
	{label: 'Coast', settings: {}},
	{label: 'Islands', settings: {environment: 'islands', seed: 4, clouds: 0.55, rotation: -40}},
	{label: 'Mountains', settings: {environment: 'mountains', seed: 9, roughness: 0.8, clouds: 0.35}},
	{
		label: 'Neon city that reacts to the track',
		settings: {style: 'digital', seed: 3, react: true, reactivity: 1.4},
	},
	{label: 'Aerial photos of Geneva', settings: {imagery: 'geneva', rotation: 20, clouds: 0.3}},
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

export const CONTROLS: Readonly<Record<Exclude<Tab, 'more'>, readonly Control[]>> = {
	look: [
		select('imagery', 'World', [
			{value: 'procedural', label: 'Generated'},
			{value: 'geneva', label: 'Aerial photos of Geneva'},
		]),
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
		range('grade', 'Grade', 0, 1, 0.05),
		range('tint', 'Tint', 0, 1, 0.05),
		color('tintColor', 'Tint color'),
		range('bloom', 'Bloom', 0, 1, 0.05),
		range('blur', 'Blur', 0, 1, 0.05),
		select('scenes', 'Demo scenes', [
			{value: 'music', label: 'Synthwave to Rooftop'},
			{value: 'cards', label: 'Title cards'},
		]),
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

const OPTION_KEYS = [
	'style',
	'environment',
	'seed',
	'terrainScale',
	'roughness',
	'detail',
	'clouds',
	'haze',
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

function options(
	settings: Settings,
	defaultColors: readonly string[],
	assets: {readonly audio: string; readonly images: readonly WorldJumpImage[]},
): Option[] {
	const result: Option[] = OPTION_KEYS.filter((key) => settings[key] !== DEFAULT_SETTINGS[key]).map(
		(key) => ({key, value: settings[key], code: literal(settings[key]!)}),
	);
	if (
		settings.zoomFrom !== DEFAULT_SETTINGS.zoomFrom ||
		settings.zoomTill !== DEFAULT_SETTINGS.zoomTill
	) {
		const zoom = [Number(settings.zoomFrom), Number(settings.zoomTill)];
		result.push({key: 'zoom', value: zoom, code: `[${zoom.join(', ')}]`});
	}
	if (COLOR_KEYS.some((key) => settings[key] !== undefined)) {
		const colors = COLOR_KEYS.map((key, index) => String(settings[key] ?? defaultColors[index]));
		result.push({key: 'colors', value: colors, code: `[${colors.map(literal).join(', ')}]`});
	}
	if (settings.imagery === 'geneva')
		result.push({key: 'images', value: assets.images, code: 'aerialFrames'});
	if (settings.react) {
		result.push({key: 'audio', value: assets.audio, code: "staticFile('song.mp3')"});
		if (settings.reactivity !== DEFAULT_SETTINGS.reactivity)
			result.push({
				key: 'reactivity',
				value: settings.reactivity,
				code: literal(settings.reactivity!),
			});
	}
	return result;
}

export const toJumpProps = (
	settings: Settings,
	defaultColors: readonly string[],
	assets: {readonly audio: string; readonly images: readonly WorldJumpImage[]},
): WorldJumpProps =>
	Object.fromEntries(
		options(settings, defaultColors, assets).map(({key, value}) => [key, value]),
	) as WorldJumpProps;

export function configuredCode(
	settings: Settings,
	defaultColors: readonly string[],
	fps: number,
	holdFrames: number,
) {
	const list = options(settings, defaultColors, {audio: '', images: []});
	const call =
		list.length === 0
			? 'worldJump()'
			: `worldJump({\n${list.map(({key, code}) => `      ${key}: ${code},`).join('\n')}\n    })`;
	const frames = Math.round(Number(settings.seconds) * fps);
	const imports = [
		"import {linearTiming, TransitionSeries} from '@remotion/transitions';",
		...(settings.react ? ["import {staticFile} from 'remotion';"] : []),
		"import {worldJump} from './world-jump';",
	];
	const frameList =
		settings.imagery === 'geneva'
			? [
					'',
					'// Your nested aerial frames, each {src, x, y, width, height}.',
					'const aerialFrames = [];',
				]
			: [];
	return `${[...imports, ...frameList].join('\n')}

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
