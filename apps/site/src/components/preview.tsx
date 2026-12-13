import {useEffect, useMemo, useRef, useState, type SyntheticEvent} from 'react';
import {Player, type PlayerRef} from '@remotion/player';
import {createPortal} from 'react-dom';
import StudioActions from './studio-actions';
import {examples, playbackAudio, type PreviewKind} from './preview/examples';
import {DEMO_DROP_SECONDS} from './scenes/timing';
import {PreviewRenderer, PREVIEW_WIDTH, PREVIEW_HEIGHT} from './preview/preview-renderer';
import {PreviewControls} from './preview/preview-controls';
import {usePreviewAudio, usePreviewImage} from './preview/use-preview-assets';
import {imageInputs} from './preview-config';
import type {PreviewProps} from './preview/types';
import {previewDurationInSeconds, usePlayerReady} from './preview/player';
import {stage, stagePlayer} from './preview/styles';

export type {PreviewKind} from './preview/examples';

const isPictureClick = (event: SyntheticEvent) =>
	!(event.target as Element).closest('button, a, input, [role="slider"]');

export default function Preview({
	slug,
	hints,
	editable = false,
	controlsTargetId,
	installTargetId,
	remotionNew,
}: {
	slug: PreviewKind;
	hints?: Record<string, string>;
	editable?: boolean;
	controlsTargetId?: string;
	installTargetId?: string;
	remotionNew?: boolean;
}) {
	const selected = slug;
	const playerRef = useRef<PlayerRef>(null);
	const ready = usePlayerReady(playerRef, selected);
	const example = examples[selected];
	const durationInSeconds = previewDurationInSeconds(selected);
	const initialProps = useMemo<PreviewProps>(
		() => ({
			...example.props,
			audioOffsetInSeconds: DEMO_DROP_SECONDS,
			width: example.width,
			height: example.height,
		}),
		[example],
	);
	// EXTERNAL: Remotion fades controls in on hover; on touch the first tap only revealed them.
	const [touchOnly] = useState(() => window.matchMedia('(hover: none)').matches);
	const [customProps, setCustomProps] = useState<PreviewProps>(initialProps);
	const audio = usePreviewAudio();
	const image = usePreviewImage();
	const {imageFile, setImageFile, localImage} = image;
	const imageProp = imageInputs[selected]?.prop;
	const {audioUrl, localAudio} = audio;

	useEffect(() => {
		setCustomProps(initialProps);
		setImageFile(null);
	}, [initialProps, setImageFile]);

	const inputProps = useMemo<PreviewProps>(
		() => ({
			...customProps,
			...(imageProp && localImage ? {[imageProp]: localImage.url} : {}),
			audioSrc: localAudio?.url ?? audioUrl,
			audioOffsetInSeconds: Number(customProps.audioOffsetInSeconds ?? 0),
			playAudio: true,
		}),
		[audioUrl, customProps, localAudio, imageProp, localImage],
	);
	const reset = () => {
		audio.resetAudio();
		setImageFile(null);
		setCustomProps(initialProps);
	};
	const controlsTarget =
		controlsTargetId && typeof document !== 'undefined'
			? document.getElementById(controlsTargetId)
			: null;

	const installTarget =
		installTargetId && typeof document !== 'undefined'
			? document.getElementById(installTargetId)
			: null;

	return (
		<div>
			{installTarget
				? createPortal(
						<StudioActions
							slug={selected}
							previewProps={inputProps}
							assetPending={Boolean(imageFile)}
							remotionNew={remotionNew}
						/>,
						installTarget,
					)
				: null}
			<div
				className={stage}
				data-preview
				data-ready={ready}
				onClick={(event) => {
					const target = event.target as Element;
					if (target.closest('.__remotion-player') && isPictureClick(event))
						playerRef.current?.toggle(event);
				}}
			>
				<Player
					ref={playerRef}
					className={stagePlayer}
					key={selected}
					component={PreviewRenderer}
					inputProps={{
						...inputProps,
						audioSrc: playbackAudio(String(inputProps.audioSrc)),
						previewKind: selected,
					}}
					compositionWidth={PREVIEW_WIDTH}
					compositionHeight={PREVIEW_HEIGHT}
					fps={60}
					durationInFrames={durationInSeconds * 60}
					initialFrame={0}
					controls
					alwaysShowControls={touchOnly}
					clickToPlay={false}
					// EXTERNAL: with this on, Remotion focuses the play button on every play or pause.
					spaceKeyToPlayOrPause={false}
					style={{width: '100%', aspectRatio: '16 / 9'}}
					errorFallback={({error}) => (
						<p className="m-0" role="alert">
							Preview unavailable: {error.message}. WebGL2 Elements need graphics acceleration; no
							alternate renderer is substituted.
						</p>
					)}
				/>
			</div>
			{editable && controlsTarget
				? createPortal(
						<PreviewControls
							slug={selected}
							hints={hints}
							customProps={customProps}
							setCustomProps={setCustomProps}
							reset={reset}
							audio={audio}
							image={image}
						/>,
						controlsTarget,
					)
				: null}
		</div>
	);
}
