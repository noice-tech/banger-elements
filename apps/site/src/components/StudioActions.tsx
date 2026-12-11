import {useEffect, useMemo, useRef, useState, type DragEvent} from 'react';
import {configuredPayload, type SourcePayload} from './configured-source';
import type {PreviewProps} from './preview/types';
import {setElementDragImage} from './drag-image';
import {nextStep} from './studio-messages';
import {
	addElementLibraryToStudio,
	buildOpenInRemotionNewUrl,
	installInStudio,
	isInsideStudio,
	setStudioDragData,
	type StudioElementPayload,
} from '@remotion/studio-protocol';
import {media} from '../lib/media';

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
	const posterRef = useRef<HTMLImageElement | null>(null);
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
		setMessage('Contacting Studio…');
		try {
			const result = library
				? await addElementLibraryToStudio({
						// EXTERNAL: This URL and name match og:site_name, so Remotion Studio lists the library once.
						url: new URL('/', location.href).href,
						displayName: 'Banger Elements',
					})
				: await installInStudio({payload: payload!});
			setNeedsDrag(!result.success && result.code === 'no-installable-target');
			setMessage(
				result.success
					? `Awaiting confirmation in ${result.target.studioOrigin}. Review and approve there; nothing is installed yet.${library ? ' After approval, restart Studio to load the catalog.' : ''}`
					: `${result.message} ${nextStep[result.code] ?? 'Try again, or install it with npx remotion elements use.'}`,
			);
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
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
	return (
		<div className="studio-actions">
			<div className="actions">
				{slug ? (
					<>
						<div className="studio-split">
							<button
								className="primary"
								disabled={!payload || busy}
								draggable={showHandle && Boolean(payload)}
								onClick={() => request(false)}
								onDragStart={onDragStart}
							>
								Use
							</button>
							{showHandle ? (
								<span
									className="drag-handle"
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
					<button disabled={busy} onClick={() => request(true)}>
						Add to Remotion Studio
					</button>
				) : null}
			</div>
			<p role="status" aria-live="polite">
				{error || message}
			</p>
		</div>
	);
}
