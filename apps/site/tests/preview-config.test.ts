import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ControlField} from '../src/components/preview/control-field';
import {responsePresets} from '../src/components/preview/controls';
import {PreviewControls} from '../src/components/preview/preview-controls';
import {isAdvancedControl, isControlVisible} from '../src/components/preview-config';
import {examples} from '../src/components/preview/examples';
import {galleryLook} from '../src/components/preview/gallery-look';

test('Cathedral: hiding the mosaic hides only its color picker', () => {
	const {props, controls} = examples.cathedral;
	assert.equal(props.hideMosaic, false);
	assert.ok(controls.some(({key, type}) => key === 'hideMosaic' && type === 'boolean'));
	assert.ok(controls.some(({key, type}) => key === 'mosaicColor' && type === 'color'));
	assert.ok(isControlVisible('cathedral', props, 'mosaicColor'));
	const hidden = {...props, hideMosaic: true};
	assert.deepEqual(
		controls.filter(({key}) => !isControlVisible('cathedral', hidden, key)).map(({key}) => key),
		['mosaicColor'],
	);
});

test('every preview control starts from a default value', () => {
	const automatic = new Set(['halo.leadingColor']);
	for (const [slug, {props, controls}] of Object.entries(examples)) {
		for (const {key} of controls) {
			if (automatic.has(`${slug}.${key}`)) continue;
			const value = (props as Record<string, unknown>)[key];
			assert.notEqual(value, undefined, `${slug}: ${key}`);
		}
	}
});

test('Flowers: the flower color shows only while solid colors are selected', () => {
	const {props, controls} = examples.flowers;
	assert.equal(props.colorMode, 'solid');
	assert.ok(controls.some(({key, type}) => key === 'color' && type === 'color'));
	assert.equal(isControlVisible('flowers', props, 'color'), true);
	assert.equal(isControlVisible('flowers', {...props, colorMode: 'rainbow'}, 'color'), false);
});

test('every preview opens with the look its gallery tile was rendered in', () => {
	for (const [slug, look] of Object.entries(galleryLook)) {
		const {props, controls} = examples[slug as keyof typeof examples];
		for (const [key, value] of Object.entries(look)) {
			assert.equal((props as Record<string, unknown>)[key], value, `${slug}: ${key}`);
			assert.ok(
				controls.some((control) => control.key === key),
				`${slug}: ${key} has a control`,
			);
		}
	}
});

test('Trip: preview controls preserve the original shader controls', () => {
	const {props, controls} = examples.trip;
	assert.equal(props.baseColor, galleryLook.trip.baseColor);
	assert.equal(props.intensifyColor, galleryLook.trip.intensifyColor);
	assert.equal(props.intensity, 10);
	assert.equal(props.bpm, 120);
	assert.deepEqual(
		controls.map((control) => control.key),
		[
			'baseColor',
			'intensifyColor',
			'thickness',
			'pattern',
			'intensity',
			'bpm',
			'timeOffsetInSeconds',
			'inputGainDb',
		],
	);
});

test('Trip: native sliders represent defaults exactly and retain fractional display precision', () => {
	for (const key of ['thickness', 'pattern', 'intensity', 'bpm'] as const) {
		const control = examples.trip.controls.find((control) => control.key === key)!;
		const steps = (examples.trip.props[key] - control.min!) / control.step!;
		assert.ok(
			Math.abs(steps - Math.round(steps)) < 1e-8,
			`${key}: default is off the native range step grid`,
		);
	}
	const html = renderToStaticMarkup(
		createElement(ControlField, {
			control: {key: 'pattern', label: 'Pattern', type: 'range', min: 0.7, max: 9, step: 0.25},
			value: 0.95,
			update: () => {},
		}),
	);
	assert.ok(html.includes('>0.95</output>'));
});

test('visualizer controls only expose settings used by the selected variant and color mode', () => {
	assert.equal(isControlVisible('circle', {circleVariant: 'radial-bars'}, 'barWidth'), true);
	assert.equal(isControlVisible('circle', {circleVariant: 'glow-ring'}, 'barWidth'), false);
	assert.equal(isControlVisible('circle', {circleVariant: 'waveform-ring'}, 'count'), false);
	assert.equal(isControlVisible('circle', {circleVariant: 'dotted-ring'}, 'dotSize'), true);
	assert.equal(isControlVisible('spectre', {colorMode: 'rainbow'}, 'startColor'), false);
	assert.equal(isControlVisible('spectre', {colorMode: 'gradient-3'}, 'middleColor'), true);
	assert.equal(isControlVisible('spectre', {spectreVariant: 'bars'}, 'segmentGap'), false);
	assert.equal(isControlVisible('spectre', {spectreVariant: 'segmented'}, 'segmentGap'), true);
	assert.equal(
		isControlVisible('oscilloscope', {displayMode: 'single-cycle'}, 'timeSpanMs'),
		false,
	);
	assert.equal(isControlVisible('waveform', {colorMode: 'frequency'}, 'color'), false);
});

test('new shader preview defaults lie on their native slider grids', () => {
	for (const slug of [
		'pulse',
		'rooftop',
		'cathedral',
		'liquid',
		'chrome',
		'neuron',
		'matrix',
	] as const) {
		const {props, controls} = examples[slug];
		for (const control of controls.filter((c) => c.type === 'range' && c.key !== 'inputGainDb')) {
			const value = Number((props as Record<string, unknown>)[control.key]);
			assert.ok(Number.isFinite(value), `${slug}: ${control.key}`);
			const steps = (value - control.min!) / control.step!;
			assert.ok(Math.abs(steps - Math.round(steps)) < 1e-8, `${slug}: ${control.key}`);
		}
	}
});

test('Synthwave: grid vibration stays opt-in across audio presets', () => {
	const {props, controls} = examples.synthwave;
	assert.equal(props.gridVibration, 0);
	const slider = controls.find(({key}) => key === 'gridVibration');
	assert.equal(slider?.min, 0);
	assert.equal(slider?.max, 1);
	for (const preset of responsePresets(props.responsive)) {
		assert.ok(!('gridVibration' in preset.props));
	}
});

test('musical shaders start reactive and expose envelope tuning under Advanced', () => {
	for (const slug of [
		'basic',
		'cathedral',
		'chrome',
		'city',
		'downfall',
		'eye',
		'flowers',
		'fractals',
		'hyperloop',
		'kaleidoscope',
		'liquid',
		'matrix',
		'moon',
		'mushrooms',
		'neuron',
		'rail',
		'rooftop',
		'space',
		'synthwave',
	] as const) {
		const {props, controls} = examples[slug];
		assert.ok(props.responsive > 0, slug);
		for (const preset of responsePresets(props.responsive)) {
			for (const [key, value] of Object.entries(preset.props)) {
				const field = controls.find((c) => c.key === key)!;
				assert.ok(value >= field.min! && value <= field.max!, `${slug} ${preset.label}: ${key}`);
				const steps = (value - field.min!) / field.step!;
				assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `${slug} ${preset.label}: ${key}`);
			}
		}
		assert.equal(controls.find((c) => c.key === 'responsive')?.min, 0, slug);
		for (const key of ['impact', 'responseSmoothness', 'detail', 'dynamics'] as const) {
			assert.ok(isAdvancedControl(key));
			assert.equal(controls.filter((c) => c.key === key).length, 1, `${slug}: ${key}`);
			assert.ok(Number.isFinite(props[key]));
		}
	}
});

test('VHS preview exposes no date option', () => {
	assert.ok(!('dateText' in examples.vhs.props));
	assert.ok(!examples.vhs.controls.some(({key}) => String(key) === 'dateText'));
});

test('appearance controls stay upfront while rendering and lighting sit behind Advanced', () => {
	for (const key of ['quality', 'shineX', 'mappingMode', 'roughness', 'rotationSpeed']) {
		assert.equal(isAdvancedControl(key), true);
	}
	for (const key of ['color', 'intensity', 'fluidity', 'pattern', 'inputGainDb']) {
		assert.equal(isAdvancedControl(key), false);
	}
});

function renderLookControls(
	slug: 'chrome' | 'halo' | 'downfall' | 'rain',
	localImage: {name: string; url: string} | null,
) {
	return renderToStaticMarkup(
		createElement(PreviewControls, {
			slug,
			customProps: {...examples[slug].props, width: 1280, height: 720},
			setCustomProps: () => {},
			reset: () => {},
			audio: {
				audioUrl: '',
				localAudio: null,
				chooseAudio: () => {},
				clearAudio: () => {},
				resetAudio: () => {},
			},
			image: {
				imageFile: localImage ? new File([], localImage.name) : null,
				setImageFile: () => {},
				localImage,
				imageError: '',
			},
		}),
	);
}

test('response presets apply only to musical shaders', () => {
	const html = renderLookControls('chrome', null);
	assert.ok(html.includes('Audio response preset'));
	assert.match(html, /<option[^>]*selected[^>]*>Balanced<\/option>/);
	assert.ok(!renderLookControls('halo', null).includes('Audio response preset'));
});

test('Chrome preview has a texture input and shows scale and blend only once an image loads', () => {
	const empty = renderLookControls('chrome', null);
	assert.ok(empty.includes('>Texture</span>'));
	assert.ok(!empty.includes('Texture Scale'));
	assert.ok(!empty.includes('Texture Blend'));

	const textured = renderLookControls('chrome', {name: 'metal.png', url: 'blob:metal'});
	assert.ok(textured.includes('metal.png'));
	assert.ok(textured.includes('Remove texture'));
	assert.ok(textured.includes('Texture Scale'));
	assert.ok(textured.includes('Texture Blend'));
});

test('Downfall and Rain previews have a texture input and keep their texture sliders upfront', () => {
	const downfall = renderLookControls('downfall', null);
	assert.ok(downfall.includes('>Texture</span>'));
	assert.ok(downfall.includes('Texture scale'));
	assert.ok(downfall.includes('Texture rotation'));

	const rain = renderLookControls('rain', {name: 'street.jpg', url: 'blob:street'});
	assert.ok(rain.includes('>Background texture</span>'));
	assert.ok(rain.includes('Remove background texture'));
	assert.ok(rain.includes('Background scale'));
});

test('Halo preview keeps its artwork input', () => {
	const html = renderLookControls('halo', null);
	assert.ok(html.includes('>Artwork</span>'));
});
