import {
	setStudioDragData,
	type AddElementLibraryToStudioErrorCode,
	type ElementDependency,
	type InstallInStudioErrorCode,
	type StudioElementPayload,
} from '@remotion/studio-protocol';
import {useEffect, useId, useRef, useState, type ReactNode, type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {setElementDragImage} from '../drag-image';
import {media} from '../../lib/media';

export type StudioFailure = {
	code: InstallInStudioErrorCode | AddElementLibraryToStudioErrorCode | null;
	message: string;
};

const DOCS = 'https://www.remotion.dev/docs';

const Docs = ({path, children}: {path: string; children: ReactNode}) => (
	<a href={`${DOCS}${path}`} target="_blank" rel="noreferrer">
		{children}
	</a>
);

const isRemotionPackage = ({name}: ElementDependency) => name.startsWith('@remotion/');

const installPackagesCommand = (dependencies: readonly ElementDependency[]) => {
	const remotion = dependencies.filter(isRemotionPackage).map(({name}) => name);
	const other = dependencies
		.filter((dependency) => !isRemotionPackage(dependency))
		.map(({name, version}) => (version ? `${name}@${version}` : name));
	return [
		remotion.length ? `npx remotion add ${remotion.join(' ')}` : '',
		other.length ? `npm install ${other.join(' ')}` : '',
	]
		.filter(Boolean)
		.join('\n');
};

const reason = (failure: StudioFailure | null, library: boolean) => {
	switch (failure?.code) {
		case 'no-compatible-studio':
			return (
				<>
					{/* EXTERNAL: @remotion/studio-protocol only probes ports 3000 to 3009. */}
					<p>
						Could not find Remotion Studio on ports 3000 to 3009. Start it in your project with{' '}
						<code>npx remotion studio</code>, or <Docs path="/">create a Remotion project</Docs>{' '}
						first. If Studio runs on another port, restart it with{' '}
						<code>npx remotion studio --port 3000</code>. Then try again.
					</p>
					<p>
						If your browser asks to let this site connect to devices on your local network, allow
						it.
					</p>
				</>
			);
		case 'no-installable-target':
		case 'no-configurable-target':
			return (
				<p>
					Studio is running, but none of its tabs is ready. Switch to the Studio tab you want{' '}
					{library ? 'to add the library to' : 'to install into'}, then try again.
				</p>
			);
		case 'studio-upgrade-required':
			return (
				<p>
					{failure.message} Run <code>npx remotion upgrade</code> in your project.{' '}
					<Docs path="/upgrading">How to upgrade Remotion</Docs>.
				</p>
			);
		case 'loopback-network-permission-denied':
			return (
				<p>
					Your browser blocked this site from reaching Studio on localhost. Allow local network
					access for this site in the browser's site settings, then try again.
				</p>
			);
		case 'no-config-file':
			return (
				<p>
					Studio needs a <code>remotion.config.ts</code> file to save the library. Add one to your
					project, then try again.
				</p>
			);
		default:
			return <p>{failure?.message}</p>;
	}
};

export default function StudioFallback({
	slug,
	payload,
	failure,
	failures,
	pending,
	onRetry,
	onClose,
	trigger,
}: {
	slug?: string;
	payload: StudioElementPayload | null;
	failure: StudioFailure | null;
	failures: number;
	pending: boolean;
	onRetry: () => void;
	onClose: () => void;
	trigger: RefObject<HTMLElement | null>;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const poster = useRef<HTMLImageElement | null>(null);
	const titleId = useId();
	const [copied, setCopied] = useState('');
	const library = !slug;
	const libraryUrl = new URL('/', location.href).href;
	const command = slug
		? `npx remotion elements use ${new URL(`/elements/${slug}`, location.href).href} --composition <composition-id>`
		: '';
	const packages = payload ? installPackagesCommand(payload.element.dependencies) : '';

	useEffect(() => {
		const element = dialog.current;
		const button = trigger.current;
		element?.showModal();
		return () => {
			element?.close();
			// EXTERNAL: Chrome blurs the trigger while it is disabled, so the dialog has no focus to restore.
			requestAnimationFrame(() => {
				if (button?.isConnected && !element?.open) button.focus();
			});
		};
	}, [trigger]);
	useEffect(() => {
		poster.current = null;
		if (!slug) return;
		const image = new Image();
		image.src = media(`posters/${slug}.webp`);
		poster.current = image;
	}, [slug]);
	useEffect(() => {
		if (!copied) return;
		const timer = window.setTimeout(() => setCopied(''), 2500);
		return () => clearTimeout(timer);
	}, [copied]);

	const copy = async (text: string, what: string) => {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(`Copied the ${what}.`);
		} catch {
			setCopied(`Could not copy the ${what}. Select it and copy it by hand.`);
		}
	};

	return createPortal(
		<dialog
			ref={dialog}
			className="studio-fallback"
			aria-labelledby={titleId}
			onCancel={(event) => {
				event.preventDefault();
				onClose();
			}}
			onClick={(event) => {
				if (event.target === event.currentTarget) onClose();
			}}
		>
			<div className="studio-fallback-body">
				<header>
					<h2 id={titleId}>{library ? 'Add Banger Elements to Studio' : 'Use this Element'}</h2>
					<button type="button" className="studio-fallback-close" onClick={onClose}>
						<span className="sr-only">Close</span>
						<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
							<path
								d="M3 3l8 8M11 3l-8 8"
								stroke="currentColor"
								strokeWidth="1.6"
								strokeLinecap="round"
							/>
						</svg>
					</button>
				</header>
				<div aria-live="polite">
					{pending ? <p>Looking for Remotion Studio…</p> : reason(failure, library)}
				</div>
				<div className="actions">
					<button
						type="button"
						className="primary"
						disabled={pending}
						aria-busy={pending || undefined}
						onClick={onRetry}
					>
						{pending ? 'Connecting…' : 'Try again'}
					</button>
				</div>

				{payload ? (
					<section className="studio-fallback-drag">
						<h3>{failures > 1 ? 'Still not connecting?' : 'Or drag it in'}</h3>
						<p>Drag this card onto the canvas of an open Studio tab.</p>
						<button
							type="button"
							className="studio-fallback-card"
							draggable
							onDragStart={(event) => {
								setStudioDragData({dataTransfer: event.dataTransfer, payload});
								setElementDragImage(event.dataTransfer, poster.current);
							}}
						>
							<img src={media(`posters/${slug}.webp`)} alt="" width="96" height="54" />
							<span>Drag into Studio</span>
						</button>
					</section>
				) : null}

				{slug ? (
					<section>
						<h3>Install from the terminal</h3>
						<p>
							Run this in your Remotion project. Replace <code>&lt;composition-id&gt;</code> with
							the composition to add it to.
						</p>
						<pre>
							<code>{command}</code>
						</pre>
						<div className="actions">
							<button type="button" onClick={() => void copy(command, 'command')}>
								Copy command
							</button>
						</div>
						{payload ? (
							<>
								<p>
									Or copy the source code and save it as <code>{slug}.element.tsx</code> in your
									project.{packages ? ' Then install the packages it imports:' : null}
								</p>
								{packages ? (
									<pre>
										<code>{packages}</code>
									</pre>
								) : null}
								<div className="actions">
									<button
										type="button"
										onClick={() => void copy(payload.element.sourceCode, 'source code')}
									>
										Copy source code
									</button>
									{packages ? (
										<button type="button" onClick={() => void copy(packages, 'package command')}>
											Copy package command
										</button>
									) : null}
								</div>
							</>
						) : null}
					</section>
				) : (
					<section>
						<h3>Add it by hand</h3>
						<p>
							In Studio, open <strong>Settings</strong>, then <strong>Elements</strong>, choose{' '}
							<strong>Add by URL</strong> and paste this URL:
						</p>
						<pre>
							<code>{libraryUrl}</code>
						</pre>
						<div className="actions">
							<button type="button" onClick={() => void copy(libraryUrl, 'URL')}>
								Copy URL
							</button>
						</div>
						<p>
							Or add it to <code>remotion.config.ts</code> with{' '}
							<Docs path="/config#addelementlibrary">
								<code>Config.addElementLibrary()</code>
							</Docs>
							.
						</p>
					</section>
				)}

				<p className="studio-fallback-status" role="status">
					{copied}
				</p>
				<nav aria-label="Remotion Studio guides">
					<Docs path="/studio/browse-elements">Browse and add Elements in Studio</Docs>
					<Docs path="/studio">About Remotion Studio</Docs>
				</nav>
			</div>
		</dialog>,
		document.body,
	);
}
