import {Audio} from '@remotion/media';
import {linearTiming, TransitionSeries} from '@remotion/transitions';
import {AbsoluteFill} from 'remotion';
import {Rooftop, Synthwave} from '../../../../../packages/elements/dist/components';
import {
	worldJump,
	type WorldJumpImage,
	type WorldJumpProps,
} from '../../../../../packages/elements/src/elements/world-jump/world-jump';

export const DEMO_FPS = 30;
export const DEMO_WIDTH = 1280;
export const DEMO_HEIGHT = 720;
const HOLD_SECONDS = 1;
export const DEMO_TRACK = '/audio/tracks/banger-demo-song.mp3';
const TRACK_START_SECONDS = 10;

export const holdFrames = HOLD_SECONDS * DEMO_FPS;
const jumpFrames = (seconds: number) => Math.round(seconds * DEMO_FPS);
export const demoDurationInFrames = (seconds: number) => jumpFrames(seconds) + holdFrames * 2;

const EARTH_RADIUS = 6378137;
const mercator = (longitude: number, latitude: number) => ({
	x: (EARTH_RADIUS * longitude * Math.PI) / 180,
	y: -EARTH_RADIUS * Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360)),
});

function swissimage(center: {x: number; y: number}, width: number): WorldJumpImage {
	const height = (width * DEMO_HEIGHT) / DEMO_WIDTH;
	const bbox = [
		center.x - width / 2,
		-(center.y + height / 2),
		center.x + width / 2,
		-(center.y - height / 2),
	].map((value) => value.toFixed(1));
	return {
		src: `https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/jpeg&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:3857&BBOX=${bbox.join(',')}&WIDTH=${DEMO_WIDTH}&HEIGHT=${DEMO_HEIGHT}`,
		x: center.x - width / 2,
		y: center.y - height / 2,
		width,
		height,
	};
}

const JET_DEAU = mercator(6.15577, 46.20722);
const AIRPORT = mercator(6.10578, 46.23169);
const MIDPOINT = {x: (JET_DEAU.x + AIRPORT.x) / 2, y: (JET_DEAU.y + AIRPORT.y) / 2};

export const GENEVA: readonly WorldJumpImage[] = [
	swissimage(JET_DEAU, 700),
	swissimage(JET_DEAU, 1800),
	swissimage(JET_DEAU, 4600),
	swissimage(MIDPOINT, 11500),
	swissimage(MIDPOINT, 28000),
	swissimage(AIRPORT, 4600),
	swissimage(AIRPORT, 1800),
	swissimage(AIRPORT, 700),
];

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

const SceneA = ({cards}: {cards: boolean}) =>
	cards ? (
		<Card label="A" from="#ff2d87" to="#7c3aed" />
	) : (
		<AbsoluteFill style={{backgroundColor: 'black'}}>
			<Synthwave
				audioSrc={DEMO_TRACK}
				audioOffsetInSeconds={TRACK_START_SECONDS}
				playAudio={false}
				startColor="#ff2d87"
				endColor="#7c3aed"
				sphereColor="#ffd166"
			/>
		</AbsoluteFill>
	);

const SceneB = ({cards}: {cards: boolean}) =>
	cards ? (
		<Card label="B" from="#0ea5e9" to="#10b981" />
	) : (
		<AbsoluteFill style={{backgroundColor: 'black'}}>
			<Rooftop
				audioSrc={DEMO_TRACK}
				audioOffsetInSeconds={TRACK_START_SECONDS}
				playAudio={false}
				skyColor="#0b0614"
				buildingColor="#1e1030"
				streetColor="#120a1c"
				lightColor="#ffb25c"
			/>
		</AbsoluteFill>
	);

export type WorldJumpDemoProps = {
	readonly jump: WorldJumpProps;
	readonly seconds: number;
	readonly cards: boolean;
	readonly playAudio: boolean;
	readonly credit: string;
};

export const WorldJumpDemo = ({jump, seconds, cards, playAudio, credit}: WorldJumpDemoProps) => {
	const presentation = worldJump(
		jump.audio ? {...jump, audioOffsetInSeconds: TRACK_START_SECONDS} : jump,
	);
	return (
		<AbsoluteFill style={{backgroundColor: 'black'}}>
			<TransitionSeries>
				<TransitionSeries.Sequence durationInFrames={holdFrames + jumpFrames(seconds)}>
					<SceneA cards={cards} />
				</TransitionSeries.Sequence>
				<TransitionSeries.Transition
					presentation={presentation}
					timing={linearTiming({durationInFrames: jumpFrames(seconds)})}
				/>
				<TransitionSeries.Sequence
					durationInFrames={jumpFrames(seconds) + holdFrames}
					premountFor={holdFrames}
				>
					<SceneB cards={cards} />
				</TransitionSeries.Sequence>
			</TransitionSeries>
			{playAudio ? <Audio src={DEMO_TRACK} trimBefore={TRACK_START_SECONDS * DEMO_FPS} /> : null}
			{credit ? (
				<AbsoluteFill
					style={{
						justifyContent: 'flex-end',
						alignItems: 'flex-end',
						padding: 14,
						color: 'white',
						fontFamily: 'sans-serif',
						fontSize: 14,
						textShadow: '0 1px 3px #000000b0',
					}}
				>
					{credit}
				</AbsoluteFill>
			) : null}
		</AbsoluteFill>
	);
};
