export const transitionsSection = {
	title: 'Transitions',
	description:
		'Presentations for TransitionSeries that carry one scene into the next and can react to your track.',
};

export const transitions = [
	{
		slug: 'sky-shift',
		name: 'skyShift',
		title: 'Sky Shift',
		tagline: 'Pull up out of one scene, fly over a world and drop into the next.',
		description:
			'A procedural aerial world of coastlines, islands, mountains or city blocks, drawn as satellite imagery or a neon map. The picture flashes and the clouds light up on the kick, and the haze and glow follow the music.',
		controls: [
			'style picks satellite photography or a neon digital map. environment picks coast, islands, mountains or city.',
			'seed picks the world and the direction of travel. The same seed always gives the same world.',
			'zoom sets how close the camera starts and how high it climbs. speed, distance, steps and rotation shape the rest of the path. The camera always lands on the incoming scene.',
			'handoffInSeconds sets how long the outgoing scene takes to give way to the world, and how long the world takes to give way to the incoming scene.',
			'clouds, haze, grade and motionBlur set the look. All of them are zero on the first and last frame.',
			'tint and tintColor add a color wash, orange by default, while the scene gives way to the world and again before the landing. bloom brightens the picture at those moments and blur softens it.',
			'colors replaces the palette with up to four CSS colors.',
			'images places your own photos in the world, and from and to set where the camera starts and lands.',
			'audio, audioOffsetInSeconds and reactivity make bass, mids and highs drive flashes, cloud light, haze and glow.',
		],
		limitation:
			'The live preview uses HTML-in-canvas. It needs Chrome 149 or newer with Canvas Draw Element enabled at chrome://flags/#canvas-draw-element. Other browsers play a recorded clip on this page, and show a hard cut halfway through in your own project. Rendering needs Remotion 4.0.456 or newer with ANGLE or Swangle. Swangle renders on the CPU and is slow. On our 28-core test machine, a 6 second 1080p clip with a 4 second transition took about 5 minutes.',
	},
] as const;

export type TransitionEntry = (typeof transitions)[number];
