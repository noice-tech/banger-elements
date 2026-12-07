import {Audio} from '@remotion/media';
import {linearTiming, TransitionSeries} from '@remotion/transitions';
import React from 'react';
import {AbsoluteFill, Composition, registerRoot, staticFile} from 'remotion';
import {
	skyShift,
	type SkyShiftImage,
	type SkyShiftProps,
} from '../../../../packages/elements/src/elements/sky-shift/sky-shift';
import {Rooftop, Synthwave} from '../../../../packages/elements/dist/components';

const FPS = 30;
const HOLD = 30;
const JUMP = 120;
const TRACK = staticFile('audio/tracks/banger-demo-song.mp3');

const EARTH_RADIUS = 6378137;
const mercator = (longitude: number, latitude: number) => ({
	x: (EARTH_RADIUS * longitude * Math.PI) / 180,
	y: -EARTH_RADIUS * Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360)),
});

function swissimage(center: {x: number; y: number}, width: number): SkyShiftImage {
	const height = (width * 1350) / 2400;
	const bbox = [
		center.x - width / 2,
		-(center.y + height / 2),
		center.x + width / 2,
		-(center.y - height / 2),
	].map((value) => value.toFixed(1));
	return {
		src: `https://wms.geo.admin.ch/?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/jpeg&LAYERS=ch.swisstopo.swissimage&STYLES=&CRS=EPSG:3857&BBOX=${bbox.join(',')}&WIDTH=2400&HEIGHT=1350`,
		x: center.x - width / 2,
		y: center.y - height / 2,
		width,
		height,
	};
}

const JET_DEAU = mercator(6.15577, 46.20722);
const AIRPORT = mercator(6.10578, 46.23169);
const MIDPOINT = {x: (JET_DEAU.x + AIRPORT.x) / 2, y: (JET_DEAU.y + AIRPORT.y) / 2};
const GENEVA: readonly SkyShiftImage[] = [
	swissimage(JET_DEAU, 700),
	swissimage(JET_DEAU, 1800),
	swissimage(JET_DEAU, 4600),
	swissimage(MIDPOINT, 11500),
	swissimage(MIDPOINT, 28000),
	swissimage(AIRPORT, 4600),
	swissimage(AIRPORT, 1800),
	swissimage(AIRPORT, 700),
];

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
	readonly credit?: string;
};

const Demo: React.FC<DemoProps> = ({shift, cards, music, credit}) => (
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
		{credit ? (
			<AbsoluteFill
				style={{
					justifyContent: 'flex-end',
					alignItems: 'flex-end',
					padding: 18,
					color: 'white',
					fontFamily: 'sans-serif',
					fontSize: 18,
					textShadow: '0 1px 3px #000000b0',
				}}
			>
				{credit}
			</AbsoluteFill>
		) : null}
	</AbsoluteFill>
);

const DURATION = HOLD * 2 + JUMP;

const demos: readonly {id: string; props: DemoProps; portrait?: boolean}[] = [
	{id: 'SkyShift', props: {shift: {}}},
	{id: 'SkyShiftPortrait', props: {shift: {}}, portrait: true},
	{
		id: 'SkyShiftIslands',
		props: {shift: {environment: 'islands', seed: 4, clouds: 0.55, rotation: -40}},
	},
	{
		id: 'SkyShiftMountains',
		props: {shift: {environment: 'mountains', seed: 9, roughness: 0.8, clouds: 0.35}},
	},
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
	{
		id: 'SkyShiftTrafficDigital',
		props: {shift: {style: 'digital', traffic: 0.7, zoom: [19, 15.5], speed: 0.7}},
	},
	{
		id: 'SkyShiftGeneva',
		props: {shift: {images: GENEVA, rotation: 20, clouds: 0.3}, credit: '© swisstopo'},
	},
	{
		id: 'SkyShiftGenevaPortrait',
		props: {shift: {images: GENEVA, rotation: 20, clouds: 0.3}, credit: '© swisstopo'},
		portrait: true,
	},
	{id: 'SkyShiftCards', props: {shift: {}, cards: true}},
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
