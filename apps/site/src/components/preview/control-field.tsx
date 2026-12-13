import type {Control} from './controls';
import type {PreviewValue as Value} from '../preview-config';
import {input, label, labelHead, output} from './styles';

const hinted =
	'relative cursor-help underline decoration-dotted decoration-fg-3 underline-offset-[3px] after:absolute after:left-0 after:bottom-[calc(100%+6px)] after:z-1 after:w-max after:max-w-56 after:py-[0.4rem] after:px-[0.55rem] after:rounded-sm after:bg-surface-3 after:text-fg after:content-[attr(data-tooltip)] after:text-[0.75rem] after:leading-[1.4] after:pointer-events-none after:invisible hover:after:visible hover:after:[transition:visibility_0s_500ms]';

const Label = ({control, hint}: {control: Control; hint?: string}) =>
	hint ? (
		<span className={hinted} data-tooltip={hint}>
			{control.label}
		</span>
	) : (
		<span>{control.label}</span>
	);

export const ControlField = ({
	control,
	value,
	update,
	disabled = false,
	reset,
	automatic = false,
	hint,
}: {
	control: Control;
	value: Value;
	update: (value: Value) => void;
	disabled?: boolean;
	reset?: () => void;
	automatic?: boolean;
	hint?: string;
}) => {
	if (control.type === 'boolean')
		return (
			<label className={`${label} grid-cols-[auto_1fr] items-center justify-start`}>
				<input
					type="checkbox"
					className="size-4 accent-accent disabled:opacity-55"
					checked={Boolean(value)}
					onChange={(event) => update(event.target.checked)}
				/>
				<Label control={control} hint={hint} />
			</label>
		);
	if (control.type === 'select')
		return (
			<label className={label}>
				<span className={labelHead}>
					<Label control={control} hint={hint} />
				</span>
				<select
					className={input}
					value={String(value)}
					onChange={(event) =>
						update(typeof value === 'number' ? Number(event.target.value) : event.target.value)
					}
				>
					{control.options?.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
			</label>
		);
	if (control.type === 'number')
		return (
			<label className={label}>
				<span className={labelHead}>
					<Label control={control} hint={hint} />
				</span>
				<input
					type="number"
					className={input}
					min={control.min}
					max={control.max}
					step={control.step}
					value={Number(value)}
					onChange={(event) => update(Number(event.target.value))}
				/>
			</label>
		);
	if (control.type === 'color')
		return (
			<div className="relative data-disabled:opacity-50" data-disabled={disabled || undefined}>
				<label className={label}>
					<span className={labelHead}>
						<Label control={control} hint={hint} />
					</span>
					<span
						className={`flex items-center gap-[0.65rem] py-[0.3rem] px-[0.45rem] border border-line-strong rounded-sm bg-canvas ${reset ? 'pr-14' : ''}`}
					>
						<input
							type="color"
							className="size-6 p-0 border-0 rounded-[6px] bg-transparent cursor-pointer disabled:opacity-55 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-[6px]"
							aria-label={control.label}
							disabled={disabled}
							value={String(value)}
							onChange={(event) => update(event.target.value)}
						/>
						<output className={output}>
							{String(value)}
							{automatic ? ' · auto' : ''}
						</output>
					</span>
				</label>
				{reset ? (
					<button
						type="button"
						className="absolute right-[0.45rem] bottom-[0.45rem] py-[0.2rem] px-2 border-0 rounded-full bg-surface-3 text-fg text-[0.7rem] cursor-pointer disabled:opacity-45 disabled:cursor-default"
						onClick={reset}
						disabled={automatic}
						aria-label="Use automatic leading edge color"
					>
						Auto
					</button>
				) : null}
			</div>
		);
	return (
		<label className={label}>
			<span className={labelHead}>
				<Label control={control} hint={hint} />
				<output className={output}>
					{Number(value).toFixed(String(control.step ?? 1).split('.')[1]?.length ?? 0)}
				</output>
			</span>
			<input
				type="range"
				className="disabled:opacity-55"
				aria-label={control.label}
				min={control.min}
				max={control.max}
				step={control.step}
				value={Number(value)}
				onChange={(event) => update(Number(event.target.value))}
			/>
		</label>
	);
};
