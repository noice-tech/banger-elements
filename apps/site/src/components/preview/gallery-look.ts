const NEUTRAL = '#ededed';
const NEUTRAL_DIM = '#8a8a8a';
const PURPLE = '#9333ea';
const LILAC = '#c084fc';
const LAVENDER = '#d8b4fe';
const DEEP = '#3b0764';
const NIGHT = '#0b0614';

export const galleryLook = {
	waveform: {color: NEUTRAL},
	spectre: {startColor: NEUTRAL_DIM, endColor: NEUTRAL},
	oscilloscope: {lineColor: NEUTRAL},
	pulsar: {startColor: '#5c5c5c', endColor: '#2a2a2a'},
	circle: {startColor: NEUTRAL_DIM, endColor: NEUTRAL},
	halo: {colorMode: 'gradient', startColor: NEUTRAL, endColor: NEUTRAL_DIM},
	'audio-particles': {color: NEUTRAL},
	pulse: {startColor: PURPLE, endColor: LAVENDER},
	rooftop: {
		skyColor: NIGHT,
		buildingColor: '#1e1030',
		streetColor: '#120a1c',
		lightColor: LILAC,
	},
	cathedral: {
		stoneColor: '#8b5cf6',
		glassColor1: '#4c3a5e',
		glassColor2: PURPLE,
		lightColor: LAVENDER,
	},
	liquid: {color1: PURPLE, color2: LILAC, glowColor: LAVENDER},
	chrome: {color1: LAVENDER, color2: PURPLE, color3: DEEP},
	neuron: {color1: PURPLE, color2: LILAC, glowColor: LAVENDER},
	matrix: {color1: PURPLE, color2: LILAC, glowColor: '#ffffff'},
	fractals: {baseColor: PURPLE, mixColor: DEEP},
	hyperloop: {baseColor: PURPLE},
	downfall: {startColor: PURPLE, endColor: LILAC},
	rail: {startColor: PURPLE, endColor: LILAC, tintColor: PURPLE, tint: 1},
	rain: {tintColor: PURPLE, tint: 1},
	kaleidoscope: {startColor: PURPLE},
	eye: {startColor: DEEP, endColor: PURPLE},
	flowers: {colorMode: 'solid', color: PURPLE, strokeColor: LAVENDER},
	moon: {startColor: PURPLE},
	city: {
		startColor: '#3b2652',
		endColor: DEEP,
		lightsColor: LAVENDER,
		groundColor: PURPLE,
		shineColor: '#c4b5fd',
	},
	basic: {enableStars: true, backgroundColor: NIGHT, intensifyColor: DEEP, starsColor: LAVENDER},
	space: {baseColor: PURPLE, tintColor: PURPLE, tint: 1},
	synthwave: {startColor: PURPLE, endColor: LILAC, sphereColor: LAVENDER},
	mushrooms: {baseColor: PURPLE, mixColor: DEEP},
	trip: {baseColor: PURPLE, intensifyColor: LILAC},
} as const;

export const lookFor = (slug: string): Readonly<Record<string, string | number | boolean>> =>
	(galleryLook as Record<string, Record<string, string | number | boolean>>)[slug] ?? {};
