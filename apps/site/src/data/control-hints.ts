export const controlHints: Record<string, Record<string, string>> = {
	vhs: {
		strength: 'Blends the tape look over the original picture. 0 turns the effect off completely.',
		horizontalDistortion:
			'How far the picture wobbles sideways in slow, wide waves. Higher values bend it more.',
		glitch:
			'How far individual scan lines shake sideways. Higher values give a rougher, more torn picture.',
		line: 'Size of the dark tracking band that rolls through the picture. Higher values make it wider and more frequent.',
		period:
			'How fast the tracking band rolls. Changing it mid-clip also shifts where the band currently sits.',
		timeOffsetInSeconds:
			'Shifts the tape noise and tracking band in time without moving the video inside.',
	},
	fisheye: {
		strength: 'How strongly the picture bulges like a wide-angle lens. 0 turns the effect off.',
		perspectiveFactor:
			'Zooms in as the distortion grows so the bent edges stay out of frame. 0 leaves the picture unzoomed.',
	},
	'wet-glass': {
		amount: 'Higher values add more drops and running streaks. 0 turns the effect off.',
		speed:
			"How fast drops run and fade, and 0 freezes them. Changing it mid-clip also shifts the rain's position.",
		dropSize:
			'Scales every drop and streak. Higher values give fewer, larger drops that bend the picture more.',
		refraction: 'How strongly drops bend the picture seen through them. 0 leaves it undistorted.',
		blur: 'How blurry the fogged glass between drops looks. Drops stay clearer, and the blur scales with Rain amount.',
		effectOpacity: 'Blends the rainy version over the original picture. 0 turns the effect off.',
		color: 'Tints the picture seen through drops and streaks. White adds no tint.',
		seed: 'Picks a different arrangement of drops. The same seed always gives the same rain.',
		timeOffsetInSeconds: 'Shifts the rain animation in time without moving the video inside.',
	},
	ferrofluid: {
		color:
			'Base color of the metal. It tints the reflections and adds a faint glow of the same color.',
		shineColor: 'Color of the extra highlight reflected on the metal.',
		shineX:
			"Moves the highlight's light source left or right. With X, Y and Z all at 0 the default position is used.",
		shineY:
			"Moves the highlight's light source down or up. With X, Y and Z all at 0 the default position is used.",
		shineZ:
			"Moves the highlight's light source behind or in front of the blob. All three at 0 use the default position.",
		shineIntensity: 'Brightness of the colored highlight. 0 removes it.',
		shineSize: 'How large the colored highlight appears on the surface.',
		inputGainDb:
			'Boosts or cuts how hard the spikes, lights and rotation react to the music. Playback volume is unchanged.',
		intensity:
			'Higher values make spikes taller and sharper and make bass push the rotation harder.',
		pattern: 'Higher values pack more, smaller spikes onto the surface.',
		fluidity:
			'How much the whole blob wobbles and flows on its own. 0 keeps it close to a sphere between spikes.',
		roughness:
			'Low values give a mirror polish with tight reflections. High values give a dull, satin metal.',
		iridescence: 'Adds a rainbow oil-film sheen to the metal. Has no effect when Quality is low.',
		envMapIntensity:
			'Brightness of the studio lights mirrored in the metal, including the colored highlight. 0 removes them.',
		quality:
			'Surface smoothness and detail. Low is fastest and drops iridescence, high adds a warm glow on tall spikes.',
		mappingMode:
			'Which sounds drive which spikes. Uniform uses bass everywhere, the others spread bass to treble over the surface.',
		audioLights:
			'When on, the lights on the metal flash brighter with bass, mids and highs. Off keeps lighting steady.',
		autoRotate:
			'Spins the blob over time, with bass pushing it further. Off keeps it facing one way.',
		rotationSpeed:
			'Spin rate with Auto rotate on. Negative values reverse it, and changing it mid-clip also jumps the angle.',
	},
	waveform: {
		colorMode:
			'Solid uses one color. Frequency colors each moment by its sound: red for bass, green for mids, blue for highs.',
		color: 'Fill color of the waveform in solid color mode.',
		inputGainDb:
			'Makes the waveform taller or shorter for quiet or loud tracks. Playback volume is unchanged.',
		intensity: 'Height of the waveform. Higher values make peaks taller.',
		windowInSeconds:
			'How many seconds of audio fit across the frame, centered on the current moment. Lower values zoom in.',
		resolution:
			'How finely the outline is drawn. Higher values show more small peaks, lower values look blockier.',
	},
	spectre: {
		spectreVariant: 'Bars draws solid rounded bars. Segmented splits each bar into stacked blocks.',
		colorMode:
			'Colors the bars with a two-color gradient, a three-color gradient, or a moving rainbow.',
		startColor: 'Color at the start of the gradient.',
		middleColor: 'Color in the middle of the three-color gradient.',
		endColor: 'Color at the end of the gradient.',
		rainbowSpeed: 'How fast the rainbow colors drift across the bars. 0 holds them still.',
		saturation: 'How vivid the rainbow colors are. 0 turns them gray.',
		brightness: 'How bright the rainbow colors are. 0 turns the bars black.',
		gradientAngle:
			'Direction the colors run across the frame. 0 goes left to right, 90 goes vertically.',
		segmentGap:
			'Space between the stacked blocks, relative to block height. Higher values spread them apart.',
		inputGainDb:
			'Boosts or cuts how tall the bars get and how much loud bars brighten. Playback volume is unchanged.',
		intensity: 'Height of the bars. Higher values make them taller for the same sound.',
		count:
			'Number of bars across the frame. More bars show finer frequency detail and get thinner.',
		barWidth:
			'How much of its slot each bar fills. Higher values give thicker bars with thinner gaps.',
		bottom: 'On, bars grow up from the bottom edge. Off, they grow both ways from the middle.',
	},
	oscilloscope: {
		displayMode:
			'Pitch holds the wave steady in place and single-cycle shows exactly one repeat of it. Free lets it drift.',
		timeSpanMs:
			'How much audio the line shows across the frame. Lower values zoom in on fewer waves.',
		lineColor: 'Color of the line. A thin dark outline is always drawn behind it.',
		inputGainDb:
			'Makes the line swing higher or lower for quiet or loud tracks. Playback volume is unchanged.',
		amplitude: 'Height of the wave. Higher values make it swing further from the center.',
		lineWidth: 'Thickness of the line in pixels.',
		sampleCount:
			'Number of points used to draw the line. Higher values look smoother and show finer wiggles.',
	},
	pulsar: {
		colorMode:
			'Gradient uses the start and end colors. Rainbow replaces them with slowly shifting rainbow colors.',
		startColor: 'Main color of the shape.',
		endColor: 'Color of the bright areas that face the viewer.',
		inputGainDb:
			'Boosts or cuts how far the shape bulges with the music. Playback volume is unchanged.',
		intensity: 'How strongly the sound pushes the shape outward. Higher values give bigger bulges.',
		density:
			'How solid the glow looks. Higher values give a brighter core with less soft haze around the edges.',
		pattern:
			'How much the surface varies. Lower values give more separate lobes, higher values a smoother shape.',
		volume:
			'How far the bulges reach from the core. Higher values make the shape swell larger with the music.',
	},
	circle: {
		circleVariant:
			'What is drawn around the ring: bars pointing outward, a glowing ring, a wavy line, or pulsing dots.',
		colorMode:
			'Colors the ring with a two-color gradient, a three-color gradient, or a moving rainbow.',
		startColor: 'Color at the start of the gradient.',
		middleColor: 'Color in the middle of the three-color gradient.',
		endColor: 'Color at the end of the gradient.',
		rainbowSpeed: 'How fast the rainbow colors travel around the ring. 0 holds them still.',
		saturation: 'How vivid the rainbow colors are. 0 turns them gray.',
		brightness: 'How bright the rainbow colors are. 0 turns them black.',
		inputGainDb:
			'Boosts or cuts how strongly the ring reacts to the music. Playback volume is unchanged.',
		intensity:
			'Strength of the reaction. Higher values give longer bars, bigger waves and dots, and a wider glow ring pulse.',
		radius: 'Size of the ring.',
		count: 'Number of bars or dots around the ring. The left and right halves mirror each other.',
		barWidth: 'Thickness of each bar relative to its slot. At 1 the bars touch at their base.',
		lineWidth: 'Thickness and brightness of the glowing ring and its horizontal rays.',
		lineThickness: 'Thickness of the wavy line.',
		dotSize: 'Size of each dot at rest. Dots grow from this size as their sound gets louder.',
		showLines:
			'Adds glowing rays that stretch left and right from the ring and flicker with the music.',
	},
	halo: {
		colorMode:
			'Rainbow gives the trails a fixed set of colors. Gradient blends them between your start and end colors.',
		startColor: 'Color of the trail layer nearest the leading edge. Only used in gradient mode.',
		endColor: 'Color of the outermost trail layer. Only used in gradient mode.',
		leadingColor:
			'Color of the front layer and the glow. Unset, it is white in rainbow mode and the start color in gradient mode.',
		centerMode:
			'Filled draws a shaded disc inside the ring. Transparent cuts the center out and ignores Center color.',
		centerColor:
			'Tints the shaded disc inside the ring. Has no effect when Center mode is transparent.',
		inputGainDb:
			'Boosts or cuts how much the ring swells and spikes with the music. Playback volume stays the same.',
		intensity:
			'How far the music pushes spikes out from the ring. Higher values make taller spikes.',
		radius: 'Size of the ring at rest. Bass makes it swell slightly beyond this.',
		trailDepth: 'Number of colored layers in the ring. At 1 only the leading edge is drawn.',
		waveDelay:
			'Each trail layer lags one frame behind the last, fanning the colors out. Off stacks them under the leading edge.',
		motionBlur:
			'Blends the last few frames into the ring as a faint ghost. Turning it off gives a crisper, slightly brighter ring.',
		glowBlur:
			'Adds a soft glow around the ring in the leading edge color. Higher values reach further and 0 turns it off.',
		glowSpread:
			'Widens the bright part of the glow before it fades. Only works when Glow blur is above 0.',
	},
	'audio-particles': {
		color: 'Color of every particle.',
		inputGainDb:
			'Boosts or cuts how strongly bass speeds up the particles. Playback volume stays the same.',
		intensity:
			"Only used with Mask Halo edge. Set it to the Halo's Intensity so particles stay hidden behind its spikes.",
		radius:
			"Only used with Mask Halo edge. Set it to the Halo's Radius so the hidden area matches the ring.",
		density: 'How many particles are on screen. Higher values fill the frame and 0 hides them all.',
		size: 'Scales every particle. Higher values make bigger dots.',
		startTimeInSeconds:
			'When particles start to appear. Negative values open with the frame already full, 0 starts empty.',
		reactiveSpeed:
			'Bass speeds the particles up and spawns more of them. Off gives a steady, sparser drift.',
		maskHalo:
			"Hides particles behind a Halo placed on top. Match that Halo's Radius, Intensity and Visual gain here.",
	},
	trip: {
		baseColor: 'Color of the glowing bands that sweep through the tunnel. Music shifts its hue.',
		intensifyColor:
			'Color of the lit tunnel shapes. Bass brightens it and other parts of the music shift its hue.',
		thickness:
			'Width of the mirrored wedges around the tunnel. Lower values repeat the shapes in more, thinner slices.',
		pattern:
			'Spacing between the repeating shapes. Higher values spread them apart and open up the tunnel.',
		intensity:
			'How deep the tunnel is drawn, in whole steps. Higher values reveal more shapes and brighter highlights.',
		bpm: 'Sets how fast the tunnel flies and spins. Changing it mid-way also jumps the animation to a new position.',
		timeOffsetInSeconds:
			'Starts the animation this many seconds in, so you get a different moment. The audio is not shifted.',
		inputGainDb:
			'Boosts or cuts how strongly bass swells the shapes and music shifts the colors. Playback volume stays the same.',
	},
	space: {
		baseColor:
			'Adds a color cast to the star clouds and to the flashes that kicks light up in them.',
		tintColor: 'Hue used to recolor the whole frame. Has no effect while Tint amount is 0.',
		tint: 'How much of the frame is recolored with the tint color. 0 keeps the original colors, 1 is fully one hue.',
		zoom: 'Width of the view. Higher values pull back and show more, smaller stars.',
		stellarDensity:
			'Higher values add more stars and brighter, finer cloud detail. It changes in whole steps.',
		pattern:
			'Reshapes the star clouds. The range is narrow because small changes give a very different sky.',
		speed:
			'How fast you drift through the stars. Changing it mid-way also jumps the view to a new position.',
		responsive: 'Overall strength of the audio reaction. 0 turns it off and leaves a steady drift.',
		impact:
			'Strength of the flashes that kicks send through the clouds and the glints that percussion sets off in stars.',
		responseSmoothness:
			'Higher values make the glow rise and fade more slowly. Lower values react faster and sharper.',
		detail: 'How much treble makes the bright star cores sparkle.',
		dynamics:
			'Higher values keep quiet sections calm and save the big reactions for loud ones. 0 treats every section alike.',
		timeOffsetInSeconds:
			'Starts the drift this many seconds in, so you see a different part of the sky. The audio is not shifted.',
		inputGainDb:
			'Boosts or cuts how strongly the clouds and stars light up with the music. Playback volume stays the same.',
	},
	synthwave: {
		startColor:
			'First neon color of the grid, triangle, sky rings and the left side of the mountain outline.',
		endColor:
			'Second neon color. The mountain outline fades into it on the right, and the grid and triangle blend toward it.',
		sphereColor:
			'Color of the sphere and its sky. It also tints the mountain slopes and the glow on the horizon.',
		hideSphere: 'Removes the sphere inside the triangle and leaves only the sky behind it.',
		mountainsPattern: 'Higher values make the ridge line more jagged and erratic.',
		mountainsHeight:
			'Higher values raise the peaks in the middle and let the music lift the ridge further.',
		mountainsSmoothness: 'Values above 2 strip away fine detail for lower, gentler ridges.',
		mountainsDistance:
			'Moves the mountain range. Higher values bring it closer and larger, negative values push it away.',
		gridVibration:
			'How much kicks ripple the grid and percussion flashes its lines. 0 keeps the grid flat.',
		responsive:
			'Overall strength of the audio reaction. 0 turns it off, leaving a still ridge and a steadily scrolling grid.',
		impact:
			'Strength of the pulses that kicks send down the grid and sphere and the flashes percussion adds to the sky.',
		responseSmoothness:
			'Higher values make the ridge and glows rise and fall more slowly. Lower values react faster and sharper.',
		detail: 'How much treble lifts the outer mountain peaks and brightens the sky rings.',
		dynamics:
			'Higher values keep quiet sections calm and save the big reactions for loud ones. 0 treats every section alike.',
		bpm: 'The grid scrolls one square per beat at this tempo. Changing it mid-way also jumps the grid to a new position.',
		timeOffsetInSeconds:
			'Starts the grid and sky animation this many seconds in. The audio is not shifted.',
		inputGainDb:
			'Boosts or cuts how strongly the ridge, grid and sphere react to the music. Playback volume stays the same.',
	},
	mushrooms: {
		baseColor: "Middle color of the palette. The pattern's hues swing around it over time.",
		mixColor:
			'How far each color channel swings away from the base color. Black keeps the pattern in one color.',
		colorful:
			'Changes the repeat size of the fractal layer behind the rings. Higher values pack it tighter.',
		contrast: 'Higher values make the fractal glow behind the rings brighter and harsher.',
		cubeScale:
			'Size of the tumbling cube shape in the middle of the frame. Higher values make it larger.',
		responsive:
			'Overall strength of the audio reaction. 0 turns it off and leaves the pattern swirling on its own.',
		timeOffsetInSeconds:
			'Starts the animation this many seconds in, so you get a different moment. The audio is not shifted.',
		inputGainDb:
			'Boosts or cuts how strongly the pattern brightens and pulses with the music. Playback volume stays the same.',
		impact:
			'Strength of the pulse that kicks send out from the center and the thin lines that percussion lights up.',
		responseSmoothness:
			'Higher values make the brightness rise and fade more slowly. Lower values react faster and sharper.',
		detail: 'How much treble lights up the thin glowing lines in the rings.',
		dynamics:
			'Higher values keep quiet sections calm and save the big reactions for loud ones. 0 treats every section alike.',
	},
	fractals: {
		baseColor: "Middle color of the palette. The pattern's hues swing around it over time.",
		mixColor:
			'How far the hues swing away from the base color. It is also the color of the sparks percussion sets off.',
		pulsating:
			'How fast and how widely the colors cycle. Higher values give quicker changes and more color bands.',
		zoom: 'Higher values split the frame into more, smaller copies of the pattern.',
		pattern: 'Number of rings inside each shape. Higher values pack in more, thinner rings.',
		responsive:
			'Overall strength of the audio reaction. 0 turns it off and leaves the pattern cycling on its own.',
		inputGainDb:
			'Boosts or cuts how strongly the lines bend, thicken and multiply with the music. Playback volume stays the same.',
		impact:
			'How hard kicks bend and thicken the lines, and how brightly percussion sparks along them.',
		responseSmoothness:
			'Higher values make the lines swell and settle more slowly. Lower values react faster and sharper.',
		detail: 'How much treble moves the finest pattern layers and adds sparkle to the lines.',
		dynamics:
			'Higher values keep quiet sections calm and save the big reactions for loud ones. 0 treats every section alike.',
	},
	hyperloop: {
		baseColor: 'Color of the tunnel walls. The bright flashes are a paler version of it.',
		volume:
			'How strongly the walls stretch toward the center. Higher values make the tunnel look longer and busier.',
		depth:
			'Size of the white light at the end of the tunnel. Higher values shrink it to a small point.',
		speed: 'How fast you fly forward. Changing it mid-way also jumps the tunnel to a new position.',
		rotationSpeed:
			'How fast the tunnel spins. Changing it mid-way also jumps the tunnel to a new angle.',
		pattern: 'Higher values split the tunnel walls into finer streaks.',
		responsive:
			'Overall strength of the audio reaction. 0 turns it off and leaves a steady flight.',
		inputGainDb:
			'Boosts or cuts how strongly the walls flash and surge with the music. Playback volume stays the same.',
		impact:
			'Strength of the flash that kicks send out from the center and the thin streaks percussion lights up.',
		responseSmoothness:
			'Higher values make the flashes rise and fade more slowly. Lower values react faster and sharper.',
		detail: 'How much treble brightens the lighter patches of the tunnel walls.',
		dynamics:
			'Higher values keep quiet sections calm and save the big reactions for loud ones. 0 treats every section alike.',
	},
	downfall: {
		startColor:
			'Main color of the surface pattern and of the glow that pulses along the lattice edges.',
		endColor:
			'Second color blended into the surface pattern, the light strips and the flash on drops.',
		textureScale: 'Higher values shrink the surface pattern or image so it repeats more often.',
		textureRotation: 'Turns the surface pattern or image, in degrees.',
		variant:
			'Shape of the inner lattice: 1 is boxy panels, 2 is thin pipes, 3 is thick rounded pipes.',
		bloating:
			'Swells the lattice. 1 is off, values below 5 thicken the outer frame, 5 and up puff out the inner shapes.',
		intensity:
			'Higher values round off the panels and eat away the outer frame, with jumps above 10, 20 and 45.',
		bpm: 'Sets how fast the camera flies through the lattice. Changing it mid-way jumps the camera along its path.',
		responsive:
			'Overall strength of the glow, sparkle and light reacting to the music. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the glow and lighting react. It never changes playback volume.',
		impact:
			'Strength of the glow that surges through the lattice on kicks, the glints on hi-hats and the flash on drops.',
		responseSmoothness:
			'Higher values make the glow and lighting swell and fade more slowly. Lower values make them snappier.',
		detail: 'How much the treble adds sparkle along the edges and color to the light strips.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. At 0 quiet and loud parts react about equally.',
	},
	rail: {
		startColor: 'Tints the surfaces of the landscape.',
		endColor:
			'Color of the sky, and of the glow that lights the landscape outlines with the music.',
		tintColor: 'Hue used to recolor the whole frame. Has no effect while Tint amount is 0.',
		tint: 'How far the frame is pushed toward the Tint color. 0 keeps the original colors, 1 is fully one hue.',
		sunPosition: 'Higher values raise the sun in the sky.',
		sunSize: 'Higher values make the sun bigger, negative values shrink it.',
		volume:
			'Reshapes the fractal landscape by shifting where it folds. Small changes alter the structures a lot.',
		sides:
			'Angle of the fractal fold in degrees. Changing it morphs the landscape into different structures.',
		waves: 'Height of the wave that rolls along the track. 0 keeps the ride flat.',
		intensity: 'How much the sun swells with sustained bass and on drops.',
		stroke: 'Higher values thicken the dark outlines and drop fine detail from the landscape.',
		responsive:
			'Overall strength of the sun, rail and outline glow reacting to the music. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the sun and track glow react. It never changes playback volume.',
		impact:
			'Strength of the kick pulses that run down the rails, the sun flare and the flashes on the sleepers.',
		responseSmoothness:
			'Higher values make the glow on the track and outlines swell and fade more slowly. Lower values are snappier.',
		detail: 'How much the treble adds a cool sparkle to the sleepers of the track.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. At 0 quiet and loud parts react about equally.',
	},
	rain: {
		textureScale: 'Higher values zoom the background image out, lower values zoom in.',
		distancing:
			'Higher values make the drops smaller and more numerous, like glass seen from further away.',
		blur: 'Higher values add more rain and blur the background more. Exactly 0.8 lets the rain slowly ebb and build.',
		intensity:
			'How brightly the scene flashes with lightning on bass hits. 0 turns the lightning off.',
		tintColor: 'Hue used to recolor the whole frame. Has no effect while Tint amount is 0.',
		tint: 'How far the frame is pushed toward the Tint color. 0 keeps the original colors, 1 is fully one hue.',
		inputGainDb:
			'Boosts or cuts how strongly the lightning reacts to the bass. It never changes playback volume.',
	},
	kaleidoscope: {
		startColor: 'Color washed over the whole pattern. Ignored while Random colors is on.',
		randomColors:
			'On shows only the built-in rainbow colors. Off adds the Theme color on top of them.',
		disableMovement:
			'Stops the pattern from zooming in and out. Movement speed then has no effect.',
		still: 'Stops the mirrored layers from sliding around. They still rotate slowly.',
		scale:
			'Higher values zoom in for larger shapes, lower values fit more of the pattern in the frame.',
		speed:
			'How fast the pattern zooms in and out. Changing it mid-way jumps the zoom to a different point.',
		pattern: 'Higher values split the image into more mirrored wedges.',
		amount:
			'Higher values spin the layers faster and slide them further. Changing it mid-way jumps the pattern.',
		responsive:
			'Overall strength of the pulsing, brightening and color shifts with the music. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the pattern pulses and brightens. It never changes playback volume.',
		impact:
			'Strength of the kick pulses that open the shapes from the center outward, and of the flashes on hi-hats and drops.',
		responseSmoothness:
			'Higher values make the pattern swell and settle more slowly. Lower values make it snappier.',
		detail: 'How much the treble adds bright highlights along the edges of the shapes.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. At 0 quiet and loud parts react about equally.',
	},
	eye: {
		startColor:
			'First color of the swirling texture around the eyes. Ignored in Dark mode and Colorful mode.',
		endColor:
			'Second color of the swirling texture around the eyes. Ignored in Dark mode and Colorful mode.',
		dark: 'Turns the swirling texture black, leaving only highlights. Overrides the colors and Colorful mode.',
		colorful:
			'Replaces the two chosen colors with shifting rainbow hues. Has no effect in Dark mode.',
		volume:
			'Higher values make the swirling texture finer and rougher. Lower values keep it smooth.',
		amount: 'Higher values fold the texture around each eye into more mirrored segments.',
		smoothness:
			'Higher values wash the texture out into soft, pale tones. Lower values keep it bold and saturated.',
		speed:
			'Multiplies the camera speed set by Tempo. Changing it mid-way jumps the camera along its path.',
		bpm: 'Sets how fast the camera flies past the eyes. Changing it mid-way jumps the camera along its path.',
		responsive:
			'Overall strength of the pupils, gaze and texture reacting to the music. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the eyes and texture react. It never changes playback volume.',
		impact:
			'How hard the pupils tighten on kicks, how bright the glints get on hi-hats, and whether drops make the eyes blink.',
		responseSmoothness:
			'Higher values make the eyes and texture respond and settle more slowly. Lower values make them twitchier.',
		detail:
			'How much the treble brightens the glints in the eyes and the wet sheen on the texture.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. At 0 quiet and loud parts react about equally.',
	},
	flowers: {
		strokeColor: 'Color of the hexagon outlines that separate the flowers.',
		backgroundColor: 'Color that fills the space behind the flowers.',
		colorMode:
			'Rainbow gives every petal its own shifting hue. Solid paints all flowers in the Flower color.',
		color: 'Petal and glow color for every flower. Only used when Flower colors is set to solid.',
		scale: 'Higher values zoom in on fewer, larger flowers. Lower values show more of the garden.',
		pattern:
			'How neighboring petals mirror each other. 2 gives regular symmetric blooms, lower values skew them.',
		volume:
			'Higher values pull the rings of each flower toward its center for tighter blooms. Lower values spread them out.',
		rotationSpeed:
			'How fast the whole garden drifts across the frame. Changing it mid-way jumps the garden to a new spot.',
		flowersSpeed:
			'How fast each flower spins. Changing it mid-way jumps the flowers to a different angle.',
		responsive:
			'Overall strength of the flowers swelling, twisting and glowing with the music. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the flowers swell and glow. It never changes playback volume.',
		impact:
			'Strength of the kick pulses that ripple out through the flowers, and of the sparkle on hi-hats and drops.',
		responseSmoothness:
			'Higher values make the flowers swell and relax more slowly. Lower values make them snappier.',
		detail: 'How much the treble sparkles on the petal tips and widens the petal stripes.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. At 0 quiet and loud parts react about equally.',
	},
	moon: {
		startColor: 'Colors the sky glow, the horizon light, the clouds and the spectrum on the moon.',
		moonColor: "Base color of the moon's disc.",
		hideMoon:
			'Removes the moon from the sky. The spectrum is drawn on the moon, so it disappears too.',
		hideAudio: 'Removes the spectrum lines from the moon and leaves the plain disc.',
		cloudsReact:
			'How much the clouds heave and light up with the music. 0 leaves them drifting only.',
		stars: 'Higher values add more layers of smaller stars to the sky.',
		pattern:
			'How fast the stars blink. Changing it mid-way shifts where each star is in its blink.',
		speed:
			'How fast the camera glides over the clouds. Changing it mid-way jumps the camera forward or back.',
		volume:
			'Higher values squeeze the clouds into narrower, busier peaks. Lower values give broad rolling banks.',
		responsive:
			'How tall the spectrum on the moon gets and how strongly clouds and stars react. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the spectrum, clouds and stars react. It never changes playback volume.',
		impact:
			'How much kicks lift the clouds and hi-hats light their edges. Needs Cloud reactivity above 0.',
		responseSmoothness:
			'Higher values make the clouds and stars respond more slowly. The spectrum on the moon is not affected.',
		detail: 'How much the treble brightens the stars and the silver edges of the clouds.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. The spectrum on the moon is not affected.',
	},
	city: {
		startColor: 'Glow color across the buildings, the ground and the lower sky.',
		endColor: 'Color the sky fades into toward the top of the frame.',
		lightsColor: 'Color of the lit windows in the buildings.',
		groundColor: 'Color of the grid lines on the ground.',
		shineColor: 'Color of the glow around the grid lines, which pulses with the bass and kicks.',
		stars: 'Higher values brighten the stars, so more faint ones become visible.',
		speed:
			'How fast the grid rushes past and the stars twinkle. 0 stops the grid, and changes mid-way jump its position.',
		responsive:
			'Overall strength of the windows, grid glow and stars reacting to the music. 0 turns the reaction off.',
		inputGainDb:
			'Boosts or cuts how strongly the windows and grid glow react. It never changes playback volume.',
		impact:
			'Strength of the kick pulses that run along the grid and of the windows flashing on kicks and hi-hats.',
		responseSmoothness:
			'Higher values make the windows and grid glow swell and fade more slowly. Lower values make them snappier.',
		detail: 'How much the treble brightens the stars.',
		dynamics:
			'Higher values keep quiet passages calmer than loud ones. At 0 quiet and loud parts react about equally.',
	},
	basic: {
		backgroundColor: 'Base color of the sky, seen wherever the glow is weak.',
		intensifyColor: 'Color of the drifting glow that swells and brightens with the music.',
		starsColor: 'Color of the stars. Only visible when Enable stars is on.',
		enableStars: 'Shows the star field. When off, the other star controls do nothing.',
		stars: 'Higher values fill the sky with more stars.',
		pattern: 'How fast the stars twinkle. Higher values make them blink faster.',
		speed:
			'Drift speed of the glow, not the stars, and 0 freezes it. Changing it also shifts where the glow sits.',
		starsAudioReactivity:
			'How much treble makes the stars swell and brighten. Does nothing when High-frequency detail is 0.',
		responsive:
			'Overall strength of the audio reaction. At 0 the sky and stars stop reacting to sound.',
		inputGainDb:
			'Boosts or cuts how strongly the glow and stars react. Never changes playback volume.',
		impact: 'How hard kicks and drops flare the glow. 0 removes these flares.',
		responseSmoothness:
			'Higher values make the glow swell and fade more slowly. Lower values make it snappier.',
		detail: 'How much treble feeds the star sparkle. At 0 the stars stop reacting to sound.',
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
	pulse: {
		startColor: 'One end of the gradient that colors the rings, particles and center glow.',
		endColor:
			'The other end of the gradient. The center glow swings between both colors at the tempo.',
		tunnelDepth:
			'Higher values pack more rings toward the center and push the particles further out.',
		twist:
			'How much the tunnel walls and particle paths spiral with depth. 0 keeps the walls straight.',
		layers:
			'Number of overlapping hexagon layers. Each one reacts to a different part of the spectrum.',
		responsive:
			'Overall strength of the audio reaction. At 0 the tunnel moves without reacting to sound.',
		glow: 'Brightness of the hexagon outlines and the center glow. 0 hides both.',
		particles: 'Number of particles spiraling through the tunnel. 0 removes them.',
		warp: 'How much the tunnel walls bend in waves, more so on bass. 0 keeps them steady.',
		speed:
			"Speeds up all motion, including the tempo pulse. Changing it also shifts the animation's position.",
		bpm: 'How often the center glow swings between the two colors. Matches the real tempo only when Speed is 1.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb: 'Boosts or cuts how strongly the tunnel reacts. Never changes playback volume.',
	},
	rooftop: {
		skyColor: 'Tints the haze over the far edges of the city. Only visible when Fog is above 0.',
		buildingColor: 'Color of the rooftops.',
		streetColor: 'Base color of the streets and of the spectrum glow that runs along them.',
		lightColor: 'Color of the street lamps, lit windows, roof edges and the glow at the horizon.',
		cameraHeight:
			'Higher values lift the camera, so more of the city fits in view and the blocks look smaller.',
		gridDensity: 'Higher values split the city into more, smaller blocks and streets.',
		carDensity: 'Number of car lights moving along the streets. 0 removes them.',
		responsive: 'Overall strength of the audio reaction. At 0 the city stops reacting to sound.',
		speed:
			"How fast the camera drifts and the cars and lights move. Changing it also shifts the animation's position.",
		fog: 'Brightness of the haze over the far edges of the city. At 0 the edges fade to black instead.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb:
			'Boosts or cuts how strongly the city lights react. Never changes playback volume.',
		impact:
			'How hard kicks pulse the street lines and windows and stretch the car light trails. 0 removes these hits.',
		responseSmoothness:
			'Higher values make the lights swell and fade more slowly. Lower values make them snappier.',
		detail: 'How much treble flashes scattered windows and cools the headlights. 0 turns this off.',
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
	cathedral: {
		stoneColor: 'Color of the columns, walls, vaults and floor tiles.',
		glassColor1:
			'First stained glass color. The windows and the light they cast blend between both glass colors.',
		glassColor2:
			'Second stained glass color, blended with the first across the windows and their light.',
		lightColor: 'Color of the soft fill light on the stone. Darker colors make the hall dimmer.',
		hideMosaic:
			'Removes the mosaic panels on the side walls. The arched stained glass windows stay.',
		mosaicColor: 'Color of the mosaic panels on the side walls. Does nothing when they are hidden.',
		speed:
			"How fast the camera travels down the hall. Changing it also shifts the camera's position.",
		columnScale:
			'Scales the columns, arches and ceiling together. Higher values make a bigger, wider hall.',
		glassGlow:
			'Brightness of the stained glass, the light it spills on the walls and the mosaic panels.',
		responsive:
			'Overall strength of the audio reaction. At 0 the lighting stops reacting to sound.',
		fog: 'How quickly the far end of the hall fades into dark haze. 0 keeps the whole hall clear.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb:
			'Boosts or cuts how strongly the windows and light react. Never changes playback volume.',
		impact:
			'How hard kicks flash the windows and send light down the hall. 0 removes these flashes.',
		responseSmoothness:
			'Higher values make the light swell and fade more slowly. Lower values make it snappier.',
		detail: 'Has no visible effect in this element. Nothing here reacts to treble.',
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
	liquid: {
		color1: 'One of three colors that swirl through the liquid.',
		color2: 'One of three colors that swirl through the liquid.',
		glowColor:
			'Third color in the swirl. Also colors the flashes on kicks and the sparkles on treble.',
		speed:
			"How fast you travel and the liquid churns. Changing it also shifts the animation's position.",
		swirl:
			'How tightly the liquid twists around the tunnel and how fast it spins. 0 stops the twisting.',
		distortion:
			'Higher values break the liquid into finer, busier ripples. 0 leaves smooth, broad shapes.',
		tunnelRadius:
			'Higher values widen the open space around the camera, pushing the liquid walls outward.',
		responsive:
			'Overall strength of the audio reaction. At 0 the liquid flows without reacting to sound.',
		fog: 'Higher values dim the far parts of the tunnel into a dark haze. 0 turns the haze off.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb: 'Boosts or cuts how strongly the liquid reacts. Never changes playback volume.',
		impact: 'How hard kicks push a ripple outward and flash the glow color. 0 removes these hits.',
		responseSmoothness:
			'Higher values make the liquid respond more slowly and smoothly. Lower values make it snappier.',
		detail: 'How much treble adds sparkles and brightens the spectrum ribbons. 0 turns this off.',
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
	chrome: {
		color1: 'One of three metal tints that blend and rotate across the surface.',
		color2: 'One of three metal tints that blend and rotate across the surface.',
		color3: 'One of three metal tints that blend and rotate across the surface.',
		textureScale:
			'Higher values tile the image smaller and more often. Does nothing without a texture image.',
		textureBlend:
			'0 shows only the metal colors and 1 only the image. Does nothing without a texture image.',
		warpIntensity: 'Higher values zoom out, showing more and smaller folds in the metal.',
		warpSpeed:
			"How fast the folds in the metal churn. Changing it also shifts the pattern's position.",
		colorCycle: 'How fast the three metal colors rotate across the surface. 0 stops the rotation.',
		bumpStrength: 'Higher values make the folds look deeper, with harder light and shadow.',
		specularPower:
			'Higher values shrink the highlights into small, tight glints. Lower values spread them wide.',
		responsive:
			'Overall strength of the audio reaction. At 0 the metal flows without reacting to sound.',
		lightMovement:
			'How fast the light circles over the metal. At 0 it stays put apart from small nudges from the music.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb: 'Boosts or cuts how strongly the metal reacts. Never changes playback volume.',
		impact: 'How hard kicks dent the surface and send a ripple outward. 0 removes these hits.',
		responseSmoothness:
			'Higher values make the metal respond more slowly and smoothly. Lower values make it snappier.',
		detail:
			'How much treble adds fine ripples and makes the metal brighter and more vivid. 0 turns this off.',
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
	neuron: {
		color1: 'One of two tissue colors that alternate across the structures.',
		color2: 'One of two tissue colors that alternate across the structures.',
		glowColor: 'Color of the sparks, pulses and flashes of light that run through the network.',
		speed: "How fast the camera flies forward. Changing it also shifts the camera's position.",
		scale: 'Higher values shrink the structures and pack them closer together.',
		thickness: 'Higher values thin the strands and open up more space between them.',
		reflection: 'How strongly the structures mirror each other. 0 turns reflections off.',
		fog: 'How quickly distant structures fade to black. 0 turns the fade off.',
		responsive: 'Overall strength of the audio reaction. At 0 the network stops reacting to sound.',
		cameraMovement:
			'How much the camera sways, bobs and tilts as it flies. 0 keeps it on a straight path.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb: 'Boosts or cuts how strongly the network reacts. Never changes playback volume.',
		impact: 'How hard kicks flex the structures and fire light through them. 0 removes these hits.',
		responseSmoothness:
			'Higher values make the network respond more slowly and smoothly. Lower values make it snappier.',
		detail: 'How much treble adds fine surface grain and sharp glints. 0 turns this off.',
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
	matrix: {
		color1: 'Main color of the pattern, strongest in its brighter areas.',
		color2: 'Second color of the pattern, strongest in its darker areas.',
		glowColor: "Color of the highlights on the brightest areas and along the pattern's edges.",
		speed: "How fast the pattern evolves. Changing it also shifts the pattern's position.",
		scale: 'Higher values zoom out, showing more of the pattern at a finer size.',
		iterations:
			'Number of warping passes. Higher values give a more intricate pattern with more color bands.',
		spread:
			'How far each pass pushes the pattern. Higher values stretch it into longer, more tangled swirls.',
		colorCycle: 'Higher values cycle through the colors more often, making narrower bands.',
		glow: 'Strength of the glow color on bright areas and edges. 0 turns it off.',
		responsive:
			'Overall strength of the audio reaction. At 0 the pattern evolves without reacting to sound.',
		timeOffsetInSeconds:
			'Jumps the animation ahead by this many seconds. The audio and its reactions stay where they are.',
		inputGainDb: 'Boosts or cuts how strongly the pattern reacts. Never changes playback volume.',
		impact:
			'How hard kicks shove and brighten the pattern and split its colors. 0 removes these hits.',
		responseSmoothness:
			'Higher values make the pattern respond more slowly and smoothly. Lower values make it snappier.',
		detail: "How much treble lights up the pattern's edges in the glow color. 0 turns this off.",
		dynamics:
			'Higher values let loud sections react far more than quiet ones. Lower values even the reaction out.',
	},
};
