import {Player, type PlayerRef} from '@remotion/player';
import {useEffect, useMemo, useRef, useState, type SyntheticEvent} from 'react';
import {createPortal} from 'react-dom';
import {getHtmlInCanvasUnsupportedMessage, HtmlInCanvas} from 'remotion';
import {skyShiftColors} from '../../../../../packages/elements/src/elements/sky-shift/sky-shift';
import {agentPrompt} from '../../data/transition-guide';
import {highlightCode} from '../highlight';
import {RecordedClip} from '../site/recorded-clip';
import type {PreviewValue} from '../preview-config';
import {ControlField} from '../preview/control-field';
import {usePlayerReady} from '../preview/player';
import {
	advanced,
	advancedSummary,
	exportCode,
	exportSection,
	exportSummary,
	fields,
	input,
	label,
	labelHead,
	panel,
	panelHeading,
	panelTitle,
	smallButton,
	stage,
	stagePlayer,
	tab as tabClass,
	tabs,
} from '../preview/styles';
import {button, buttonSize, controlNote} from '../ui';
import {
	DEMO_FPS,
	DEMO_HEIGHT,
	DEMO_TRACK,
	DEMO_WIDTH,
	SkyShiftDemo,
	demoDurationInFrames,
	holdFrames,
} from './sky-shift-demo';
import {
	COLOR_KEYS,
	CONTROLS,
	DEFAULT_SETTINGS,
	PRESETS,
	TERRAIN_CONTROLS,
	activePreset,
	colorControls,
	configuredCall,
	configuredCode,
	presetSettings,
	previewSettings,
	toShiftProps,
	type Settings,
	type Tab,
} from './sky-shift-settings';

const TABS: readonly {readonly id: Tab; readonly label: string}[] = [
	{id: 'look', label: 'Look'},
	{id: 'camera', label: 'Camera'},
	{id: 'audio', label: 'Audio'},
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
	const defaultColors = skyShiftColors(
		settings.style === 'digital' ? 'digital' : 'satellite',
		settings.environment as 'coast' | 'islands' | 'mountains' | 'city',
	);
	const code = configuredCode(settings, defaultColors, DEMO_FPS, holdFrames);
	const promptText = agentPrompt({
		entry: {slug: 'sky-shift', title: 'Sky Shift'},
		seconds: Number(settings.seconds),
		call: configuredCall(settings, defaultColors),
		reactsToAudio: Boolean(settings.react),
		usesSound: Boolean(settings.sound),
	});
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
	const copy = async (text: string, done: string, failed: string) => {
		try {
			await navigator.clipboard.writeText(text);
			setCopyMessage(done);
		} catch {
			setCopyMessage(failed);
		}
	};
	const preset = activePreset(settings);

	return (
		<section className={panel} aria-label="Sky Shift preview controls">
			<div className={panelHeading}>
				<div>
					<strong className={panelTitle}>Preview settings</strong>
				</div>
				<button
					type="button"
					className={smallButton}
					onClick={() => setSettings(() => DEFAULT_SETTINGS)}
				>
					Reset
				</button>
			</div>
			<label className={`${label} mb-5`}>
				<span className={labelHead}>Starting point</span>
				<select
					className={input}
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
			<div className={tabs} role="tablist" aria-label="Preview settings">
				{TABS.map(({id, label}, index) => (
					<button
						key={id}
						type="button"
						className={tabClass}
						role="tab"
						id={`sky-shift-tab-${id}`}
						aria-selected={tab === id}
						aria-controls={`sky-shift-panel-${id}`}
						tabIndex={tab === id ? 0 : -1}
						onClick={() => setTab(id)}
						onKeyDown={(event) => {
							const next = tabKeyTarget(event.key, index, TABS.length);
							if (next < 0) return;
							event.preventDefault();
							setTab(TABS[next]!.id);
							document.getElementById(`sky-shift-tab-${TABS[next]!.id}`)?.focus();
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
					id={`sky-shift-panel-${id}`}
					aria-labelledby={`sky-shift-tab-${id}`}
					hidden={tab !== id}
					tabIndex={0}
				>
					<div className={fields}>{CONTROLS[id].map(field)}</div>
					{id === 'look' ? (
						<details className={advanced}>
							<summary className={advancedSummary}>Advanced</summary>
							<div className={fields}>
								{TERRAIN_CONTROLS.map(field)}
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
								<p className={controlNote}>
									Colors follow the style and environment until you pick one.
								</p>
							)}
						</details>
					) : null}
					{id === 'camera' ? (
						<p className={controlNote}>
							Zoom works like map zoom levels. 16 is the default ground view, and each step lower
							shows twice as much. Zoom till sets the top of the climb, which is always at least one
							step above zoom from. A high zoom till with a long distance makes a low, fast pass
							between the ends. Speed sets how fast each move happens, and the duration stays the
							same. Scene to world sets how long the scene takes to give way to the world, and the
							landing takes the same time.
						</p>
					) : null}
					{id === 'audio' ? (
						<p className={controlNote}>
							Sound effect plays the Sky Shift whoosh: three whooshes on the climb and three on the
							way down, ending in a hit as the next scene lands. Sky Shift plays it for you. Play
							audio adds the Banger Elements demo song, and React to the track makes the camera
							follow its kicks. In your project, pass the URL of the track you play under the
							composition.
						</p>
					) : null}
				</div>
			))}
			<details className={exportSection} open={!supported}>
				<summary className={exportSummary}>Use these settings in your project</summary>
				<button
					type="button"
					className={`${button} ${buttonSize.md} w-full mt-[0.8rem]`}
					onClick={() =>
						copy(
							code,
							'Copied. Paste it inside your composition.',
							'Clipboard unavailable. Select and copy the code below.',
						)
					}
				>
					Copy code
				</button>
				<button
					type="button"
					className={`${button} ${buttonSize.md} w-full mt-[0.8rem]`}
					onClick={() =>
						copy(
							promptText,
							'Copied. Paste it into your coding agent and replace <first scene> and <second scene> with the names of your scenes.',
							'Clipboard unavailable. Give your agent the Guide for agents link under the preview.',
						)
					}
				>
					Copy prompt for an agent
				</button>
				<p className={controlNote} role="status">
					{copyMessage}
				</p>
				<pre className={exportCode} tabIndex={0} aria-label="Configured code">
					<code dangerouslySetInnerHTML={{__html: highlightCode(code)}} />
				</pre>
			</details>
		</section>
	);
}

const SLIDER_SETTLE_MS = 250;

function usePointerHeld() {
	const [held, setHeld] = useState(false);
	useEffect(() => {
		const press = () => setHeld(true);
		const release = () => setHeld(false);
		window.addEventListener('pointerdown', press);
		window.addEventListener('pointerup', release);
		window.addEventListener('pointercancel', release);
		return () => {
			window.removeEventListener('pointerdown', press);
			window.removeEventListener('pointerup', release);
			window.removeEventListener('pointercancel', release);
		};
	}, []);
	return held;
}

function usePreviewSettings(settings: Settings) {
	const [settled, setSettled] = useState(settings);
	const sliderHeld = usePointerHeld();
	useEffect(() => {
		if (sliderHeld) return;
		const timer = setTimeout(() => setSettled(settings), SLIDER_SETTLE_MS);
		return () => clearTimeout(timer);
	}, [settings, sliderHeld]);
	return useMemo(() => previewSettings(settings, settled), [settings, settled]);
}

export default function TransitionPreview({controlsTargetId}: {controlsTargetId: string}) {
	const playerRef = useRef<PlayerRef>(null);
	const [supported] = useState(() => HtmlInCanvas.isSupported());
	const ready = usePlayerReady(playerRef, 'sky-shift', supported);
	const [touchOnly] = useState(() => window.matchMedia('(hover: none)').matches);
	const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
	const shown = usePreviewSettings(settings);
	const seconds = Number(shown.seconds);
	const inputProps = useMemo(
		() => ({
			shift: toShiftProps(
				shown,
				skyShiftColors(
					shown.style === 'digital' ? 'digital' : 'satellite',
					shown.environment as 'coast' | 'islands' | 'mountains' | 'city',
				),
				DEMO_TRACK,
			),
			seconds,
			playAudio: Boolean(shown.playAudio),
		}),
		[shown, seconds],
	);
	const controlsTarget = document.getElementById(controlsTargetId);

	return (
		<div>
			{supported ? (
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
						component={SkyShiftDemo}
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
							<p className="m-0" role="alert">
								Preview unavailable: {error.message}. Sky Shift needs WebGL2 and graphics
								acceleration.
							</p>
						)}
					/>
				</div>
			) : (
				<RecordedClip
					slug="sky-shift"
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
