import assert from 'node:assert/strict';
import test from 'node:test';
import {loadHelpers} from './helpers';

const sizedElements = [
	'audio-particles',
	'circle',
	'ferrofluid',
	'halo',
	'oscilloscope',
	'pulsar',
	'spectre',
	'waveform',
];

for (const element of sizedElements) {
	const helpers = loadHelpers(element, ['resizeFromScale']) as {
		resizeFromScale: (
			width: number,
			height: number,
			style?: Record<string, unknown>,
		) => {width: number; height: number; style: Record<string, unknown>};
	};
	test(`${element}: Studio scale handles resize the box where a CSS scale would put it`, () => {
		const resizeFromScale = (...args: Parameters<typeof helpers.resizeFromScale>) =>
			structuredClone(helpers.resizeFromScale(...args));
		const margins = (left: number, right: number, top: number, bottom: number) => ({
			marginLeft: left,
			marginRight: right,
			marginTop: top,
			marginBottom: bottom,
		});
		assert.deepEqual(resizeFromScale(1280, 720), {
			width: 1280,
			height: 720,
			style: margins(0, 0, 0, 0),
		});
		assert.deepEqual(resizeFromScale(1280, 720, {scale: '1.5 0.5', translate: '10px 20px'}), {
			width: 1920,
			height: 360,
			style: {translate: '10px 20px', ...margins(-320, -320, 180, 180)},
		});
		assert.deepEqual(resizeFromScale(100, 100, {scale: 2, transformOrigin: '0% 100%'}), {
			width: 200,
			height: 200,
			style: {transformOrigin: '0% 100%', ...margins(0, -100, -100, 0)},
		});
		assert.deepEqual(resizeFromScale(100, 100, {scale: 2, transformOrigin: '10px 30px'}), {
			width: 200,
			height: 200,
			style: {transformOrigin: '20px 60px', ...margins(-10, -90, -30, -70)},
		});
		assert.equal(
			resizeFromScale(100, 100, {scale: 2, marginLeft: '5%'}).style.marginLeft,
			'calc(5% + -50px)',
		);
		assert.deepEqual(resizeFromScale(100, 100, {scale: 'none'}).style, {scale: 'none'});
	});
}
