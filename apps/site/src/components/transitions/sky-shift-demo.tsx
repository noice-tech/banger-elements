import {Audio} from '@remotion/media';
import {linearTiming, TransitionSeries} from '@remotion/transitions';
import {AbsoluteFill} from 'remotion';
import {
	skyShift,
	type SkyShiftProps,
} from '../../../../../packages/elements/src/elements/sky-shift/sky-shift';

export const DEMO_FPS = 30;
export const DEMO_WIDTH = 1280;
export const DEMO_HEIGHT = 720;
const HOLD_SECONDS = 1;
export const DEMO_TRACK = '/audio/tracks/banger-demo-song.mp3';
const TRACK_START_SECONDS = 10;

export const holdFrames = HOLD_SECONDS * DEMO_FPS;
const transitionFrames = (seconds: number) => Math.round(seconds * DEMO_FPS);
export const demoDurationInFrames = (seconds: number) => transitionFrames(seconds) + holdFrames * 2;

const Card = ({label, from, to}: {label: string; from: string; to: string}) => (
	<AbsoluteFill
		style={{
			background: `linear-gradient(135deg, ${from}, ${to})`,
			alignItems: 'center',
			justifyContent: 'center',
			color: 'white',
			fontFamily: 'sans-serif',
			fontSize: 150,
			fontWeight: 900,
		}}
	>
		{label}
	</AbsoluteFill>
);

export type SkyShiftDemoProps = {
	readonly shift: SkyShiftProps;
	readonly seconds: number;
	readonly playAudio: boolean;
};

export const SkyShiftDemo = ({shift, seconds, playAudio}: SkyShiftDemoProps) => {
	const presentation = skyShift(
		shift.audio ? {...shift, audioOffsetInSeconds: TRACK_START_SECONDS} : shift,
	);
	return (
		<AbsoluteFill style={{backgroundColor: 'black'}}>
			<TransitionSeries>
				<TransitionSeries.Sequence durationInFrames={holdFrames + transitionFrames(seconds)}>
					<Card label="A" from="#ff2d87" to="#7c3aed" />
				</TransitionSeries.Sequence>
				<TransitionSeries.Transition
					presentation={presentation}
					timing={linearTiming({durationInFrames: transitionFrames(seconds)})}
				/>
				<TransitionSeries.Sequence
					durationInFrames={transitionFrames(seconds) + holdFrames}
					premountFor={holdFrames}
				>
					<Card label="B" from="#0ea5e9" to="#10b981" />
				</TransitionSeries.Sequence>
			</TransitionSeries>
			{playAudio ? <Audio src={DEMO_TRACK} trimBefore={TRACK_START_SECONDS * DEMO_FPS} /> : null}
		</AbsoluteFill>
	);
};
