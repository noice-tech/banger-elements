import {Audio} from '@remotion/media';
import {linearTiming, TransitionSeries} from '@remotion/transitions';
import React from 'react';
import {AbsoluteFill, Composition, registerRoot, staticFile} from 'remotion';
import {
	skyShift,
	type SkyShiftProps,
} from '../../../../packages/elements/src/elements/sky-shift/sky-shift';
import {Rooftop, Synthwave} from '../../../../packages/elements/dist/components';

const FPS = 30;
const HOLD = 30;
const JUMP = 120;
const TRACK = staticFile('audio/tracks/banger-demo-song.mp3');

const SceneA: React.FC = () => (
	<AbsoluteFill style={{backgroundColor: 'black'}}>
		<Synthwave
			audioSrc={TRACK}
			playAudio={false}
			startColor="#ff2d87"
			endColor="#7c3aed"
			sphereColor="#ffd166"
		/>
	</AbsoluteFill>
);

const SceneB: React.FC = () => (
	<AbsoluteFill style={{backgroundColor: 'black'}}>
		<Rooftop
			audioSrc={TRACK}
			playAudio={false}
			skyColor="#0b0614"
			buildingColor="#1e1030"
			streetColor="#120a1c"
			lightColor="#ffb25c"
		/>
	</AbsoluteFill>
);

const Card: React.FC<{readonly label: string; readonly from: string; readonly to: string}> = ({
	label,
	from,
	to,
}) => (
	<AbsoluteFill
		style={{
			background: `linear-gradient(135deg, ${from}, ${to})`,
			alignItems: 'center',
			justifyContent: 'center',
			color: 'white',
			fontFamily: 'sans-serif',
			fontSize: 220,
			fontWeight: 900,
		}}
	>
		{label}
	</AbsoluteFill>
);

type DemoProps = {
	readonly shift: SkyShiftProps;
	readonly cards?: boolean;
	readonly music?: boolean;
};

const Demo: React.FC<DemoProps> = ({shift, cards, music}) => (
	<AbsoluteFill style={{backgroundColor: 'black'}}>
		<TransitionSeries>
			<TransitionSeries.Sequence durationInFrames={HOLD + JUMP}>
				{cards ? <Card label="A" from="#ff2d87" to="#7c3aed" /> : <SceneA />}
			</TransitionSeries.Sequence>
			<TransitionSeries.Transition
				presentation={skyShift(shift)}
				timing={linearTiming({durationInFrames: JUMP})}
			/>
			<TransitionSeries.Sequence durationInFrames={JUMP + HOLD}>
				{cards ? <Card label="B" from="#0ea5e9" to="#10b981" /> : <SceneB />}
			</TransitionSeries.Sequence>
		</TransitionSeries>
		{music ? <Audio src={TRACK} /> : null}
	</AbsoluteFill>
);

const DURATION = HOLD * 2 + JUMP;

const demos: readonly {id: string; props: DemoProps; portrait?: boolean}[] = [
	{id: 'SkyShift', props: {shift: {}}},
	{id: 'SkyShiftPortrait', props: {shift: {}}, portrait: true},
	{
		id: 'SkyShiftDigital',
		props: {
			shift: {style: 'digital', seed: 3, audio: TRACK, reactivity: 1.4},
			music: true,
		},
	},
	{
		id: 'SkyShiftTraffic',
		props: {shift: {environment: 'city', traffic: 0.7, zoom: [19, 15.5], speed: 0.7}},
	},
];

registerRoot(() => (
	<>
		{demos.map(({id, props, portrait}) => (
			<Composition
				key={id}
				id={id}
				component={Demo}
				width={portrait ? 1080 : 1920}
				height={portrait ? 1920 : 1080}
				fps={FPS}
				durationInFrames={DURATION}
				defaultProps={props}
			/>
		))}
	</>
));
