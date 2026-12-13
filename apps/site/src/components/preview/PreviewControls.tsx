import {useState, type Dispatch, type ReactNode, type SetStateAction} from 'react';
import {
	isAdvancedControl,
	isWrapper as isWrapperElement,
	isControlVisible,
	imageInputs,
} from '../preview-config';
import {DEMO_DROP_SECONDS} from '../scenes/timing';
import {examples, type PreviewKind} from './examples';
import {numberControl, responsePresets, type Control} from './controls';
import {ControlField} from './ControlField';
import type {PreviewProps, PreviewValue} from './types';
import type {usePreviewAudio, usePreviewImage} from './use-preview-assets';

type PreviewControlsProps = {
	slug: PreviewKind;
	customProps: PreviewProps;
	setCustomProps: Dispatch<SetStateAction<PreviewProps>>;
	reset: () => void;
	audio: ReturnType<typeof usePreviewAudio>;
	image: ReturnType<typeof usePreviewImage>;
};

function tabKeyTarget(key: string, index: number, count: number) {
	if (key === 'ArrowRight') return (index + 1) % count;
	if (key === 'ArrowLeft') return (index + count - 1) % count;
	if (key === 'Home') return 0;
	if (key === 'End') return count - 1;
	return -1;
}

function ImageControls({
	label,
	disabledNote,
	image,
	children,
}: {
	label: string;
	disabledNote: string | null;
	image: PreviewControlsProps['image'];
	children: ReactNode;
}) {
	const {imageFile, setImageFile, localImage, imageError} = image;
	return (
		<div className="image-controls image-control">
			{disabledNote ? <p className="control-note">{disabledNote}</p> : null}
			<label className="file-control">
				<span>{label}</span>
				<input
					type="file"
					accept="image/*"
					disabled={disabledNote !== null}
					onChange={(event) => {
						const file = event.currentTarget.files?.[0];
						event.currentTarget.value = '';
						if (!file) return;
						setImageFile(file);
					}}
				/>
			</label>
			{imageFile ? (
				<>
					<p className="control-note" role="status">
						{imageFile.name}
						{!localImage && !imageError ? ' — loading…' : ''}
					</p>
					<button type="button" onClick={() => setImageFile(null)}>
						Remove {label.toLowerCase()}
					</button>
				</>
			) : null}
			{imageError ? (
				<p className="control-note" role="alert">
					{imageError}
				</p>
			) : null}
			{localImage ? children : null}
		</div>
	);
}

function presetOptions(slug: PreviewKind, defaults: PreviewProps) {
	if ('responseSmoothness' in defaults) {
		return {
			presets: responsePresets(Number(defaults.responsive)),
			label: 'Audio response',
			ariaLabel: 'Audio response preset',
			customLabel: 'Custom response',
		};
	}
	const metal = examples.ferrofluid.props;
	const looks =
		slug === 'ferrofluid'
			? [
					{label: 'Studio metal', props: metal},
					{
						label: 'Polished chrome',
						props: {
							...metal,
							color: '#aab1c0',
							shineColor: '#d4e5ff',
							roughness: 0.05,
							iridescence: 0,
							intensity: 1.4,
						},
					},
					{
						label: 'Ultraviolet',
						props: {
							...metal,
							color: '#27123e',
							shineColor: '#d5a2ff',
							roughness: 0.22,
							iridescence: 0.8,
							intensity: 2.8,
						},
					},
				]
			: [];
	return {
		presets: looks,
		label: 'Starting point',
		ariaLabel: 'Preview preset',
		customLabel: 'Custom look',
	};
}

export function PreviewControls({
	slug,
	customProps,
	setCustomProps,
	reset,
	audio,
	image,
}: PreviewControlsProps) {
	const selected = slug;
	const isWrapper = isWrapperElement(selected);
	const example: {props: PreviewProps; controls: readonly Control[]} = examples[selected];
	const tabLabels = {look: 'Look', audio: isWrapper ? 'Demo audio' : 'Audio'};
	const fallbackValue = (key: string) => {
		if (selected !== 'halo' || key !== 'leadingColor') return example.props[key];
		return customProps.colorMode === 'gradient' ? customProps.startColor : '#ffffff';
	};
	const imageInput = imageInputs[selected];
	const [panel, setPanel] = useState<'look' | 'audio'>('look');
	const {localAudio, chooseAudio, clearAudio} = audio;
	const update = (key: string, value: PreviewValue) => {
		setCustomProps((current) => ({...current, [key]: value}));
	};
	const {presets, label, ariaLabel, customLabel} = presetOptions(selected, example.props);
	const activePreset = presets.findIndex((preset) =>
		Object.entries(preset.props).every(([key, value]) => customProps[key] === value),
	);

	return (
		<section className="preview-controls" aria-label={`${slug} preview controls`}>
			<div className="controls-heading">
				<strong>Preview settings</strong>
				<button type="button" onClick={reset}>
					Reset
				</button>
			</div>
			<div className="inspector-tabs" role="tablist" aria-label="Preview settings">
				{(['look', 'audio'] as const).map((tab, index, tabs) => (
					<button
						key={tab}
						type="button"
						role="tab"
						id={`${slug}-tab-${tab}`}
						aria-selected={panel === tab}
						aria-controls={`${slug}-panel-${tab}`}
						tabIndex={panel === tab ? 0 : -1}
						onClick={() => setPanel(tab)}
						onKeyDown={(event) => {
							const next = tabKeyTarget(event.key, index, tabs.length);
							if (next < 0) return;
							event.preventDefault();
							setPanel(tabs[next]!);
							document.getElementById(`${slug}-tab-${tabs[next]}`)?.focus();
						}}
					>
						{tabLabels[tab]}
					</button>
				))}
			</div>
			<div
				role="tabpanel"
				id={`${slug}-panel-audio`}
				aria-labelledby={`${slug}-tab-audio`}
				hidden={panel !== 'audio'}
				tabIndex={0}
			>
				{isWrapper ? (
					<p className="control-note">
						Audio drives the demo children only. The wrapper has no audio controls or analysis.
					</p>
				) : null}
				<div className="audio-controls">
					<label className="file-control">
						<span>Try your own track</span>
						<input
							type="file"
							accept="audio/*"
							onChange={(event) => {
								const file = event.currentTarget.files?.[0];
								event.currentTarget.value = '';
								if (!file) return;
								chooseAudio(file);
								update('audioOffsetInSeconds', 0);
							}}
						/>
					</label>
					{localAudio ? (
						<>
							<p className="control-note" role="status">
								{localAudio.name}
							</p>
							<button
								type="button"
								onClick={() => {
									clearAudio();
									update('audioOffsetInSeconds', DEMO_DROP_SECONDS);
								}}
							>
								Use demo track
							</button>
						</>
					) : null}
					<label>
						<span>
							Audio time offset{' '}
							<output>{Number(customProps.audioOffsetInSeconds ?? 0).toFixed(1)}s</output>
						</span>
						<input
							type="range"
							aria-label="Audio time offset"
							min="0"
							max="60"
							step="0.1"
							value={Number(customProps.audioOffsetInSeconds ?? 0)}
							onChange={(event) => update('audioOffsetInSeconds', Number(event.target.value))}
						/>
					</label>
				</div>
			</div>
			<div
				role="tabpanel"
				id={`${slug}-panel-look`}
				aria-labelledby={`${slug}-tab-look`}
				hidden={panel !== 'look'}
				tabIndex={0}
			>
				{presets.length > 0 ? (
					<label className="preset-picker">
						<span>{label}</span>
						<select
							aria-label={ariaLabel}
							value={activePreset}
							onChange={(event) => {
								const preset = presets[Number(event.target.value)];
								if (preset) setCustomProps((current) => ({...current, ...preset.props}));
							}}
						>
							<option value={-1} disabled>
								{customLabel}
							</option>
							{presets.map((preset, index) => (
								<option key={preset.label} value={index}>
									{preset.label}
								</option>
							))}
						</select>
					</label>
				) : null}
				<div className="visual-controls">
					{example.controls
						.filter(
							(control) =>
								!isAdvancedControl(control.key) &&
								!imageInput?.dependents.includes(control.key) &&
								isControlVisible(selected, customProps, control.key),
						)
						.map((control) => (
							<ControlField
								key={control.key}
								control={control}
								value={customProps[control.key] ?? fallbackValue(control.key)}
								disabled={
									selected === 'halo' &&
									((customProps.colorMode !== 'gradient' &&
										['startColor', 'endColor'].includes(control.key)) ||
										(customProps.centerMode === 'transparent' && control.key === 'centerColor'))
								}
								automatic={
									selected === 'halo' &&
									control.key === 'leadingColor' &&
									customProps.leadingColor === undefined
								}
								reset={
									selected === 'halo' && control.key === 'leadingColor'
										? () =>
												setCustomProps((current) => {
													const next = {...current};
													delete next.leadingColor;
													return next;
												})
										: undefined
								}
								update={(value) => update(control.key, value)}
							/>
						))}
				</div>
				{selected === 'halo' && customProps.colorMode !== 'gradient' ? (
					<p className="control-note">
						Switch to Gradient to use start/end colors. Leading edge works in both color modes.
					</p>
				) : null}
				{imageInput ? (
					<ImageControls
						label={imageInput.label}
						disabledNote={
							selected === 'halo' && customProps.centerMode === 'transparent'
								? 'The center is transparent. Color and artwork settings are kept for Filled mode.'
								: null
						}
						image={image}
					>
						{example.controls
							.filter((control) => imageInput.dependents.includes(control.key))
							.map((control) => (
								<ControlField
									key={control.key}
									control={control}
									value={customProps[control.key] ?? example.props[control.key]}
									update={(value) => update(control.key, value)}
								/>
							))}
					</ImageControls>
				) : null}
				<details className="advanced-controls">
					<summary>Advanced</summary>
					<div className="visual-controls">
						<ControlField
							control={numberControl('width', 'Element width', 16, 3840, 1)}
							value={customProps.width}
							update={(value) => update('width', value)}
						/>
						<ControlField
							control={numberControl('height', 'Element height', 16, 3840, 1)}
							value={customProps.height}
							update={(value) => update('height', value)}
						/>
						{example.controls
							.filter(
								(control) =>
									isAdvancedControl(control.key) &&
									isControlVisible(selected, customProps, control.key),
							)
							.map((control) => (
								<ControlField
									key={control.key}
									control={control}
									value={customProps[control.key] ?? example.props[control.key]}
									update={(value) => update(control.key, value)}
								/>
							))}
					</div>
				</details>
			</div>
		</section>
	);
}
