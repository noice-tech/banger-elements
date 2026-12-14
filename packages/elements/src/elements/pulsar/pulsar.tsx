import {Audio} from '@remotion/media';
import {
	useWindowedAudioData,
	visualizeAudio,
	type MediaUtilsAudioData,
} from '@remotion/media-utils';
import React, {useRef, useId, useMemo, useLayoutEffect, useContext, useState} from 'react';
import {
	Interactive,
	Sequence,
	useCurrentFrame,
	useVideoConfig,
	useDelayRender,
	cancelRender,
	Internals,
	useBufferState,
	useRemotionEnvironment,
	type InteractiveTransformProps,
	type InteractivitySchema,
} from 'remotion';

type PulsarOptions = {
	readonly width?: number;
	readonly height?: number;
	readonly audioSrc?: string;
	readonly audioOffsetInSeconds?: number;
	readonly playAudio?: boolean;
	readonly inputGainDb?: number;
	readonly intensity?: number;
	readonly startColor?: string;
	readonly endColor?: string;
	readonly colorMode?: 'gradient' | 'rainbow';
	readonly density?: number;
	readonly pattern?: number;
	readonly volume?: number;
};

type PulsarProps = InteractiveTransformProps & PulsarOptions;

const startColorField = {type: 'color', default: '#592bb3', description: 'Start color'} as const;
const endColorField = {type: 'color', default: '#195753', description: 'End color'} as const;

const pulsarSchema = {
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
	colorMode: {
		type: 'enum',
		default: 'gradient',
		description: 'Color mode (rainbow ignores start/end colors)',
		variants: {
			gradient: {
				startColor: startColorField,
				endColor: endColorField,
			},
			rainbow: {},
		},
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
	intensity: {
		type: 'number',
		default: 1,
		min: 0.1,
		max: 10,
		step: 0.1,
		description: 'Intensity',
		hiddenFromList: false,
	},
	density: {
		type: 'number',
		default: 1.5,
		min: 0.1,
		max: 5,
		step: 0.1,
		description: 'Volume density',
		hiddenFromList: false,
	},
	pattern: {
		type: 'number',
		default: 4,
		min: 0.5,
		max: 16,
		step: 0.5,
		description: 'Pattern',
		hiddenFromList: false,
	},
	volume: {
		type: 'number',
		default: 3,
		min: 0.5,
		max: 10,
		step: 0.5,
		description: 'Volume size',
		hiddenFromList: false,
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
	const instanceId = useId();
	const revision = useRef(0);
	const audioData = useMemo(
		() =>
			result.audioData
				? {...result.audioData, resultId: `${instanceId}:${revision.current++}`}
				: null,
		[result.audioData, instanceId],
	);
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

type AudioInput = {
	readonly audioData: MediaUtilsAudioData;
	readonly dataOffsetInSeconds: number;
	readonly sourceTime: number;
	readonly fps: number;
};

function computeBars({
	allVisualizationValues,
	outputBarsCount = 308,
}: {
	allVisualizationValues: number[];
	outputBarsCount?: number;
}) {
	const minFreq = 20;
	const maxFreq = 22000;
	const defaultFill = 0.0025;
	const freqStep = (maxFreq - minFreq) / allVisualizationValues.length;
	const bars = Array.from({length: outputBarsCount}, () => defaultFill);
	const binSize = 1 / outputBarsCount;
	for (let index = 0; index < allVisualizationValues.length; index++) {
		const frequency = minFreq + index * freqStep;
		const logFrequency = Math.log10(frequency / minFreq) / Math.log10(maxFreq / minFreq);
		const binIndex = Math.floor(logFrequency / binSize);
		if (binIndex < outputBarsCount) {
			bars[binIndex] +=
				binIndex < Math.floor(outputBarsCount * 0.334415584415584)
					? allVisualizationValues[index] * 1.3
					: allVisualizationValues[index];
			if (outputBarsCount !== 308 && binIndex >= Math.floor(outputBarsCount * 0.9845)) {
				bars[binIndex] = defaultFill;
			}
		}
	}
	return bars.filter((b) => b !== defaultFill && !Number.isNaN(b));
}

function spectrumBars(input: AudioInput, count = 308) {
	if (input.sourceTime < 0 || input.sourceTime >= input.audioData.durationInSeconds)
		return Array(count).fill(0) as number[];
	const frequencies = visualizeAudio({
		audioData: input.audioData,
		dataOffsetInSeconds: input.dataOffsetInSeconds,
		frame: input.sourceTime * input.fps,
		fps: input.fps,
		numberOfSamples: 4096,
		optimizeFor: 'speed',
		smoothing: true,
	});
	return computeBars({
		allVisualizationValues: frequencies,
		outputBarsCount: count,
	});
}

const planeVertex = `
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

type DataTexture = {
	width: number;
	height: number;
	data: Uint8Array;
};

function shaderSource(source: string, fragment: boolean) {
	let code = source
		.replace(/\bvarying\b/g, fragment ? 'in' : 'out')
		.replace(/\bgl_FragColor\b/g, 'outColor');
	if (fragment)
		code =
			code.replace(/void main\(\)/, 'void renderEffect()') +
			`
void main() {
  renderEffect();
  vec3 c = max(outColor.rgb, vec3(0.0));
  outColor.rgb = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055,
    step(vec3(0.0031308), c));
  outColor.a = clamp(outColor.a, 0.0, 1.0);
  outColor.rgb *= outColor.a;
}`;
	return `#version 300 es\nprecision highp float;\nprecision highp int;\n${fragment ? 'out vec4 outColor;\nuniform float iAspect;\n' : ''}${code}`;
}

type PulsarFrame = Pick<
	Required<PulsarOptions>,
	'width' | 'height' | 'startColor' | 'endColor' | 'colorMode' | 'density' | 'pattern' | 'volume'
> & {readonly sourceTime: number; readonly texture: DataTexture};

type PulsarState = {
	readonly gl: WebGL2RenderingContext;
	readonly program: WebGLProgram;
	readonly buffer: WebGLBuffer;
	readonly texture: WebGLTexture;
	readonly uniforms: {
		readonly time: WebGLUniformLocation | null;
		readonly aspect: WebGLUniformLocation | null;
		readonly texture: WebGLUniformLocation | null;
		readonly startColor: WebGLUniformLocation | null;
		readonly endColor: WebGLUniformLocation | null;
		readonly colorMode: WebGLUniformLocation | null;
		readonly density: WebGLUniformLocation | null;
		readonly pattern: WebGLUniformLocation | null;
		readonly volume: WebGLUniformLocation | null;
	};
};

function setupPulsar(canvas: HTMLCanvasElement): PulsarState {
	const gl = canvas.getContext('webgl2', {
		alpha: true,
		premultipliedAlpha: true,
		preserveDrawingBuffer: true,
		antialias: false,
	});
	if (!gl)
		throw new Error(
			'Pulsar requires WebGL2. Enable browser graphics acceleration and reload Studio.',
		);
	const program = gl.createProgram();
	if (!program) throw new Error('Pulsar could not create a program.');
	const shaders: WebGLShader[] = [];
	let buffer: WebGLBuffer | null = null;
	let texture: WebGLTexture | null = null;
	try {
		for (const [type, source] of [
			[gl.VERTEX_SHADER, shaderSource(planeVertex, false)],
			[gl.FRAGMENT_SHADER, shaderSource(fragmentShader, true)],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error('Pulsar could not create a shader.');
			shaders.push(shader);
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
				const message = gl.getShaderInfoLog(shader);
				throw new Error(`Pulsar shader compilation failed: ${message}`);
			}
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			const message = gl.getProgramInfoLog(program);
			throw new Error(`Pulsar shader linking failed: ${message}`);
		}
		gl.useProgram(program);
		buffer = gl.createBuffer();
		if (!buffer) throw new Error('Pulsar could not create a vertex buffer.');
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
			gl.STATIC_DRAW,
		);
		const attribute = gl.getAttribLocation(program, 'position');
		gl.enableVertexAttribArray(attribute);
		gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
		texture = gl.createTexture();
		if (!texture) throw new Error('Pulsar could not create an audio texture.');
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.uniform1f(gl.getUniformLocation(program, 'iOpacity'), 1);
		return {
			gl,
			program,
			buffer,
			texture,
			uniforms: {
				time: gl.getUniformLocation(program, 'iGlobalTime'),
				aspect: gl.getUniformLocation(program, 'iAspect'),
				texture: gl.getUniformLocation(program, 'iTexture'),
				startColor: gl.getUniformLocation(program, 'iStartColor'),
				endColor: gl.getUniformLocation(program, 'iEndColor'),
				colorMode: gl.getUniformLocation(program, 'iColorMode'),
				density: gl.getUniformLocation(program, 'iDensity'),
				pattern: gl.getUniformLocation(program, 'iPattern'),
				volume: gl.getUniformLocation(program, 'iVolume'),
			},
		};
	} catch (error) {
		gl.deleteTexture(texture);
		gl.deleteBuffer(buffer);
		gl.deleteProgram(program);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}

function drawPulsar({gl, program, texture, uniforms}: PulsarState, frame: PulsarFrame) {
	gl.useProgram(program);
	gl.viewport(0, 0, frame.width, frame.height);
	gl.clearColor(0, 0, 0, 0);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.uniform1f(uniforms.time, frame.sourceTime);
	gl.uniform1f(uniforms.aspect, frame.width / frame.height);
	const rainbow = frame.colorMode === 'rainbow';
	gl.uniform3fv(
		uniforms.startColor,
		linearColor(rainbow ? startColorField.default : frame.startColor),
	);
	gl.uniform3fv(uniforms.endColor, linearColor(rainbow ? endColorField.default : frame.endColor));
	gl.uniform1i(uniforms.colorMode, rainbow ? 1 : 0);
	gl.uniform1f(uniforms.density, frame.density);
	gl.uniform1f(uniforms.pattern, frame.pattern);
	gl.uniform1f(uniforms.volume, frame.volume);
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.RGBA,
		frame.texture.width,
		frame.texture.height,
		0,
		gl.RGBA,
		gl.UNSIGNED_BYTE,
		frame.texture.data,
	);
	gl.uniform1i(uniforms.texture, 0);
	gl.disable(gl.BLEND);
	gl.drawArrays(gl.TRIANGLES, 0, 6);
	// EXTERNAL: Remotion captures the canvas right after this draw, so gl.finish() waits for the GPU.
	gl.finish();
	const error = gl.getError();
	if (error !== gl.NO_ERROR) throw new Error(`Pulsar WebGL draw failed: ${error}`);
}

function cleanupPulsar({gl, program, buffer, texture}: PulsarState) {
	gl.deleteTexture(texture);
	gl.deleteBuffer(buffer);
	gl.deleteProgram(program);
}

function PulsarCanvas(frame: PulsarFrame) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const state = useRef<PulsarState | null>(null);
	const {delayRender, continueRender} = useDelayRender();
	useLayoutEffect(() => {
		const canvas = canvasRef.current!;
		try {
			state.current = setupPulsar(canvas);
		} catch (error) {
			cancelRender(error);
		}
		const current = state.current;
		const lost = (event: Event) => {
			event.preventDefault();
			cancelRender(new Error('Pulsar WebGL context was lost.'));
		};
		canvas.addEventListener('webglcontextlost', lost);
		return () => {
			canvas.removeEventListener('webglcontextlost', lost);
			cleanupPulsar(current);
			state.current = null;
			queueMicrotask(() => {
				if (!canvas.isConnected) current.gl.getExtension('WEBGL_lose_context')?.loseContext();
			});
		};
	}, []);
	useLayoutEffect(() => {
		if (!state.current) return;
		const handle = delayRender('Drawing Pulsar');
		try {
			drawPulsar(state.current, frame);
		} catch (error) {
			cancelRender(error);
		} finally {
			continueRender(handle);
		}
	}, [frame, delayRender, continueRender]);
	return (
		<canvas
			ref={canvasRef}
			width={frame.width}
			height={frame.height}
			style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}
		/>
	);
}

// prettier-ignore
const fragmentShader = `
uniform float iGlobalTime;
uniform sampler2D iTexture;
uniform vec3 iStartColor;
uniform vec3 iEndColor;
uniform int iColorMode;

vec3 rainbowColor(float hue) {
    vec3 rgb = clamp(abs(fract(hue + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
    rgb = rgb * rgb * (3.0 - 2.0 * rgb);
    rgb = mix(vec3(0.35), vec3(1.0), rgb);
    return pow((rgb + 0.055) / 1.055, vec3(2.4));
}

uniform float iDensity;
uniform float iPattern;
uniform float iVolume;
uniform float iOpacity;

varying vec2 vUv;

float sphereSound( in vec3 checkedPoint )
{
    vec2 samplerSmall = vec2( 0.5 + abs(sin( atan( checkedPoint.y / ( checkedPoint.x )))) / iPattern, 0.25 );
    vec2 samplerBig = vec2( cos( atan( checkedPoint.x / ( checkedPoint.z ))) / iPattern, 0.25 );
    
    return ( texture( iTexture, samplerSmall ).r * texture( iTexture, samplerBig ).r ) * iVolume;
}

float sphereDistance( in vec3 checkedPoint )
{
    const float radius = 3.0;
    const float amplification = 5.0;
    
    return distance( checkedPoint, vec3( 0.0, 0.0, 0.0 ) ) - radius - sphereSound( checkedPoint ) * amplification;
}

vec3 sphereNormal( in vec3 checkedPoint )
{
    const float shift = 1.1;
    return normalize(
        vec3
        (
            sphereDistance(checkedPoint + vec3( shift, 0, 0 )) - sphereDistance(checkedPoint - vec3( shift, 0, 0 )),
            sphereDistance(checkedPoint + vec3( 0, shift, 0 )) - sphereDistance(checkedPoint - vec3( 0, shift, 0 )),
            sphereDistance(checkedPoint + vec3( 0, 0, shift )) - sphereDistance(checkedPoint - vec3( 0, 0, shift ))
        )
    );
}

void main()
{
    const float focalLength = 5.0;
    const float camSurfaceRadius = 5.0;
    
    vec2 nuv = (vUv - vec2(0.5)) * vec2(iAspect, 1.0);
    nuv = vec2(nuv.y, -nuv.x);
    nuv.x -= 3.0 / 37.0;

    float camRotation = 0. / 5.0;
    float rotationRadius = 25.0 + 10.0 * cos( camRotation / 1.3 );
    vec3 camPosition = vec3( rotationRadius * sin( camRotation ) + 3.0  * cos( camRotation * 3.0 ), 4.0 * sin( camRotation / 1.3 ), -rotationRadius * cos( camRotation ) + 3.0  * sin( camRotation * 2.3 ) );
    float camYaw = camRotation;

    vec3 camLocalSurfaceCoord = 
        vec3(
            cos( camYaw ) * nuv.x * camSurfaceRadius,
            nuv.y * camSurfaceRadius,
            sin( camYaw ) * nuv.x * camSurfaceRadius
        );
    vec3 rayDirection = normalize( vec3( camLocalSurfaceCoord.x - sin( camYaw ) * focalLength, camLocalSurfaceCoord.y, camLocalSurfaceCoord.z + cos( camYaw ) * focalLength ) );
    vec3 camSurfaceCoord = camPosition + camLocalSurfaceCoord;
    
    vec3 color = vec3(0.);
    vec3 referenceColor = vec3(0.);
    vec3 rainbow = rainbowColor(vUv.x * 2.0 + vUv.y * 0.5 + iGlobalTime * 0.06);
    vec3 checkedSpherePoint = camSurfaceCoord;
    float cumulativeDensity = 1.0;
    
    for (int marchStep = 0; marchStep < 160; marchStep++) {
        if (distance(checkedSpherePoint, camPosition) >= 75.0) break;
        float currentDistance = sphereDistance( checkedSpherePoint );
        checkedSpherePoint += max( 0.5, currentDistance + 0.01 ) * rayDirection;
        
        float density = pow( max( 0.0, 3.5 - currentDistance ), iDensity );
        
        float highlight = max(0.0, dot(sphereNormal(checkedSpherePoint), -rayDirection) - 0.5);
        float blend = smoothstep(0.0, 1.0, highlight * 2.0);
        vec3 palette = iColorMode == 1 ? rainbow : mix(iStartColor, iEndColor, blend);
        float weight = density / cumulativeDensity;
        color += palette * (1.0 + highlight) * weight;
        referenceColor += (iStartColor + iEndColor * highlight) * weight;
        cumulativeDensity += density;
    }

    float alpha = 1.0;
    float threshold = 0.35;
    float softness = 0.1;

    const vec3 luma = vec3(0.299, 0.587, 0.114);
    float luminance = dot(referenceColor, luma);
    float paletteLuminance = dot(color, luma);
    color *= luminance / max(paletteLuminance, 0.000001);
    alpha = smoothstep(threshold - softness, threshold + softness, luminance) * iOpacity;

    gl_FragColor = vec4(color, alpha);
}
`;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function barsTexture(bars: number[], multiplier: number): DataTexture {
	const data = new Uint8Array(Math.max(1, bars.length) * 4);
	for (let i = 0; i < bars.length; i++) {
		data[i * 4] = Math.round(clamp(bars[i] * multiplier, 0, 1) * 255);
		data[i * 4 + 3] = 255;
	}
	return {width: Math.max(1, bars.length), height: 1, data};
}

const colorCache = new Map<string, number[]>();

let colorParser: CanvasRenderingContext2D | null = null;

function linearColor(color: string): number[] {
	const cached = colorCache.get(color);
	if (cached) return cached;
	let bytes: number[];
	const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color)?.[1];
	if (hex) {
		const expanded = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
		bytes = [0, 2, 4].map((index) => parseInt(expanded.slice(index, index + 2), 16));
	} else {
		if (!CSS.supports('color', color)) throw new Error(`Invalid visualizer color: ${color}`);
		if (!colorParser) {
			const canvas = document.createElement('canvas');
			canvas.width = 1;
			canvas.height = 1;
			colorParser = canvas.getContext('2d', {willReadFrequently: true})!;
		}
		colorParser.clearRect(0, 0, 1, 1);
		colorParser.fillStyle = color;
		colorParser.fillRect(0, 0, 1, 1);
		bytes = Array.from(colorParser.getImageData(0, 0, 1, 1).data).slice(0, 3);
	}
	const result = bytes.map((byte) => {
		const value = byte / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	if (colorCache.size >= 64) colorCache.clear();
	colorCache.set(color, result);
	return result;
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

const PulsarContent: React.FC<Required<PulsarOptions>> = (props) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const offsetFrames = Math.round(props.audioOffsetInSeconds * fps);
	const [audioShift, setAudioShift] = useState(0);
	const sourceTime = (frame + offsetFrames + audioShift) / fps;
	const {audioData, dataOffsetInSeconds} = useVisualizerAudio(props.audioSrc, sourceTime, fps);
	const bars = spectrumBars(
		{audioData: audioData ?? silentAudio, dataOffsetInSeconds, sourceTime, fps},
		2048,
	);
	const texture = barsTexture(bars, props.intensity * 10 ** (props.inputGainDb / 20) * 60);
	return (
		<>
			<AudioLayer
				name="Audio"
				src={props.audioSrc}
				enabled={props.playAudio}
				offsetFrames={offsetFrames}
				onShift={setAudioShift}
			/>
			<PulsarCanvas
				width={props.width}
				height={props.height}
				sourceTime={sourceTime}
				texture={texture}
				startColor={props.startColor}
				endColor={props.endColor}
				colorMode={props.colorMode}
				density={props.density}
				pattern={props.pattern}
				volume={props.volume}
			/>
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
const PulsarInner: React.FC<PulsarProps> = ({
	width = pulsarSchema.width.default,
	height = pulsarSchema.height.default,
	audioSrc = pulsarSchema.audioSrc.default,
	audioOffsetInSeconds = pulsarSchema.audioOffsetInSeconds.default,
	playAudio = pulsarSchema.playAudio.default,
	inputGainDb = pulsarSchema.inputGainDb.default,
	intensity = pulsarSchema.intensity.default,
	startColor = startColorField.default,
	endColor = endColorField.default,
	colorMode = pulsarSchema.colorMode.default,
	density = pulsarSchema.density.default,
	pattern = pulsarSchema.pattern.default,
	volume = pulsarSchema.volume.default,
	style,
}) => {
	const box = resizeFromScale(width, height, style);
	return (
		<div
			style={{
				position: 'relative',
				boxSizing: 'border-box',
				overflow: 'hidden',
				flexShrink: 0,
				...box.style,
				width: box.width,
				height: box.height,
			}}
		>
			<PulsarContent
				key={audioSrc}
				width={canvasSize(box.width)}
				height={canvasSize(box.height)}
				audioSrc={audioSrc}
				audioOffsetInSeconds={audioOffsetInSeconds}
				playAudio={playAudio}
				inputGainDb={inputGainDb}
				intensity={intensity}
				startColor={startColor}
				endColor={endColor}
				colorMode={colorMode}
				density={density}
				pattern={pattern}
				volume={volume}
			/>
		</div>
	);
};

export const Pulsar = Interactive.create({
	Component: PulsarInner,
	componentName: '<Pulsar>',
	schema: pulsarSchema,
});
