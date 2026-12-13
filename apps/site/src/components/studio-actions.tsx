import {useEffect, useMemo, useRef, useState, type DragEvent} from 'react';
import {configuredPayload, type SourcePayload} from './configured-source';
import type {PreviewProps} from './preview/types';
import {setElementDragImage} from './drag-image';
import StudioFallback, {type StudioFailure} from './site/studio-fallback';
import {
	addElementLibraryToStudio,
	buildOpenInRemotionNewUrl,
	installInStudio,
	isInsideStudio,
	setStudioDragData,
	type StudioElementPayload,
} from '@remotion/studio-protocol';
import {media} from '../lib/media';
import {actions, button, buttonPrimary, buttonSize} from './ui';

const dragHandle =
	'relative hidden any-pointer-fine:flex items-center justify-center w-[42px] border-l border-l-[color-mix(in_srgb,var(--color-canvas)_25%,var(--color-fg))] rounded-r-full bg-fg text-canvas cursor-grab select-none transition-[background-color] duration-160 hover:bg-[color-mix(in_srgb,var(--color-fg)_86%,var(--color-canvas))] active:cursor-grabbing data-disabled:opacity-45 data-disabled:cursor-wait after:absolute after:right-0 after:bottom-[calc(100%+6px)] after:z-1 after:py-[0.4rem] after:px-[0.55rem] after:rounded-sm after:bg-surface-3 after:text-fg after:content-[attr(data-tooltip)] after:text-[0.75rem] after:whitespace-nowrap after:pointer-events-none after:invisible hover:after:visible hover:after:[transition:visibility_0s_500ms] active:after:invisible';
const splitPrimary =
	'any-pointer-fine:not-only:pr-[0.95rem] any-pointer-fine:not-only:border-r-0 any-pointer-fine:not-only:rounded-r-none any-pointer-fine:not-only:active:not-disabled:translate-y-0';
const layouts = {
	element: {
		actions,
		size: buttonSize.lg,
		status: 'mt-[0.6rem] text-fg-2 text-[0.78rem] leading-[1.6] wrap-anywhere empty:hidden',
	},
	header: {
		actions: 'flex items-center gap-2',
		size: buttonSize.header,
		status:
			'absolute top-[calc(100%+0.6rem)] right-0 w-[min(22rem,calc(100vw-2rem))] py-[0.9rem] px-4 rounded-md bg-surface-2 shadow-raised text-fg text-[0.78rem] leading-[1.6] wrap-anywhere empty:hidden',
	},
};
const layoutFor = (slug: string | undefined) => (slug ? layouts.element : layouts.header);

export default function StudioActions({
	slug,
	previewProps,
	assetPending = false,
	remotionNew = false,
}: {
	slug?: string;
	previewProps?: PreviewProps;
	assetPending?: boolean;
	remotionNew?: boolean;
}) {
	const [template, setTemplate] = useState<SourcePayload | null>(null);
	const {payload, error} = useMemo<{payload: StudioElementPayload | null; error: string}>(() => {
		if (!template || !previewProps) return {payload: null, error: ''};
		if (assetPending)
			return {payload: null, error: 'Use a hosted image URL before you install this element.'};
		try {
			return {payload: configuredPayload(template, previewProps), error: ''};
		} catch (error) {
			return {payload: null, error: error instanceof Error ? error.message : String(error)};
		}
	}, [template, previewProps, assetPending]);
	const [message, setMessage] = useState('');
	const [busy, setBusy] = useState(false);
	const [needsDrag, setNeedsDrag] = useState(false);
	const [failure, setFailure] = useState<StudioFailure | null>(null);
	const [failures, setFailures] = useState(0);
	const [fallbackOpen, setFallbackOpen] = useState(false);
	const posterRef = useRef<HTMLImageElement | null>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		posterRef.current = null;
		if (!slug) return;
		const poster = new Image();
		poster.src = media(`posters/${slug}.webp`);
		posterRef.current = poster;
	}, [slug]);
	const insideStudio = isInsideStudio();
	const showHandle = !insideStudio || needsDrag;
	useEffect(() => {
		if (!slug) return;
		setTemplate(null);
		const controller = new AbortController();
		fetch(`/elements/${slug}.json`, {signal: controller.signal})
			.then(async (response) => {
				if (!response.ok)
					throw new Error(`Payload request failed (${response.status}). Reload to retry.`);
				setTemplate((await response.json()) as SourcePayload);
			})
			.catch((error: Error) => {
				if (!controller.signal.aborted) setMessage(error.message);
			});
		return () => controller.abort();
	}, [slug]);
	const request = async (library: boolean) => {
		setBusy(true);
		setNeedsDrag(false);
		setMessage(fallbackOpen ? '' : 'Contacting Studio…');
		const fail = (next: StudioFailure) => {
			setFailure(next);
			setFailures((count) => count + 1);
			setFallbackOpen(true);
			setMessage('');
		};
		try {
			const result = library
				? await addElementLibraryToStudio({
						// EXTERNAL: This URL and name match og:site_name, so Remotion Studio lists the library once.
						url: new URL('/', location.href).href,
						displayName: 'Banger Elements',
					})
				: await installInStudio({payload: payload!});
			if (!result.success) {
				setNeedsDrag(result.code === 'no-installable-target');
				fail({code: result.code, message: result.message});
				return;
			}
			setFallbackOpen(false);
			setFailures(0);
			setMessage(
				`Awaiting confirmation in ${result.target.studioOrigin}. Review and approve there; nothing is installed yet.${library ? ' After approval, restart Studio to load the catalog.' : ''}`,
			);
		} catch (error) {
			fail({code: null, message: error instanceof Error ? error.message : String(error)});
		} finally {
			setBusy(false);
		}
	};
	const onDragStart = (event: DragEvent) => {
		if (!payload) {
			event.preventDefault();
			return;
		}
		setStudioDragData({dataTransfer: event.dataTransfer, payload});
		setElementDragImage(event.dataTransfer, posterRef.current);
		setMessage('Drop onto a Studio canvas, then confirm in Studio.');
	};
	const openRemotionNew = () => {
		if (!payload) return;
		try {
			window.open(buildOpenInRemotionNewUrl({payload}), '_blank', 'noopener');
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		}
	};
	const {size, ...layout} = layoutFor(slug);
	return (
		<div>
			<div className={layout.actions}>
				{slug ? (
					<>
						<div className="inline-flex items-stretch">
							<button
								className={`${buttonPrimary} ${size} ${splitPrimary}`}
								disabled={!payload || busy}
								draggable={showHandle && Boolean(payload)}
								ref={trigger}
								onClick={() => request(false)}
								onDragStart={onDragStart}
							>
								Use
							</button>
							{showHandle ? (
								<span
									className={dragHandle}
									data-tooltip="Drag into Studio"
									data-disabled={payload ? undefined : ''}
									draggable={Boolean(payload)}
									onDragStart={onDragStart}
									aria-hidden="true"
								>
									<svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
										{[2, 8].flatMap((cx) =>
											[2, 8, 14].map((cy) => (
												<circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.5" />
											)),
										)}
									</svg>
								</span>
							) : null}
						</div>
						{remotionNew && !insideStudio ? (
							<button
								className={`${button} ${size}`}
								disabled={!payload}
								onClick={openRemotionNew}
								aria-label="Try in remotion.new (opens in a new tab)"
							>
								Try in remotion.new
								<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
									<path
										d="M3.5 8.5l5-5M4.5 3.5h4v4"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.4"
										strokeLinecap="round"
										strokeLinejoin="round"
									/>
								</svg>
							</button>
						) : null}
					</>
				) : null}
				{!slug && !insideStudio ? (
					<button
						className={`${button} ${size}`}
						ref={trigger}
						disabled={busy}
						onClick={() => request(true)}
					>
						Add to Remotion Studio
					</button>
				) : null}
			</div>
			<p className={layout.status} role="status" aria-live="polite">
				{error || message}
			</p>
			{fallbackOpen ? (
				<StudioFallback
					slug={slug}
					payload={payload}
					failure={failure}
					failures={failures}
					pending={busy}
					onRetry={() => void request(!slug)}
					onClose={() => setFallbackOpen(false)}
					trigger={trigger}
				/>
			) : null}
		</div>
	);
}
