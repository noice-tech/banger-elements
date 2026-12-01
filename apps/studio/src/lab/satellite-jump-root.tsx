import React from 'react';
import {AbsoluteFill, Composition, registerRoot, Sequence, staticFile} from 'remotion';
import {SatelliteJump} from '../../../../packages/elements/src/elements/satellite-jump/satellite-jump';
import {Rooftop, Synthwave} from '../../../../packages/elements/dist/components';

const FPS = 30;
const SCENE = 45;
const JUMP = 120;
const B_STARTS_AT = 96;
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

const JumpDemo: React.FC<React.ComponentProps<typeof SatelliteJump>> = (props) => (
	<AbsoluteFill style={{backgroundColor: 'black'}}>
		<Sequence durationInFrames={SCENE}>
			<SceneA />
		</Sequence>
		<SatelliteJump
			{...props}
			from={SCENE}
			durationInFrames={JUMP}
			fromScene={
				<Sequence from={-SCENE}>
					<SceneA />
				</Sequence>
			}
			toScene={
				<Sequence from={B_STARTS_AT}>
					<SceneB />
				</Sequence>
			}
		/>
		<Sequence from={SCENE + JUMP} durationInFrames={SCENE}>
			<Sequence from={B_STARTS_AT - JUMP}>
				<SceneB />
			</Sequence>
		</Sequence>
	</AbsoluteFill>
);

const OverlayDemo: React.FC = () => (
	<AbsoluteFill style={{backgroundColor: 'black'}}>
		<Sequence durationInFrames={SCENE + JUMP / 2}>
			<SceneA />
		</Sequence>
		<Sequence from={SCENE + JUMP / 2}>
			<SceneB />
		</Sequence>
		<SatelliteJump from={SCENE} durationInFrames={JUMP} />
	</AbsoluteFill>
);

registerRoot(() => (
	<>
		<Composition
			id="SatelliteJump"
			component={JumpDemo}
			width={1920}
			height={1080}
			fps={FPS}
			durationInFrames={SCENE * 2 + JUMP}
		/>
		<Composition
			id="SatelliteJumpPortrait"
			component={JumpDemo}
			width={1080}
			height={1920}
			fps={FPS}
			durationInFrames={SCENE * 2 + JUMP}
		/>
		<Composition
			id="SatelliteJumpOverlay"
			component={OverlayDemo}
			width={1920}
			height={1080}
			fps={FPS}
			durationInFrames={SCENE * 2 + JUMP}
		/>
		<Composition
			id="SatelliteJumpSmooth"
			component={JumpDemo}
			width={1920}
			height={1080}
			fps={FPS}
			durationInFrames={SCENE * 2 + JUMP}
			defaultProps={{steps: 0}}
		/>
	</>
));
