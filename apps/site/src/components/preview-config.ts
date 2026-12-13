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
};

const circleVariantControls: Record<string, string[]> = {
	count: ['radial-bars', 'dotted-ring'],
	barWidth: ['radial-bars'],
	lineWidth: ['glow-ring'],
	showLines: ['glow-ring'],
	lineThickness: ['waveform-ring'],
	dotSize: ['dotted-ring'],
};

export function isControlVisible(slug: string, props: Record<string, PreviewValue>, key: string) {
	if (slug === 'cathedral' && key === 'mosaicColor') return !props.hideMosaic;
	if (slug === 'waveform' && key === 'color') return props.colorMode !== 'frequency';
	if (slug === 'oscilloscope' && key === 'timeSpanMs') return props.displayMode !== 'single-cycle';
	if (!['circle', 'spectre'].includes(slug)) return true;
	if (key === 'middleColor') return props.colorMode === 'gradient-3';
	if (['startColor', 'endColor'].includes(key)) return props.colorMode !== 'rainbow';
	if (['rainbowSpeed', 'saturation', 'brightness'].includes(key))
		return props.colorMode === 'rainbow';
	if (slug === 'spectre') return key !== 'segmentGap' || props.spectreVariant === 'segmented';
	const variants = circleVariantControls[key];
	return !variants || variants.includes(String(props.circleVariant ?? 'radial-bars'));
}
