import {
	installInStudio,
	setStudioDragData,
	type StudioElementPayload,
} from '@remotion/studio-protocol';
import {useEffect, useRef, useState, type DragEvent} from 'react';
import {elementCategories, elements} from '../../data/elements';
import {configuredPayload, type SourcePayload} from '../configured-source';
import {lookFor} from '../preview/gallery-look';
import StudioFallback, {type StudioFailure} from './studio-fallback';
import {ElementTile} from './element-tile';
import {button, buttonSize} from '../ui';

export const collectionGrid = 'grid grid-cols-3 gap-3 max-md:grid-cols-2 max-sm:grid-cols-1';

type CategoryId = (typeof elementCategories)[number]['id'];

const searchText = (entry: (typeof elements)[number]) =>
	`${entry.title} ${entry.tagline} ${entry.description}`.toLowerCase();

const payloads = new Map<string, Promise<StudioElementPayload>>();
const loaded = new Map<string, StudioElementPayload>();
const payloadFor = (slug: string) => {
	let request = payloads.get(slug);
	if (!request) {
		request = fetch(`/elements/${slug}.json`).then(async (response) => {
			if (!response.ok)
				throw new Error(`Could not load ${slug} (${response.status}). Reload to retry.`);
			const template = (await response.json()) as SourcePayload;
			const size = template.element.dimensions ?? {width: 1280, height: 720};
			const payload = configuredPayload(template, {...lookFor(slug), ...size});
			loaded.set(slug, payload);
			return payload;
		});
		request.catch(() => payloads.delete(slug));
		payloads.set(slug, request);
	}
	return request;
};

export const Collection = ({category}: {category?: CategoryId}) => {
	const all = !category;
	const categories = all ? elementCategories : elementCategories.filter(({id}) => id === category);
	const [query, setQuery] = useState('');
	const [toast, setToast] = useState('');
	const [sending, setSending] = useState<string | null>(null);
	const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
	const [fallback, setFallback] = useState<{
		slug: string;
		title: string;
		failure: StudioFailure;
		failures: number;
	} | null>(null);
	const toastTimer = useRef(0);
	const input = useRef<HTMLInputElement>(null);
	const trigger = useRef<HTMLButtonElement | null>(null);

	useEffect(() => {
		const restore = () => setQuery(new URLSearchParams(location.search).get('q') ?? '');
		restore();
		window.addEventListener('pageshow', restore);
		return () => window.removeEventListener('pageshow', restore);
	}, []);
	useEffect(() => () => clearTimeout(toastTimer.current), []);

	const needle = query.trim().toLowerCase();
	const matches = (entry: (typeof elements)[number]) => searchText(entry).includes(needle);
	const count = elements.filter(
		(entry) => categories.some(({id}) => id === entry.category) && matches(entry),
	).length;

	const updateQuery = (value: string) => {
		setQuery(value);
		const url = new URL(location.href);
		if (value.trim()) url.searchParams.set('q', value.trim());
		else url.searchParams.delete('q');
		history.replaceState(history.state, '', url);
	};
	const announce = (message: string) => {
		setToast(message);
		clearTimeout(toastTimer.current);
		toastTimer.current = window.setTimeout(() => setToast(''), 6000);
	};
	const use = async (slug: string, title: string) => {
		setSending(slug);
		const retrying = fallback?.slug === slug;
		if (!retrying) announce(`Sending ${title} to Remotion Studio…`);
		const fail = (failure: StudioFailure) => {
			setToast('');
			setFallback((previous) => ({
				slug,
				title,
				failure,
				failures: previous?.slug === slug ? previous.failures + 1 : 1,
			}));
		};
		try {
			const result = await installInStudio({payload: await payloadFor(slug)});
			if (!result.success) {
				fail({code: result.code, message: result.message});
				return;
			}
			setFallback(null);
			setSent((previous) => new Set(previous).add(slug));
			announce(`Confirm ${title} in ${result.target.studioOrigin} to finish installing it.`);
		} catch (error) {
			fail({code: null, message: error instanceof Error ? error.message : String(error)});
		} finally {
			setSending(null);
		}
	};
	const drag = (slug: string) => (event: DragEvent) => {
		const payload = loaded.get(slug);
		if (payload) setStudioDragData({dataTransfer: event.dataTransfer, payload});
	};

	return (
		<div>
			<div className="mb-7">
				<label className="flex items-center gap-[0.55rem] w-[min(100%,18rem)] min-h-[38px] px-[0.9rem] border border-line-strong rounded-full bg-surface text-fg-3 transition-[border-color] duration-150 focus-within:border-accent-hi max-sm:w-full">
					<svg
						width="15"
						height="15"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.8"
						aria-hidden="true"
					>
						<circle cx="11" cy="11" r="7" />
						<path d="m20 20-3.5-3.5" />
					</svg>
					<span className="sr-only">Filter elements</span>
					<input
						ref={input}
						type="search"
						placeholder="Search elements..."
						autoComplete="off"
						className="w-full min-w-0 border-0 outline-none bg-transparent text-fg text-[0.875rem] placeholder:text-fg-3 [&::-webkit-search-cancel-button]:invert-60 max-sm:text-[16px]"
						value={query}
						onChange={(event) => updateQuery(event.target.value)}
					/>
				</label>
			</div>
			<p className="sr-only" role="status" aria-live="polite">
				{needle ? `${count} matching ${count === 1 ? 'element' : 'elements'}.` : ''}
			</p>
			{categories.map((entryCategory, index) => {
				const featured: readonly string[] = entryCategory.featured;
				const rank = (slug: string) =>
					featured.includes(slug) ? featured.indexOf(slug) : featured.length;
				const ordered = elements
					.filter((entry) => entry.category === entryCategory.id)
					.sort((a, b) => rank(a.slug) - rank(b.slug));
				return (
					<section
						key={entryCategory.id}
						className={index > 0 ? 'mt-[clamp(3.5rem,7vw,5rem)]' : undefined}
						data-section={entryCategory.id}
						aria-labelledby={entryCategory.id}
						hidden={!ordered.some(matches)}
					>
						<h2
							id={entryCategory.id}
							className={
								all ? 'mb-5 pb-4 border-b border-line text-[1.3rem] tracking-[-0.025em]' : 'sr-only'
							}
						>
							{entryCategory.title}
						</h2>
						<div className={collectionGrid}>
							{ordered.map((entry) => (
								<ElementTile
									key={entry.slug}
									slug={entry.slug}
									title={entry.title}
									tagline={entry.tagline}
									hidden={!matches(entry)}
									sending={sending === entry.slug}
									sent={sent.has(entry.slug)}
									onWarm={() => void payloadFor(entry.slug).catch(() => {})}
									onUse={(button) => {
										trigger.current = button;
										void use(entry.slug, entry.title);
									}}
									onDrag={drag(entry.slug)}
								/>
							))}
						</div>
					</section>
				);
			})}
			<div
				className="grid justify-items-center gap-2 py-16 px-4 border border-dashed border-line-strong rounded-lg text-fg-2 text-center"
				hidden={count > 0}
			>
				<p className="text-fg text-[1.25rem] font-semibold">Nothing matches that.</p>
				<p>Try another word, or browse a different category.</p>
				<button
					className={`${button} ${buttonSize.md} mt-3`}
					type="button"
					onClick={() => {
						updateQuery('');
						input.current?.focus();
					}}
				>
					Clear filter
				</button>
			</div>
			<p
				className="fixed z-50 bottom-5 left-1/2 max-w-[min(36rem,calc(100vw-2rem))] m-0 py-3 px-4 -translate-x-1/2 border border-line-strong rounded-md bg-surface-2 text-fg text-[0.875rem] shadow-[0_10px_30px_rgb(0_0_0/0.4)]"
				role="status"
				aria-live="polite"
				hidden={!toast}
			>
				{toast}
			</p>
			{fallback ? (
				<StudioFallback
					slug={fallback.slug}
					payload={loaded.get(fallback.slug) ?? null}
					failure={fallback.failure}
					failures={fallback.failures}
					pending={sending === fallback.slug}
					onRetry={() => void use(fallback.slug, fallback.title)}
					onClose={() => setFallback(null)}
					trigger={trigger}
				/>
			) : null}
		</div>
	);
};
