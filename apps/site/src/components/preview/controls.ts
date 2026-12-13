export type Control<Key extends string = string> = {
	readonly key: Key;
	readonly label: string;
	readonly type: 'range' | 'number' | 'color' | 'select' | 'boolean';
	readonly min?: number;
	readonly max?: number;
	readonly step?: number;
	readonly options?: readonly {readonly value: string; readonly label: string}[];
};

export const range = <Key extends string>(
	key: Key,
	label: string,
	min: number,
	max: number,
	step: number,
): Control<Key> => ({key, label, type: 'range', min, max, step});

export const musicDefaults = {impact: 1, responseSmoothness: 0.5, detail: 1, dynamics: 0.6};
export const musicControls = [
	range('impact', 'Impact', 0, 2, 0.1),
	range('responseSmoothness', 'Response smoothness', 0, 1, 0.1),
	range('detail', 'High-frequency detail', 0, 2, 0.1),
	range('dynamics', 'Musical dynamics', 0, 1, 0.1),
];

export function responsePresets(responsive: number) {
	const preset = (
		label: string,
		scale: number,
		impact: number,
		responseSmoothness: number,
		detail: number,
		dynamics: number,
	) => ({
		label,
		props: {
			responsive: Math.round(responsive * scale * 10) / 10,
			impact,
			responseSmoothness,
			detail,
			dynamics,
		},
	});
	return [
		preset('Subtle', 0.5, 0.4, 0.8, 0.5, 0.8),
		preset('Smooth', 1, 0.6, 1, 0.7, 0.5),
		{label: 'Balanced', props: {responsive, ...musicDefaults}},
		preset('Punchy', 1, 1.5, 0.2, 1.1, 0.8),
		preset('Extreme', 1.5, 1.8, 0.1, 1.5, 0.4),
	];
}

export const numberControl = <Key extends string>(
	key: Key,
	label: string,
	min: number,
	max: number,
	step: number,
): Control<Key> => ({key, label, type: 'number', min, max, step});

export const color = <Key extends string>(key: Key, label: string): Control<Key> => ({
	key,
	label,
	type: 'color',
});

export const select = <Key extends string>(
	key: Key,
	label: string,
	options: readonly {readonly value: string; readonly label: string}[],
): Control<Key> => ({key, label, type: 'select', options});

export const booleanControl = <Key extends string>(key: Key, label: string): Control<Key> => ({
	key,
	label,
	type: 'boolean',
});
