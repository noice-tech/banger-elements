import {lazy, Suspense} from 'react';
import {Link, data, type MetaArgs} from 'react-router';
import {ClientOnly} from '../components/client-only';
import {highlightCode} from '../components/highlight';
import {StudioTransitionNote} from '../components/site/studio-transition-note';
import {GitHubIcon} from '../components/site/github-icon';
import {downloadCommand, packagesCommand, transitionUsage} from '../data/transition-guide';
import {transitions, transitionsSection} from '../data/transitions';
import {GITHUB, GL_DOCS, breadcrumbs, pageMeta, sourceSchema, transitionPath} from '../lib/site';
import type {Route} from './+types/transition';
import {media} from '../lib/media';
import {ReferenceSection} from '../components/site/reference-section';
import {stage, stagePlaceholder} from '../components/preview/styles';
import {measure, pageBottom, pageTop, prose, wrap} from '../components/ui';

const TransitionPreview = lazy(() => import('../components/transitions/transition-preview'));

const entryFor = (slug: string | undefined) => transitions.find((entry) => entry.slug === slug);

export const loader = ({params}: Route.LoaderArgs) => {
	if (!entryFor(params.slug)) throw data('Transition not found', {status: 404});
	return null;
};

export const meta = ({params}: MetaArgs) => {
	const entry = entryFor(params.slug);
	if (!entry) return [{title: 'Transition not found | Banger Elements'}];
	const title = `${entry.title} transition for Remotion`;
	const path = transitionPath(entry.slug);
	const image = media(`share/${entry.slug}.jpg`);
	return pageMeta({
		title,
		description: entry.description,
		path,
		image,
		imageAlt: `${entry.title}: ${entry.tagline}`,
		markdown: `${path}.md`,
		schema: [
			breadcrumbs([
				[transitionsSection.title, '/transitions'],
				[entry.title, path],
			]),
			sourceSchema({
				name: title,
				description: entry.description,
				path,
				image,
				source: `packages/elements/src/elements/${entry.slug}/${entry.slug}.tsx`,
			}),
		],
	});
};

const imagery = `skyShift({
  images: [
    {src: staticFile('aerial/start-700m.jpg'), x: -350, y: -197, width: 700, height: 394},
    {src: staticFile('aerial/start-1800m.jpg'), x: -900, y: -506, width: 1800, height: 1012},
    {src: staticFile('aerial/overview.jpg'), x: -6000, y: -3375, width: 12000, height: 6750},
    {src: staticFile('aerial/end-1800m.jpg'), x: 4100, y: 1494, width: 1800, height: 1012},
    {src: staticFile('aerial/end-700m.jpg'), x: 4650, y: 1803, width: 700, height: 394},
  ],
});`;

export default function TransitionPage({params}: Route.ComponentProps) {
	const entry = entryFor(params.slug)!;
	const source = `packages/elements/src/elements/${entry.slug}/${entry.slug}.tsx`;
	const guide = `${GITHUB}/blob/main/packages/elements/src/elements/${entry.slug}/README.md`;
	const controlsId = `${entry.slug}-preview-controls`;
	const markdown = `${transitionPath(entry.slug)}.md`;
	const fallback = (
		<div className={stage} data-preview>
			<div className={stagePlaceholder} role="status" aria-label="Loading preview"></div>
		</div>
	);

	return (
		<>
			<div className={wrap}>
				<header className={`${pageTop} pb-7`}>
					<h1
						id="_top"
						className="text-[clamp(2.5rem,5.5vw,4.5rem)] leading-[0.98] tracking-[-0.05em]"
					>
						{entry.title}
					</h1>
					<p className="mt-[0.7rem] text-tone text-[clamp(1.05rem,1.6vw,1.3rem)] tracking-[-0.01em]">
						{entry.tagline}
					</p>
					<StudioTransitionNote path={transitionPath(entry.slug)} />
				</header>
				<div className="grid grid-cols-[minmax(0,1fr)_21.5rem] items-start gap-5 max-lg:grid-cols-[minmax(0,1fr)_19rem] max-md:grid-cols-1">
					<div className="sticky top-[calc(var(--spacing-header)+1rem)] min-w-0 max-md:static">
						<ClientOnly fallback={fallback}>
							{() => (
								<Suspense fallback={fallback}>
									<TransitionPreview controlsTargetId={controlsId} />
								</Suspense>
							)}
						</ClientOnly>
						<section
							className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 pt-5 max-sm:grid-cols-1"
							aria-label={`${entry.title} installation`}
						>
							<div className="flex flex-wrap items-center justify-end gap-x-5 max-sm:justify-start [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[0.45rem] [&_a]:min-h-[42px] [&_a]:text-fg-2 [&_a]:text-[0.875rem] [&_a]:no-underline [&_a:hover]:text-fg">
								<a href={`/transitions/${entry.slug}.tsx`} download={`${entry.slug}.tsx`}>
									Download TSX <span aria-hidden="true">↓</span>
								</a>
								<a href={`${GITHUB}/blob/main/${source}`} target="_blank" rel="noreferrer">
									<GitHubIcon /> Source
								</a>
								<a href={markdown}>Guide for agents</a>
							</div>
							<p className="col-span-full mt-2 text-fg-3 text-[0.8rem] leading-[1.6]">
								{entry.title} is a transition, not an Element, so Studio can't install it. Download
								the file and use it in code.
							</p>
						</section>
					</div>
					<aside
						className="sticky top-[calc(var(--spacing-header)+1rem)] max-h-[calc(100vh-var(--spacing-header)-2rem)] overflow-auto rounded-lg bg-surface shadow-[0_0_0_1px_var(--color-line)] [scrollbar-width:thin] [scrollbar-color:var(--color-surface-3)_transparent] max-md:static max-md:max-h-none"
						aria-label={`${entry.title} preview settings`}
					>
						<div id={controlsId} className="empty:hidden"></div>
					</aside>
				</div>
			</div>

			<div className={`${wrap} ${pageBottom} mt-[clamp(3.5rem,7vw,5.5rem)]`}>
				<p className={measure}>{entry.description}</p>
				<div className={`${prose} ${measure}`}>
					<h2 id="how-to-use">How to use</h2>
					<p>
						Use Remotion {entry.minRemotionVersion} or newer. Download the file into{' '}
						<code>src/</code>, then install its dependencies.
					</p>
					<pre>
						<code>{`${downloadCommand(entry.slug)}\n${packagesCommand(entry.packages)}`}</code>
					</pre>
					<p>
						Pass <code>{entry.name}()</code> as the presentation of a transition. Copy code in the
						preview settings fills in the settings you picked.
					</p>
					<pre>
						<code
							dangerouslySetInnerHTML={{
								__html: highlightCode(transitionUsage(entry.name, entry.slug)),
							}}
						/>
					</pre>
					<ul>
						<li>
							Use <code>linearTiming</code>. The camera has its own easing, and a spring would ease
							it a second time.
						</li>
						<li>3 to 5 seconds works best. Below 2 seconds the zoom steps blur together.</li>
						<li>
							Set <code>premountFor</code> on the incoming sequence. Otherwise the preview stalls on
							the first frame of the transition.
						</li>
					</ul>
					<p>
						Using a coding agent? Click Copy prompt for an agent in the preview settings, or give
						the agent the link to <a href={markdown}>{entry.slug}.md</a>.
					</p>

					<h2 id="your-own-imagery">Your own aerial photos</h2>
					<p>
						Pass <code>images</code> to fly over your own photos. Each image has a position and size
						in one shared coordinate system, in any unit you like, with <code>y</code> pointing
						down. The transition starts in the largest view that fits inside the first image and
						lands in the last one. Where no photo covers the view, the generated world fills in.
					</p>
					<pre>
						<code dangerouslySetInnerHTML={{__html: highlightCode(imagery)}} />
					</pre>
					<p>
						The aerial look comes from nested frames. Each frame shows the previous one from about
						2.5 times higher, centered on the same spot, around both the start and the end. About 8
						frames are enough, and many map services return each one in a single request. Remote
						images need CORS, and most imagery needs a credit. Read the{' '}
						<a href={guide} target="_blank" rel="noreferrer">
							full guide
						</a>{' '}
						for map services that return frames like this and their licences.
					</p>

					<ReferenceSection id="controls" title="Key controls">
						<ul>
							{entry.controls.map((control) => (
								<li key={control}>{control}</li>
							))}
						</ul>
						<p>
							Pass <code>audio</code> the URL of the track you play under the composition.{' '}
							{entry.title} reads the track but does not play it, and every reaction fades out
							before the first and last frame. The camera path never depends on audio.
						</p>
					</ReferenceSection>
					<ReferenceSection id="limitations" title="Before you render">
						<aside>{entry.limitation}</aside>
						<p>
							If the render fails with a WebGL error, switch the renderer to ANGLE. In Studio, click
							Render, open the Other tab and set <strong>OpenGL render backend</strong> to{' '}
							<code>angle</code>.
						</p>
						<p>
							To make that the default, add this line to <code>remotion.config.ts</code>. See{' '}
							<a href={GL_DOCS} target="_blank" rel="noreferrer">
								Remotion's OpenGL renderer docs
							</a>{' '}
							for the other backends.
						</p>
						<pre>
							<code
								dangerouslySetInnerHTML={{
									__html: highlightCode("Config.setChromiumOpenGlRenderer('angle');"),
								}}
							/>
						</pre>
						<p>
							If renders time out, raise <strong>delayRender() timeout</strong> in the same tab or
							lower <code>detail</code> and <code>motionBlur</code>.
						</p>
					</ReferenceSection>
					<p>
						<Link to="/transitions">All {transitionsSection.title.toLowerCase()}</Link>
					</p>
				</div>
			</div>
		</>
	);
}
