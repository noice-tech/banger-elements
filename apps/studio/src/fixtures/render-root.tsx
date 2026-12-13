import {Composition, registerRoot} from 'remotion';
import {Root} from '../root';
import {FisheyePreview} from '../../../site/src/components/preview/fisheye';
import {VhsPreview} from '../../../site/src/components/preview/vhs';
import {WetGlassPreview} from '../../../site/src/components/preview/wet-glass';
import {Reel} from '../../../site/src/components/reel/reel';
import {REEL_FPS, REEL_FRAMES} from '../../../site/src/components/reel/scenes';
import {SceneVideo} from '../../../site/src/components/scenes/scene-video';
import {sceneFrames, SCENE_FPS, sceneTimings} from '../../../site/src/components/scenes/timing';
import {WrapDemo} from '../../../site/src/components/wrap/wrap-demo';
import {
	WRAP_FPS,
	WRAP_FRAMES,
	WRAP_HEIGHT,
	WRAP_WIDTH,
	wrapDemos,
} from '../../../site/src/components/wrap/demos';
import {withSiteFonts} from './site-fonts';

const SiteScene = withSiteFonts(SceneVideo);
const SiteWrap = withSiteFonts(WrapDemo);

registerRoot(() => (
	<>
		<Root />
		<Composition
			id="WetGlass"
			component={WetGlassPreview}
			durationInFrames={960}
			fps={60}
			width={1280}
			height={720}
		/>
		<Composition
			id="Vhs"
			component={VhsPreview}
			durationInFrames={960}
			fps={60}
			width={1280}
			height={720}
		/>
		<Composition
			id="Reel"
			component={Reel}
			durationInFrames={REEL_FRAMES}
			fps={REEL_FPS}
			width={1280}
			height={720}
		/>
		{wrapDemos.map((demo) => (
			<Composition
				key={demo.slug}
				id={`Wrap-${demo.slug}`}
				component={SiteWrap}
				durationInFrames={WRAP_FRAMES}
				fps={WRAP_FPS}
				width={WRAP_WIDTH}
				height={WRAP_HEIGHT * 2}
				defaultProps={{slug: demo.slug}}
			/>
		))}
		{sceneTimings.map((timing) => (
			<Composition
				key={timing.id}
				id={timing.component}
				component={SiteScene}
				durationInFrames={sceneFrames(timing)}
				fps={SCENE_FPS}
				width={1280}
				height={720}
				defaultProps={{id: timing.id}}
			/>
		))}
		<Composition
			id="Fisheye"
			component={FisheyePreview}
			durationInFrames={960}
			fps={60}
			width={1280}
			height={720}
		/>
	</>
));
