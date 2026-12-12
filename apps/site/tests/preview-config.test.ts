import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ControlField} from '../src/components/preview/ControlField';
import {PreviewControls} from '../src/components/preview/PreviewControls';
import {isAdvancedControl, isControlVisible} from '../src/components/preview-config';
import {examples} from '../src/components/preview/examples';

test('Trip: preview controls preserve the original shader controls', () => {
	const {props, controls} = examples.trip;
	assert.equal(props.baseColor, '#ff00ff');
	assert.equal(props.intensifyColor, '#9333ea');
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
	assert.ok(html.includes('<output>0.95</output>'));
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
	slug: 'chrome' | 'halo',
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

test('Chrome preview has a texture input and shows scale and blend only once an image loads', () => {
	const empty = renderLookControls('chrome', null);
	assert.ok(empty.includes('<span>Texture</span>'));
	assert.ok(!empty.includes('Texture Scale'));
	assert.ok(!empty.includes('Texture Blend'));

	const textured = renderLookControls('chrome', {name: 'metal.png', url: 'blob:metal'});
	assert.ok(textured.includes('metal.png'));
	assert.ok(textured.includes('Remove texture'));
	assert.ok(textured.includes('Texture Scale'));
	assert.ok(textured.includes('Texture Blend'));
});

test('Halo preview keeps its artwork input', () => {
	const html = renderLookControls('halo', null);
	assert.ok(html.includes('<span>Artwork</span>'));
});
