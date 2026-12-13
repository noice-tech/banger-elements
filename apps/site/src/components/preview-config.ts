export type PreviewValue = string | number | boolean;

const advancedKeys = new Set([
	'impact',
	'responseSmoothness',
	'detail',
	'dynamics',
	'shineX',
	'shineY',
	'shineZ',
	'shineIntensity',
	'shineSize',
	'roughness',
	'iridescence',
	'envMapIntensity',
	'quality',
	'mappingMode',
	'audioLights',
	'autoRotate',
	'rotationSpeed',
	'sampleCount',
	'trailDepth',
	'waveDelay',
	'motionBlur',
	'glowBlur',
	'glowSpread',
	'maskHalo',
]);

export const isAdvancedControl = (key: string) => advancedKeys.has(key);

const wrapperSlugs = new Set(['vhs', 'fisheye', 'wet-glass']);
export const isWrapper = (slug: string) => wrapperSlugs.has(slug);

/** Image props the preview fills from a local file, with the controls that only apply once it is set. */
export const imageInputs: Partial<
	Record<string, {prop: string; label: string; dependents: readonly string[]}>
> = {
	halo: {prop: 'artworkSrc', label: 'Artwork', dependents: []},
	chrome: {prop: 'textureSrc', label: 'Texture', dependents: ['textureScale', 'textureBlend']},
	downfall: {prop: 'textureSrc', label: 'Texture', dependents: []},
	rain: {prop: 'textureSrc', label: 'Background texture', dependents: []},
};

const circleVariantControls: Record<string, string[]> = {
	count: ['radial-bars', 'dotted-ring'],
	barWidth: ['radial-bars'],
	lineWidth: ['glow-ring'],
	showLines: ['glow-ring'],
	lineThickness: ['waveform-ring'],
	dotSize: ['dotted-ring'],
};

const conditionalControls: Partial<
	Record<string, Record<string, (props: Record<string, PreviewValue>) => boolean>>
> = {
	cathedral: {mosaicColor: (props) => !props.hideMosaic},
	flowers: {color: (props) => props.colorMode === 'solid'},
	waveform: {color: (props) => props.colorMode !== 'frequency'},
	oscilloscope: {timeSpanMs: (props) => props.displayMode !== 'single-cycle'},
};

export function isControlVisible(slug: string, props: Record<string, PreviewValue>, key: string) {
	const condition = conditionalControls[slug]?.[key];
	if (condition) return condition(props);
	if (!['circle', 'spectre'].includes(slug)) return true;
	if (key === 'middleColor') return props.colorMode === 'gradient-3';
	if (['startColor', 'endColor'].includes(key)) return props.colorMode !== 'rainbow';
	if (['rainbowSpeed', 'saturation', 'brightness'].includes(key))
		return props.colorMode === 'rainbow';
	if (slug === 'spectre') return key !== 'segmentGap' || props.spectreVariant === 'segmented';
	const variants = circleVariantControls[key];
	return !variants || variants.includes(String(props.circleVariant ?? 'radial-bars'));
}
