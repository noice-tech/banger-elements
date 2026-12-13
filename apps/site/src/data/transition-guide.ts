import {SITE, transitionPath} from '../lib/site';
import type {TransitionEntry} from './transitions';

const transitionPageUrl = (slug: string) => `${SITE}${transitionPath(slug)}`;
export const transitionMarkdownUrl = (slug: string) => `${SITE}${transitionPath(slug)}.md`;
const transitionFileUrl = (slug: string) => `${SITE}${transitionPath(slug)}.tsx`;

export const downloadCommand = (slug: string) =>
	`curl -fsSL -o src/${slug}.tsx ${transitionFileUrl(slug)}`;
export const packagesCommand = (packages: readonly string[]) =>
	`npx remotion add ${packages.join(' ')}`;

export const transitionUsage = (
	name: string,
	slug: string,
) => `import {linearTiming, TransitionSeries} from '@remotion/transitions';
import {${name}} from './${slug}';

<TransitionSeries>
  <TransitionSeries.Sequence durationInFrames={150}>
    <SceneA />
  </TransitionSeries.Sequence>
  <TransitionSeries.Transition
    presentation={${name}()}
    timing={linearTiming({durationInFrames: 120})}
  />
  <TransitionSeries.Sequence durationInFrames={150} premountFor={30}>
    <SceneB />
  </TransitionSeries.Sequence>
</TransitionSeries>`;

/**
 * The text a user pastes into a coding agent. `call` is the configured presentation call, such as
 * `skyShift({style: 'digital'})`. `reactsToAudio` adds the instruction to wire the composition's track,
 * and `usesSound` the one to import the sound URL.
 */
export function agentPrompt({
	entry,
	seconds,
	call,
	reactsToAudio,
	usesSound = false,
}: {
	entry: Pick<TransitionEntry, 'slug' | 'title'>;
	seconds: number;
	call: string;
	reactsToAudio: boolean;
	usesSound?: boolean;
}) {
	return [
		`Add the ${entry.title} transition to my Remotion project, between <first scene> and <second scene>. Follow the instructions at ${transitionMarkdownUrl(entry.slug)}.`,
		'',
		`Make the transition ${seconds} seconds long and use this presentation:`,
		'',
		call,
		...(usesSound
			? ['', `Import \`SKY_SHIFT_SOUND\` from \`./${entry.slug}\` together with the presentation.`]
			: []),
		...(reactsToAudio
			? [
					'',
					"Replace `staticFile('song.mp3')` with the music track that plays under the composition.",
				]
			: []),
	].join('\n');
}

const fence = (language: string, code: string) => ['```' + language, code, '```'].join('\n');

const readmeAfterIntro = (readme: string) => {
	const start = readme.indexOf('\n## ');
	if (start < 0) throw new Error('Transition README has no ## sections');
	return readme.slice(start + 1).trim();
};

export function transitionMarkdown(entry: TransitionEntry, readme: string) {
	return [
		`# ${entry.title}`,
		'',
		entry.tagline,
		'',
		`Transition page: ${transitionPageUrl(entry.slug)}`,
		'',
		`- Kind: presentation for \`TransitionSeries\` from \`@remotion/transitions\``,
		`- Function: \`${entry.name}()\``,
		'- Renderer: WebGL2 through HTML-in-canvas',
		`- Source: ${transitionFileUrl(entry.slug)}`,
		'',
		entry.description,
		'',
		`${entry.title} is not an Element. \`npx remotion elements use\` and the Browse Elements panel in Studio can't install it, because an Element is a layer on the timeline and a transition sits between two scenes. Copy the file into the project and edit the composition by hand.`,
		'',
		'## Install',
		'',
		`Run these in the root of the Remotion project. Upgrade to Remotion ${entry.minRemotionVersion} or later before installing ${entry.title}.`,
		'',
		fence('sh', [downloadCommand(entry.slug), packagesCommand(entry.packages)].join('\n')),
		'',
		`If the composition is not in \`src/\`, save \`${entry.slug}.tsx\` next to it instead. \`npx remotion add\` installs each package at the version that matches \`remotion\`.`,
		'',
		'## Add it between two scenes',
		'',
		'1. Find the two scenes and note their original start and end frames. For back-to-back scenes, move them into a `<TransitionSeries>` as `<TransitionSeries.Sequence>` elements in playback order, keeping their durations. Preserve the first scene’s start with a wrapping `<Sequence from={...}>` if it does not start at frame 0. If there is already a gap or overlap, do not just remove `from`: keep the existing timing or agree on which frames the new transition should replace.',
		`2. Put a \`<TransitionSeries.Transition>\` between them, with \`presentation={${entry.name}()}\` and \`timing={linearTiming({durationInFrames})}\`.`,
		'3. Both scenes play during the transition, so the series gets shorter by the length of the transition. Recheck the new start and end frames against the original timeline. Extend a scene if needed to keep later scenes or audio cues in place. Only shorten the composition if an earlier end is intended. Each scene must be at least as long as the transition.',
		'4. Set `premountFor` on the incoming scene, for example one second of frames. Otherwise the preview stalls on the first frame of the transition.',
		`5. To add the whoosh sound, pass \`sound: SKY_SHIFT_SOUND\`, imported from \`./${entry.slug}\`. ${entry.title} plays it itself, so don't add an \`<Audio>\` for it. If the composition plays music, pass the same file as \`audio\`, for example \`audio: staticFile('song.mp3')\`. Keep the existing \`<Audio>\`, because ${entry.title} reads the track but does not play it. If that \`<Audio>\` has \`trimBefore\`, pass the trim in seconds as \`audioOffsetInSeconds\`.`,
		'',
		fence('tsx', transitionUsage(entry.name, entry.slug)),
		'',
		'- Use `linearTiming`. The camera has its own easing, and a spring would ease it a second time.',
		'- 3 to 5 seconds works best, which is 90 to 150 frames at 30 fps. Below 2 seconds the zoom steps blur together.',
		`- Leave \`motionBlur\` off on the \`TransitionSeries.Transition\`. ${entry.title} blurs along its own camera path.`,
		'- The first frame matches the outgoing scene and the last frame matches the incoming scene, so neither cut jumps.',
		'',
		'## Check it',
		'',
		'Render one still from the middle of the transition. The frame should show the generated world, not either scene:',
		'',
		fence('sh', 'npx remotion still <composition-id> --frame=<middle-frame> --gl=angle'),
		'',
		'On a machine without a GPU, such as CI or a server, use `--gl=swangle --timeout=240000`. The live preview in Studio needs Chrome 149 or newer with Canvas Draw Element turned on at `chrome://flags/#canvas-draw-element`. Other browsers show a hard cut halfway through the transition, which is expected and does not affect renders.',
		'',
		readmeAfterIntro(readme),
		'',
		'## Before you render',
		'',
		entry.limitation,
		'',
		'If the transition renders blank or reports a WebGL error, add `--gl=angle` to the render command. If renders time out, raise `--timeout` or lower `detail` and `motionBlur`.',
		'',
	].join('\n');
}
