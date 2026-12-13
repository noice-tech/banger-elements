export const shaderDetails = {
	pulse: {
		title: 'Pulse',
		renderer: 'WebGL2',
		tagline: 'A twisting tunnel of neon rings and spiraling particles.',
		description:
			'Layered hexagonal rings, an energy core and orbiting particles respond to bass, mids and treble.',
		controls: [
			'tunnelDepth / twist / layers / warp — tunnel structure',
			'particles / glow / speed / bpm — energy and motion',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
	rooftop: {
		title: 'Rooftop',
		renderer: 'WebGL2',
		tagline: 'Float above a city of audio-reactive rooftops.',
		description:
			'Watch pulses spread through the street grid while different districts light up with bass, melody and percussion.',
		controls: [
			'skyColor / buildingColor / streetColor / lightColor — city palette',
			'cameraHeight / gridDensity / carDensity / fog — skyline and lights',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'impact / responseSmoothness / detail / dynamics — hit strength, smoothing, treble detail and section contrast; Studio hides these, so set them in code',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
	cathedral: {
		title: 'Cathedral',
		renderer: 'WebGL2',
		tagline: 'Travel through illuminated arches and stained glass.',
		description:
			'Light travels between the side lamps and up the stained-glass panels. The floor reflects each pulse a moment later.',
		controls: [
			'stoneColor / glassColor1 / glassColor2 — stone and lamp palette',
			'lightColor — ambient light inside the cathedral',
			'mosaicColor / hideMosaic — tint or hide the mosaic windows without changing the lamps',
			'columnScale / glassGlow / fog / speed — architecture and movement',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'impact / responseSmoothness / detail / dynamics — hit strength, smoothing, treble detail and section contrast; Studio hides these, so set them in code',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
	liquid: {
		title: 'Liquid',
		renderer: 'WebGL2',
		tagline: 'Flow through a swirling, luminous liquid tunnel.',
		description:
			'Bass bends the currents along the tunnel walls. Highlights ripple through the liquid and settle after each hit.',
		controls: [
			'color1 / color2 / glowColor — liquid palette',
			'swirl / distortion / tunnelRadius / fog — tunnel shape',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'impact / responseSmoothness / detail / dynamics — hit strength, smoothing, treble detail and section contrast; Studio hides these, so set them in code',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
	chrome: {
		title: 'Chrome',
		renderer: 'WebGL2',
		tagline: 'Liquid metal reflecting the shape of your sound.',
		description:
			'Impacts dent the metal and bend the reflections as the surface rebounds. Add an optional image texture.',
		controls: [
			'color1 / color2 / color3 — metal palette',
			'warpIntensity / warpSpeed / bumpStrength / specularPower — metal surface',
			'textureSrc / textureScale / textureBlend — optional CORS-accessible image tiled over the metal; scale and blend need an image',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'impact / responseSmoothness / detail / dynamics — hit strength, smoothing, treble detail and section contrast; Studio hides these, so set them in code',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
	neuron: {
		title: 'Neuron',
		renderer: 'WebGL2',
		tagline: 'Explore an illuminated network of neural structures.',
		description:
			'The two sides of the neural tissue flex and light up in succession. High notes catch the reflective folds.',
		controls: [
			'color1 / color2 / glowColor — neural palette',
			'scale / thickness / reflection / fog / cameraMovement — structure and camera',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'impact / responseSmoothness / detail / dynamics — hit strength, smoothing, treble detail and section contrast; Studio hides these, so set them in code',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
	matrix: {
		title: 'Matrix',
		renderer: 'WebGL2',
		tagline: 'An evolving field of colorful fractal interference.',
		description:
			'Impacts bend a flowing interference pattern while percussion shifts its colors and treble catches the folds.',
		controls: [
			'color1 / color2 / glowColor — pattern palette',
			'scale / iterations / spread / colorCycle / glow — structure and treatment',
			'textureSrc — optional CORS-accessible noise image; empty uses procedural noise',
			'responsive / inputGainDb — visual audio response, without changing playback loudness',
			'impact / responseSmoothness / detail / dynamics — hit strength, smoothing, treble detail and section contrast; Studio hides these, so set them in code',
			'timeOffsetInSeconds — animation phase, independent of audio trim',
		],
		limitation:
			'Requires WebGL2. Opaque within its bounds, with the original fixed camera and spherical projection. Motion continues in silence. Raymarching and dense patterns can be GPU-intensive; optional image URLs require CORS access.',
	},
} as const;
