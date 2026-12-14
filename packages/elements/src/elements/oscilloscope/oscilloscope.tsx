import {Audio} from '@remotion/media';
import {useWindowedAudioData, type MediaUtilsAudioData} from '@remotion/media-utils';
import React, {useLayoutEffect, useContext, useState} from 'react';
import {
	Interactive,
	Sequence,
	useCurrentFrame,
	useVideoConfig,
	useDelayRender,
	Internals,
	useBufferState,
	useRemotionEnvironment,
	type InteractiveTransformProps,
	type InteractivitySchema,
} from 'remotion';

type OscilloscopeOptions = {
	readonly width?: number;
	readonly height?: number;
	readonly audioSrc?: string;
	readonly audioOffsetInSeconds?: number;
	readonly playAudio?: boolean;
	readonly inputGainDb?: number;
	readonly amplitude?: number;
	readonly lineColor?: string;
	readonly lineWidth?: number;
	readonly sampleCount?: number;
	readonly timeSpanMs?: number;
	readonly displayMode?: 'pitch' | 'single-cycle' | 'free';
};

type OscilloscopeProps = InteractiveTransformProps & OscilloscopeOptions;

const timeSpanMsField = {
	type: 'number',
	default: 46.4,
	min: 5,
	max: 200,
	step: 0.1,
	description: 'Visible time span in milliseconds (pitch and free modes)',
	hiddenFromList: false,
} as const;

const oscilloscopeSchema = {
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
	width: {
		type: 'number',
		default: 1280,
		min: 16,
		max: 3840,
		step: 1,
		description: 'Base width',
		hiddenFromList: false,
		keyframable: false,
	},
	height: {
		type: 'number',
		default: 720,
		min: 16,
		max: 3840,
		step: 1,
		description: 'Base height',
		hiddenFromList: false,
		keyframable: false,
	},
	lineColor: {type: 'color', default: '#51e8cc', description: 'Line color'},
	lineWidth: {
		type: 'number',
		default: 3,
		min: 0.5,
		max: 10,
		step: 0.5,
		description: 'Line width',
		hiddenFromList: false,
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
	amplitude: {
		type: 'number',
		default: 1,
		min: 0.1,
		max: 10,
		step: 0.1,
		description: 'Amplitude',
		hiddenFromList: false,
	},
	sampleCount: {
		type: 'number',
		default: 1024,
		min: 256,
		max: 4096,
		step: 256,
		description: 'Trace resolution (independent of time span)',
		hiddenFromList: false,
		keyframable: false,
	},
	displayMode: {
		type: 'enum',
		default: 'pitch',
		description: 'Trigger mode',
		variants: {
			pitch: {
				timeSpanMs: timeSpanMsField,
			},
			'single-cycle': {},
			free: {
				timeSpanMs: timeSpanMsField,
			},
		},
	},
} as const satisfies InteractivitySchema;

const decodeWindowSeconds = 20;

function hasCompleteAudioWindow(audioData: MediaUtilsAudioData, offset: number, time: number) {
	const chunk = Math.floor(time / decodeWindowSeconds);
	const expectedStart = Math.max(0, (chunk - 1) * decodeWindowSeconds);
	const expectedEnd = Math.min(audioData.durationInSeconds, (chunk + 2) * decodeWindowSeconds);
	return (
		Math.abs(offset - expectedStart) < 1 / audioData.sampleRate &&
		audioData.channelWaveforms[0].length >=
			Math.round((expectedEnd - expectedStart) * audioData.sampleRate) - 2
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
	const {audioData} = result;
	const complete =
		audioData === null || hasCompleteAudioWindow(audioData, result.dataOffsetInSeconds, time);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		if (complete) return;
		const handle = delayRender('Waiting for complete visualizer audio history');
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

const DETECTOR_RATE = 4000;
const FILTER_RADIUS = 32;
const CUTOFF = 300 / DETECTOR_RATE;
const detectorFilter = Float64Array.from({length: FILTER_RADIUS * 2 + 1}, (_, i) => {
	const x = i - FILTER_RADIUS;
	const sinc = x === 0 ? 2 * CUTOFF : Math.sin(2 * Math.PI * CUTOFF * x) / (Math.PI * x);
	return sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / FILTER_RADIUS));
});
const filterSum = detectorFilter.reduce((sum, value) => sum + value, 0);
for (let i = 0; i < detectorFilter.length; i++) detectorFilter[i] /= filterSum;

function findPitchWindow(
	waveform: Float32Array,
	sampleRate: number,
	dataOffsetInSeconds: number,
	anchor: number,
	singleCycle: boolean,
) {
	const detectorEnd = Math.floor(anchor * DETECTOR_RATE);
	const detectorStart = detectorEnd - Math.ceil(0.093 * DETECTOR_RATE);
	const length = detectorEnd - detectorStart + 1;
	const raw = new Float64Array(length + FILTER_RADIUS * 2);
	for (let i = 0; i < raw.length; i++) {
		const tick = detectorStart - FILTER_RADIUS + i;
		const start = Math.round((tick / DETECTOR_RATE - dataOffsetInSeconds) * sampleRate);
		const end = Math.max(
			start + 1,
			Math.round(((tick + 1) / DETECTOR_RATE - dataOffsetInSeconds) * sampleRate),
		);
		let sum = 0;
		for (let j = start; j < end; j++) sum += waveform[j] ?? 0;
		raw[i] = sum / (end - start);
	}
	const detector = new Float64Array(length);
	let rawMin = Infinity,
		rawMax = -Infinity,
		filteredMin = Infinity,
		filteredMax = -Infinity;
	for (let i = 0; i < length; i++) {
		for (let tap = 0; tap < detectorFilter.length; tap++)
			detector[i] += raw[i + tap] * detectorFilter[tap];
		filteredMin = Math.min(filteredMin, detector[i]);
		filteredMax = Math.max(filteredMax, detector[i]);
		rawMin = Math.min(rawMin, raw[i + FILTER_RADIUS]);
		rawMax = Math.max(rawMax, raw[i + FILTER_RADIUS]);
	}
	if (filteredMax - filteredMin < (rawMax - rawMin) * 0.02) {
		detector.set(raw.subarray(FILTER_RADIUS, FILTER_RADIUS + length));
		filteredMin = rawMin;
		filteredMax = rawMax;
	}
	const center = (filteredMin + filteredMax) / 2;
	const hysteresis = (filteredMax - filteredMin) * 0.05;
	let armed = false,
		startTime = anchor;
	if (filteredMax - filteredMin > 0.00001) {
		for (let i = 1; i < length; i++) {
			const previous = detector[i - 1] - center,
				current = detector[i] - center;
			if (previous < -hysteresis) armed = true;
			if (armed && previous <= 0 && current > 0) {
				startTime = (detectorStart + i - 1 - previous / (current - previous) + 0.5) / DETECTOR_RATE;
				armed = false;
			}
		}
	}
	let period: number | undefined;
	if (singleCycle && rawMax - rawMin > 0.00001) {
		const maxLag = Math.ceil(DETECTOR_RATE / 40),
			minLag = Math.floor(DETECTOR_RATE / 1000);
		const scores = new Float64Array(maxLag + 2);
		let cumulativeDifference = 0;
		for (let lag = 1; lag <= maxLag + 1; lag++) {
			let difference = 0;
			for (let i = maxLag + 1; i < length; i++) {
				const delta = raw[i + FILTER_RADIUS] - raw[i + FILTER_RADIUS - lag];
				difference += delta * delta;
			}
			cumulativeDifference += difference;
			scores[lag] = cumulativeDifference > 1e-12 ? (difference * lag) / cumulativeDifference : 1;
		}
		for (let lag = minLag; lag <= maxLag; lag++) {
			const left = scores[lag - 1],
				middle = scores[lag],
				right = scores[lag + 1];
			if (middle >= left || middle > right) continue;
			const curvature = left - 2 * middle + right;
			const offset =
				curvature > 1e-12 ? Math.max(-0.5, Math.min(0.5, (left - right) / (2 * curvature))) : 0;
			if (middle - ((left - right) * offset) / 4 < 0.12) {
				const candidatePeriod = (lag + offset) / DETECTOR_RATE;
				let difference = 0,
					sumA = 0,
					sumB = 0,
					energy = 0,
					count = 0;
				for (let i = maxLag + 1; i < length; i++) {
					const position =
						((detectorStart + i + 0.5) / DETECTOR_RATE - dataOffsetInSeconds) * sampleRate;
					const delayed = position - candidatePeriod * sampleRate;
					const indexA = Math.floor(position),
						indexB = Math.floor(delayed);
					const a0 = waveform[indexA] ?? 0,
						b0 = waveform[indexB] ?? 0;
					const a = a0 + ((waveform[indexA + 1] ?? 0) - a0) * (position - indexA);
					const b = b0 + ((waveform[indexB + 1] ?? 0) - b0) * (delayed - indexB);
					difference += (a - b) ** 2;
					sumA += a;
					sumB += b;
					energy += a * a + b * b;
					count++;
				}
				const centeredEnergy = energy - (sumA * sumA + sumB * sumB) / count;
				if (centeredEnergy > 1e-8 && difference / centeredEnergy < 0.03) {
					period = candidatePeriod;
					break;
				}
			}
		}
	}
	return {startTime, period};
}

function getOscilloscopeSamples({
	waveform,
	sampleRate,
	timeInSeconds,
	dataOffsetInSeconds = 0,
	timeSpanMs = 46.4,
	displayMode = 'pitch',
	sampleCount,
}: {
	waveform: Float32Array;
	sampleRate: number;
	timeInSeconds: number;
	dataOffsetInSeconds?: number;
	timeSpanMs?: number;
	displayMode?: 'pitch' | 'single-cycle' | 'free';
	sampleCount: number;
}) {
	const samples = new Float32Array(sampleCount);
	const localTime = timeInSeconds - dataOffsetInSeconds;
	if (sampleRate <= 0 || localTime < 0 || localTime * sampleRate >= waveform.length) return samples;
	let duration =
		displayMode === 'single-cycle' ? 0.0464 : Math.min(200, Math.max(5, timeSpanMs)) / 1000;
	let startTime = timeInSeconds - duration / 2;
	if (displayMode !== 'free') {
		const window = findPitchWindow(
			waveform,
			sampleRate,
			dataOffsetInSeconds,
			startTime,
			displayMode === 'single-cycle',
		);
		startTime = window.startTime;
		duration = window.period ?? duration;
	}
	for (let i = 0; i < sampleCount; i++) {
		const position =
			(startTime + (duration * i) / Math.max(1, sampleCount - 1) - dataOffsetInSeconds) *
			sampleRate;
		const index = Math.floor(position),
			fraction = position - index;
		const a = waveform[index] ?? 0,
			b = waveform[index + 1] ?? 0;
		samples[i] = a + (b - a) * fraction;
	}
	return samples;
}

const silentAudio: MediaUtilsAudioData = {
	channelWaveforms: [new Float32Array(1)],
	sampleRate: 44100,
	durationInSeconds: 0,
	numberOfChannels: 1,
	resultId: 'banger-elements-silence',
	isRemote: false,
};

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
		name,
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
				name={name}
				layout="none"
				showInTimeline={false}
				from={-offsetFrames}
				durationInFrames={Number.MAX_SAFE_INTEGER}
			>
				<Audio {...layer} name={name} src={src} from={from} trimBefore={trimBefore} />
			</Sequence>
		) : null;
	},
});

const OscilloscopeContent: React.FC<Required<OscilloscopeOptions>> = (props) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const offsetFrames = Math.round(props.audioOffsetInSeconds * fps);
	const [audioShift, setAudioShift] = useState(0);
	const sourceTime = (frame + offsetFrames + audioShift) / fps;
	const {audioData, dataOffsetInSeconds} = useVisualizerAudio(props.audioSrc, sourceTime, fps);
	const data = audioData ?? silentAudio;
	const samples = getOscilloscopeSamples({
		waveform: data.channelWaveforms[0],
		sampleRate: data.sampleRate,
		timeInSeconds: sourceTime,
		dataOffsetInSeconds,
		sampleCount: Math.round(Math.max(256, Math.min(4096, props.sampleCount))),
		timeSpanMs: props.timeSpanMs,
		displayMode: props.displayMode,
	});
	const gain = 10 ** (props.inputGainDb / 20);
	const path = Array.from(
		samples,
		(sample, index) =>
			`${index === 0 ? 'M' : 'L'}${(index / (samples.length - 1)) * props.width},${props.height / 2 - sample * gain * props.amplitude * props.height * 0.4}`,
	).join(' ');
	return (
		<>
			<AudioLayer
				name="Audio"
				src={props.audioSrc}
				enabled={props.playAudio}
				offsetFrames={offsetFrames}
				onShift={setAudioShift}
			/>
			<svg
				width={props.width}
				height={props.height}
				viewBox={`0 0 ${props.width} ${props.height}`}
				style={{width: '100%', height: '100%', overflow: 'hidden'}}
			>
				<path
					d={path}
					stroke="#050609"
					strokeOpacity={0.6}
					strokeWidth={props.lineWidth + 2}
					fill="none"
				/>
				<path
					d={path}
					stroke={props.lineColor}
					strokeWidth={props.lineWidth}
					strokeLinejoin="round"
					fill="none"
				/>
			</svg>
		</>
	);
};

const MAX_CANVAS_SIZE = 8192;
function parseOrigin(value: string, size: number) {
	const keyword: Record<string, number> = {left: 0, top: 0, center: 0.5, right: 1, bottom: 1};
	if (value in keyword) return {px: keyword[value] * size, percent: true};
	if (value.endsWith('%')) return {px: (parseFloat(value) / 100) * size, percent: true};
	return {px: parseFloat(value) || 0, percent: false};
}
// EXTERNAL: Studio resize handles write style.scale, which would stretch the drawing.
function resizeFromScale(width: number, height: number, style: React.CSSProperties = {}) {
	const {scale, ...rest} = style;
	const parts = String(scale ?? 1)
		.trim()
		.split(/\s+/);
	const factor = (part: string | undefined) =>
		part?.endsWith('%') ? parseFloat(part) / 100 : Number(part);
	const scaleX = factor(parts[0]);
	const scaleY = parts[1] === undefined ? scaleX : factor(parts[1]);
	if (
		parts.length > 2 ||
		!Number.isFinite(scaleX) ||
		!Number.isFinite(scaleY) ||
		scaleX <= 0 ||
		scaleY <= 0
	)
		return {width, height, style};
	const [originX = '50%', originY = '50%'] = String(rest.transformOrigin ?? '50% 50%')
		.trim()
		.split(/\s+/);
	const ox = parseOrigin(originX, width);
	const oy = parseOrigin(originY, height);
	const margin = (base: React.CSSProperties['marginLeft'], shift: number) =>
		base === undefined || typeof base === 'number'
			? (base ?? 0) + shift
			: `calc(${base} + ${shift}px)`;
	const grownX = width * (scaleX - 1);
	const grownY = height * (scaleY - 1);
	const originShareX = width ? ox.px / width : 0.5;
	const originShareY = height ? oy.px / height : 0.5;
	return {
		width: width * scaleX,
		height: height * scaleY,
		style: {
			...rest,
			marginLeft: margin(rest.marginLeft, -grownX * originShareX),
			marginRight: margin(rest.marginRight, -grownX * (1 - originShareX)),
			marginTop: margin(rest.marginTop, -grownY * originShareY),
			marginBottom: margin(rest.marginBottom, -grownY * (1 - originShareY)),
			...(ox.percent && oy.percent
				? {}
				: {
						transformOrigin: `${ox.percent ? originX : `${ox.px * scaleX}px`} ${
							oy.percent ? originY : `${oy.px * scaleY}px`
						}`,
					}),
		},
	};
}
const canvasSize = (size: number) => Math.min(MAX_CANVAS_SIZE, Math.max(1, Math.round(size)));
const OscilloscopeInner: React.FC<OscilloscopeProps> = ({
	width = oscilloscopeSchema.width.default,
	height = oscilloscopeSchema.height.default,
	audioSrc = oscilloscopeSchema.audioSrc.default,
	audioOffsetInSeconds = oscilloscopeSchema.audioOffsetInSeconds.default,
	playAudio = oscilloscopeSchema.playAudio.default,
	inputGainDb = oscilloscopeSchema.inputGainDb.default,
	amplitude = oscilloscopeSchema.amplitude.default,
	lineColor = oscilloscopeSchema.lineColor.default,
	lineWidth = oscilloscopeSchema.lineWidth.default,
	sampleCount = oscilloscopeSchema.sampleCount.default,
	timeSpanMs = timeSpanMsField.default,
	displayMode = oscilloscopeSchema.displayMode.default,
	style,
}) => {
	const box = resizeFromScale(width, height, style);
	return (
		<div
			style={{
				boxSizing: 'border-box',
				overflow: 'hidden',
				flexShrink: 0,
				...box.style,
				width: box.width,
				height: box.height,
			}}
		>
			<OscilloscopeContent
				key={audioSrc}
				width={canvasSize(box.width)}
				height={canvasSize(box.height)}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				inputGainDb={inputGainDb}
				amplitude={amplitude}
				lineColor={lineColor}
				lineWidth={lineWidth}
				sampleCount={sampleCount}
				timeSpanMs={timeSpanMs}
				displayMode={displayMode}
			/>
		</div>
	);
};

export const Oscilloscope = Interactive.create({
	Component: OscilloscopeInner,
	componentName: '<Oscilloscope>',
	schema: oscilloscopeSchema,
});
