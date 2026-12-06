import {Player, type PlayerRef} from '@remotion/player';
import {useEffect, useMemo, useRef, useState, type SyntheticEvent} from 'react';
import {createPortal} from 'react-dom';
import {getHtmlInCanvasUnsupportedMessage, HtmlInCanvas} from 'remotion';
import {worldJumpColors} from '../../../../../packages/elements/src/elements/world-jump/world-jump';
import {highlightCode} from '../highlight';
import {RecordedClip} from '../site/RecordedClip';
import type {PreviewValue} from '../preview-config';
import {ControlField} from '../preview/ControlField';
import {usePlayerReady} from '../preview/player';
import {
	DEMO_FPS,
	DEMO_HEIGHT,
	DEMO_TRACK,
	DEMO_WIDTH,
	GENEVA,
	WorldJumpDemo,
	demoDurationInFrames,
	holdFrames,
} from './world-jump-demo';
import {
	COLOR_KEYS,
	CONTROLS,
	DEFAULT_SETTINGS,
	PRESETS,
	TERRAIN_CONTROLS,
	activePreset,
	colorControls,
	configuredCode,
	presetSettings,
	toJumpProps,
	type Settings,
	type Tab,
} from './world-jump-settings';

const TABS: readonly {readonly id: Tab; readonly label: string}[] = [
	{id: 'look', label: 'Look'},
	{id: 'camera', label: 'Camera'},
	{id: 'audio', label: 'Audio'},
	{id: 'more', label: 'More'},
];

const isPictureClick = (event: SyntheticEvent) =>
	!(event.target as Element).closest('button, a, input, [role="slider"]');

function tabKeyTarget(key: string, index: number, count: number) {
	if (key === 'ArrowRight') return (index + 1) % count;
	if (key === 'ArrowLeft') return (index + count - 1) % count;
	if (key === 'Home') return 0;
	if (key === 'End') return count - 1;
	return -1;
}

function Controls({
	settings,
	setSettings,
	supported,
}: {
	settings: Settings;
	setSettings: (update: (current: Settings) => Settings) => void;
	supported: boolean;
}) {
	const [tab, setTab] = useState<Tab>('look');
	const [copyMessage, setCopyMessage] = useState('');
	const defaultColors = worldJumpColors(
		settings.style === 'digital' ? 'digital' : 'satellite',
		settings.environment as 'coast' | 'islands' | 'mountains' | 'city',
	);
	const code = configuredCode(settings, defaultColors, DEMO_FPS, holdFrames);
	useEffect(() => setCopyMessage(''), [code]);
	const update = (key: string, value: PreviewValue) =>
		setSettings((current) => ({...current, [key]: value}));
	const field = (control: (typeof TERRAIN_CONTROLS)[number]) => (
		<ControlField
			key={control.key}
			control={control}
			value={settings[control.key] ?? DEFAULT_SETTINGS[control.key]!}
			update={(value) => update(control.key, value)}
			disabled={control.key === 'reactivity' && !settings.react}
		/>
	);
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(code);
			setCopyMessage('Copied. Paste it inside your composition.');
		} catch {
			setCopyMessage('Clipboard unavailable. Select and copy the code below.');
		}
	};
	const preset = activePreset(settings);

	return (
		<section className="preview-controls" aria-label="World Jump preview controls">
			<div className="controls-heading">
				<div>
					<strong>Preview settings</strong>
					<span>{supported ? 'Changes apply live.' : 'Changes update the code below.'}</span>
				</div>
				<button type="button" onClick={() => setSettings(() => DEFAULT_SETTINGS)}>
					Reset
				</button>
			</div>
			<label className="preset-picker">
				<span>Starting point</span>
				<select
					aria-label="Preview preset"
					value={preset}
					onChange={(event) => setSettings(() => presetSettings(Number(event.target.value)))}
				>
					<option value={-1} disabled>
						Custom look
					</option>
					{PRESETS.map(({label}, index) => (
						<option key={label} value={index}>
							{label}
						</option>
					))}
				</select>
			</label>
			<div
				className="inspector-tabs"
				data-tabs={TABS.length}
				role="tablist"
				aria-label="Preview settings"
			>
				{TABS.map(({id, label}, index) => (
					<button
						key={id}
						type="button"
						role="tab"
						id={`world-jump-tab-${id}`}
						aria-selected={tab === id}
						aria-controls={`world-jump-panel-${id}`}
						tabIndex={tab === id ? 0 : -1}
						onClick={() => setTab(id)}
						onKeyDown={(event) => {
							const next = tabKeyTarget(event.key, index, TABS.length);
							if (next < 0) return;
							event.preventDefault();
							setTab(TABS[next]!.id);
							document.getElementById(`world-jump-tab-${TABS[next]!.id}`)?.focus();
						}}
					>
						{label}
					</button>
				))}
			</div>
			{(['look', 'camera', 'audio'] as const).map((id) => (
				<div
					key={id}
					role="tabpanel"
					id={`world-jump-panel-${id}`}
					aria-labelledby={`world-jump-tab-${id}`}
					hidden={tab !== id}
					tabIndex={0}
				>
					<div className="visual-controls">{CONTROLS[id].map(field)}</div>
					{id === 'look' && settings.imagery === 'geneva' ? (
						<p className="control-note">
							Loads 8 aerial photos from the swisstopo map service, so the first play can take a few
							seconds. Imagery © swisstopo.
						</p>
					) : null}
					{id === 'camera' ? (
						<p className="control-note">
							Zoom works like map zoom levels. 16 is the default ground view, and each step lower
							shows twice as much. Zoom till sets the top of the climb, which is always at least one
							step above zoom from. A high zoom till with a long distance makes a low, fast pass
							between the ends. Speed sets how fast each move happens, and the duration stays the
							same. Scene to world sets how long the scene takes to give way to the world, and the
							landing takes the same time.
						</p>
					) : null}
					{id === 'audio' ? (
						<p className="control-note">
							The demo plays the Banger Elements demo song. In your project, pass the URL of the
							track you play under the composition.
						</p>
					) : null}
				</div>
			))}
			<div
				role="tabpanel"
				id="world-jump-panel-more"
				aria-labelledby="world-jump-tab-more"
				hidden={tab !== 'more'}
				tabIndex={0}
			>
				<p className="inspector-section-label">TERRAIN</p>
				<div className="visual-controls">{TERRAIN_CONTROLS.map(field)}</div>
				<p className="inspector-section-label">COLORS</p>
				<div className="visual-controls">
					{colorControls(settings).map((control, index) => (
						<ControlField
							key={control.key}
							control={control}
							value={settings[control.key] ?? defaultColors[index]!}
							automatic={settings[control.key] === undefined}
							reset={() =>
								setSettings((current) => {
									const next = {...current};
									delete next[control.key];
									return next;
								})
							}
							update={(value) => update(control.key, value)}
						/>
					))}
				</div>
				{COLOR_KEYS.some((key) => settings[key] !== undefined) ? null : (
					<p className="control-note">
						Colors follow the style and environment until you pick one.
					</p>
				)}
			</div>
			<details className="configuration-export" open={!supported}>
				<summary>Use these settings in code</summary>
				<button type="button" className="button" onClick={copy}>
					Copy code
				</button>
				<p className="control-note" role="status">
					{copyMessage}
				</p>
				<pre tabIndex={0} aria-label="Configured code">
					<code dangerouslySetInnerHTML={{__html: highlightCode(code)}} />
				</pre>
			</details>
		</section>
	);
}

export default function TransitionPreview({controlsTargetId}: {controlsTargetId: string}) {
	const playerRef = useRef<PlayerRef>(null);
	const [supported] = useState(() => HtmlInCanvas.isSupported());
	const ready = usePlayerReady(playerRef, 'world-jump', supported);
	const [touchOnly] = useState(() => window.matchMedia('(hover: none)').matches);
	const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
	const seconds = Number(settings.seconds);
	const inputProps = useMemo(
		() => ({
			jump: toJumpProps(
				settings,
				worldJumpColors(
					settings.style === 'digital' ? 'digital' : 'satellite',
					settings.environment as 'coast' | 'islands' | 'mountains' | 'city',
				),
				{audio: DEMO_TRACK, images: GENEVA},
			),
			seconds,
			cards: settings.scenes === 'cards',
			playAudio: Boolean(settings.playAudio),
			credit: settings.imagery === 'geneva' ? '© swisstopo' : '',
		}),
		[settings, seconds],
	);
	const controlsTarget = document.getElementById(controlsTargetId);

	return (
		<div className="preview-block not-content">
			{supported ? (
				<div
					className="preview-stage"
					data-ready={ready}
					onClick={(event) => {
						const target = event.target as Element;
						if (target.closest('.__remotion-player') && isPictureClick(event))
							playerRef.current?.toggle(event);
					}}
				>
					<Player
						ref={playerRef}
						className="preview-player"
						component={WorldJumpDemo}
						inputProps={inputProps}
						compositionWidth={DEMO_WIDTH}
						compositionHeight={DEMO_HEIGHT}
						fps={DEMO_FPS}
						durationInFrames={demoDurationInFrames(seconds)}
						initialFrame={0}
						controls
						loop
						alwaysShowControls={touchOnly}
						clickToPlay={false}
						// EXTERNAL: with this on, Remotion focuses the play button on every play or pause.
						spaceKeyToPlayOrPause={false}
						style={{width: '100%', aspectRatio: '16 / 9'}}
						errorFallback={({error}) => (
							<p role="alert">
								Preview unavailable: {error.message}. World Jump needs WebGL2 and graphics
								acceleration.
							</p>
						)}
					/>
				</div>
			) : (
				<RecordedClip
					slug="world-jump"
					note={`${getHtmlInCanvasUnsupportedMessage()} Until then, this is a recording of the default settings.`}
				/>
			)}
			{controlsTarget
				? createPortal(
						<Controls settings={settings} setSettings={setSettings} supported={supported} />,
						controlsTarget,
					)
				: null}
		</div>
	);
}
