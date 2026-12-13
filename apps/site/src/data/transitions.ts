const skyShiftRemotion = '4.0.547';

export const transitionsSection = {
	title: 'Transitions',
	description:
		'Presentations for TransitionSeries that move from one scene to the next and can react to your track.',
	/** Shown only inside Remotion Studio's Browse Elements, where the download and copy buttons don't work. */
	studio: "Studio can't add transitions. Open this page in your browser to download one.",
};

export const transitions = [
	{
		slug: 'sky-shift',
		name: 'skyShift',
		title: 'Sky Shift',
		tagline: 'Pull up out of one scene, fly over a world and drop into the next.',
		minRemotionVersion: skyShiftRemotion,
		packages: ['@remotion/transitions', 'mediabunny'],
		description:
			'Sky Shift generates a world of coastline, islands, mountains or city blocks and draws it like satellite photos or as a neon map. On each kick the camera dips toward the ground, and mids and highs lift the exposure and contrast a little.',
		controls: [
			'style draws the world like satellite photos or as a neon map. environment picks coast, islands, mountains or city.',
			'seed picks the world and the direction of travel. The same seed always gives the same world.',
			'zoom sets how close the camera is at both ends and how high it climbs. distance sets how far it travels, steps how many zoom jumps it makes and rotation how far it turns. speed makes each move faster and the holds between moves longer. The camera always lands on the incoming scene.',
			'handoffInSeconds sets how long the outgoing scene takes to dissolve into the world, and the world into the incoming scene.',
			'clouds and haze set how much cloud and atmosphere you see from above. grade adds a color grade, vignette and color fringe, and motionBlur sets the shutter length. None of them show on the first or last frame.',
			'tint and tintColor wash the picture in a color, orange by default, during both dissolves. bloom brightens the picture at the same moments and blur softens it.',
			'colors replaces the palette with up to four CSS colors.',
			'traffic adds cars to the streets of the generated world. It is off by default. In our Swangle test renders it added about 30% to the render time.',
			'images places your own photos in the world, and from and to set where the camera starts and lands.',
			'sound plays the Sky Shift whoosh, timed so its hit lands with the incoming scene. Pass SKY_SHIFT_SOUND, exported from the file. soundVolume sets its volume.',
			'audio is the track to react to, audioOffsetInSeconds is where in the track the composition starts, and reactivity sets how strong the reaction is.',
		],
		limitation: `The live preview uses HTML-in-canvas, which needs Chrome 149 or newer with Canvas Draw Element turned on at chrome://flags/#canvas-draw-element. In other browsers this page plays a recorded clip, and the preview in your own project shows a hard cut halfway through. Rendering needs Remotion ${skyShiftRemotion} or newer with ANGLE or Swangle. Swangle renders on the CPU and is slow.`,
	},
] as const;

export type TransitionEntry = (typeof transitions)[number];
