import {AbsoluteFill, Composition} from 'remotion';
import {
	AudioParticles,
	Basic as BasicElement,
	Circle,
	City,
	Downfall,
	Eye,
	Ferrofluid,
	Flowers,
	Fractals,
	Halo,
	Hyperloop,
	Kaleidoscope,
	Moon,
	Mushrooms,
	Oscilloscope,
	Pulsar,
	Rail,
	Rain,
	Space,
	Spectre,
	Synthwave,
	Trip,
	Waveform,
	Pulse,
	Rooftop,
	Cathedral,
	Liquid,
	Chrome,
	Neuron,
	Matrix,
	WetGlass,
} from '../../../packages/elements/dist/components';
import {compositions} from './fixtures/compositions';
import {galleryLook as look} from '../../site/src/components/preview/gallery-look';

const components = {
	Ferrofluid,
	FerrofluidPreview: () => (
		<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
			<Ferrofluid width={1280 * 1.44} height={720 * 1.44} style={{flex: 'none'}} />
		</AbsoluteFill>
	),
	FerrofluidFluid: () => <Ferrofluid fluidity={0.8} mappingMode="voronoi" quality="high" />,
	Waveform: () => <Waveform {...look.waveform} />,
	WaveformFrequency: () => <Waveform colorMode="frequency" />,
	WaveformHighResolution: () => <Waveform resolution={16} />,
	WetGlassBypass: () => (
		<WetGlass amount={0}>
			<div style={{color: 'white', fontSize: 100}}>BYPASS</div>
		</WetGlass>
	),
	WetGlassTransparent: () => (
		<WetGlass>
			<div
				style={{
					position: 'absolute',
					left: 400,
					top: 150,
					width: 400,
					height: 400,
					borderRadius: '50%',
					background: '#00ffff80',
				}}
			/>
		</WetGlass>
	),
	Pulse: () => <Pulse {...look.pulse} />,
	Rooftop: () => <Rooftop {...look.rooftop} />,
	Cathedral: () => <Cathedral {...look.cathedral} />,
	Liquid: () => <Liquid {...look.liquid} />,
	Chrome: () => <Chrome {...look.chrome} />,
	Neuron: () => <Neuron {...look.neuron} />,
	Matrix: () => <Matrix {...look.matrix} />,
	Spectre: () => <Spectre {...look.spectre} />,
	SpectreSegmented: () => <Spectre spectreVariant="segmented" />,
	Oscilloscope: () => <Oscilloscope {...look.oscilloscope} />,
	OscilloscopeSingleCycle: () => <Oscilloscope displayMode="single-cycle" />,
	OscilloscopeFree: () => <Oscilloscope displayMode="free" timeSpanMs={100} />,
	Pulsar: () => <Pulsar {...look.pulsar} />,
	Circle: () => <Circle {...look.circle} />,
	CircleGlow: () => <Circle circleVariant="glow-ring" />,
	CircleWaveform: () => <Circle circleVariant="waveform-ring" />,
	CircleDotted: () => <Circle circleVariant="dotted-ring" count={48} lineWidth={1} />,
	Halo: () => <Halo {...look.halo} />,
	AudioParticles: () => <AudioParticles {...look['audio-particles']} />,
	HaloAndParticles: () => (
		<AbsoluteFill style={{backgroundColor: '#080a10'}}>
			<AbsoluteFill>
				<Halo />
			</AbsoluteFill>
			<AbsoluteFill>
				<AudioParticles
					playAudio={false}
					width={1280}
					height={720}
					maskHalo
					radius={0.12}
					inputGainDb={0}
					intensity={1}
				/>
			</AbsoluteFill>
		</AbsoluteFill>
	),
	Fractals: () => <Fractals {...look.fractals} />,
	Hyperloop: () => <Hyperloop {...look.hyperloop} />,
	Downfall: () => <Downfall {...look.downfall} />,
	Rail: () => <Rail {...look.rail} />,
	Rain: () => <Rain {...look.rain} />,
	Kaleidoscope: () => <Kaleidoscope {...look.kaleidoscope} />,
	Eye: () => <Eye {...look.eye} />,
	Flowers: () => <Flowers {...look.flowers} />,
	Moon: () => <Moon {...look.moon} />,
	City: () => <City {...look.city} />,
	Basic: () => <BasicElement {...look.basic} />,
	Space: () => <Space {...look.space} />,
	Synthwave: () => <Synthwave {...look.synthwave} />,
	Mushrooms: () => <Mushrooms {...look.mushrooms} />,
	Trip: () => <Trip {...look.trip} />,
	TripCustom: () => (
		<Trip
			baseColor="#00d9ff"
			intensifyColor="#ff8533"
			pattern={1.2}
			thickness={0.6}
			intensity={18}
			bpm={90}
			timeOffsetInSeconds={3}
		/>
	),
	TripVertical: Trip,
	TripAndCircle: () => (
		<AbsoluteFill>
			<AbsoluteFill>
				<Trip />
			</AbsoluteFill>
			<AbsoluteFill>
				<Circle playAudio={false} circleVariant="glow-ring" />
			</AbsoluteFill>
		</AbsoluteFill>
	),
};

const standaloneCompositions = compositions.filter(
	(composition): composition is (typeof compositions)[number] & {id: keyof typeof components} =>
		composition.id in components,
);

export const Root = () => (
	<>
		{standaloneCompositions.map((composition) => (
			<Composition
				key={composition.id}
				id={composition.id}
				component={components[composition.id]}
				width={'width' in composition ? composition.width : 1280}
				height={'height' in composition ? composition.height : 720}
				fps={60}
				durationInFrames={960}
			/>
		))}
	</>
);
