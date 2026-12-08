import {lazy, Suspense} from 'react';
import {Link, data, type MetaArgs} from 'react-router';
import {ClientOnly} from '../components/ClientOnly';
import {highlightCode} from '../components/highlight';
import {GitHubIcon} from '../components/site/GitHubIcon';
import {
	agentPrompt,
	downloadCommand,
	packagesCommand,
	transitionUsage,
} from '../data/transition-guide';
import {transitions, transitionsSection} from '../data/transitions';
import {GITHUB, pageMeta, transitionPath, type PageHandle} from '../lib/site';
import type {Route} from './+types/transition';

const TransitionPreview = lazy(() => import('../components/transitions/TransitionPreview'));

const entryFor = (slug: string | undefined) => transitions.find((entry) => entry.slug === slug);

export const loader = ({params}: Route.LoaderArgs) => {
	if (!entryFor(params.slug)) throw data('Transition not found', {status: 404});
	return null;
};

export const handle: PageHandle = {pageClass: 'page-element'};

export const meta = ({params}: MetaArgs) => {
	const entry = entryFor(params.slug);
	if (!entry) return [{title: 'Transition not found | Banger Elements'}];
	return pageMeta({
		title: `${entry.title} transition for Remotion`,
		description: entry.description,
		path: transitionPath(entry.slug),
		image: `/share/${entry.slug}.jpg`,
		imageAlt: `${entry.title}: ${entry.tagline}`,
		markdown: `${transitionPath(entry.slug)}.md`,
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
	const prompt = agentPrompt({entry, seconds: 4, call: `${entry.name}()`, reactsToAudio: false});
	const fallback = (
		<div className="preview-block">
			<div className="preview-stage">
				<div className="preview-placeholder" role="status" aria-label="Loading preview"></div>
			</div>
		</div>
	);

	return (
		<>
			<div className="wrap wrap-wide">
				<header className="element-head">
					<h1 id="_top">{entry.title}</h1>
					<p className="element-tagline">{entry.tagline}</p>
				</header>
				<div className="element-workbench">
					<div className="element-preview">
						<ClientOnly fallback={fallback}>
							{() => (
								<Suspense fallback={fallback}>
									<TransitionPreview controlsTargetId={controlsId} />
								</Suspense>
							)}
						</ClientOnly>
						<section className="preview-install" aria-label={`${entry.title} installation`}>
							<div className="source-links">
								<a href={`/transitions/${entry.slug}.tsx`} download={`${entry.slug}.tsx`}>
									Download TSX <span aria-hidden="true">↓</span>
								</a>
								<a href={`${GITHUB}/blob/main/${source}`} target="_blank" rel="noreferrer">
									<GitHubIcon /> Source
								</a>
								<a href={markdown}>Guide for agents</a>
							</div>
							<p className="install-note">
								{entry.title} is a presentation for TransitionSeries, not an Element, so Studio
								can't install it. Download the file into your project and pass it to a transition in
								code, or have a coding agent do it with the prompt under How to use.
							</p>
						</section>
					</div>
					<aside className="element-config" aria-label={`${entry.title} preview settings`}>
						<div id={controlsId} className="controls-slot"></div>
					</aside>
				</div>
			</div>

			<div className="wrap element-docs">
				<p className="element-description">{entry.description}</p>
				<div className="prose">
					<h2 id="how-to-use">How to use</h2>
					<h3 id="with-an-agent">With a coding agent</h3>
					<p>
						Paste this prompt into Claude Code, Codex, Cursor or another coding agent, and name your
						two scenes. The agent reads the{' '}
						<a href={markdown}>
							<code>{entry.slug}.md</code>
						</a>{' '}
						guide, downloads the file, installs the packages and turns the two scenes into a{' '}
						<code>TransitionSeries</code>. Copy prompt for an agent in the preview settings fills in
						the settings you picked.
					</p>
					<pre className="prompt">
						<code>{prompt}</code>
					</pre>
					<h3 id="by-hand">By hand</h3>
					<ol>
						<li>
							Download <code>{entry.slug}.tsx</code> into your project. Save it next to your
							composition if that is not in <code>src/</code>.
							<pre>
								<code>{downloadCommand(entry.slug)}</code>
							</pre>
						</li>
						<li>
							Install the two packages it uses, at the same version as <code>remotion</code>.
							<pre>
								<code>{packagesCommand}</code>
							</pre>
						</li>
						<li>
							Pass <code>{entry.name}()</code> as the presentation of a transition. Copy code in the
							preview settings fills in the settings you picked.
						</li>
					</ol>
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
							Set <code>premountFor</code> on the incoming sequence, so its scene mounts before the
							transition starts. Otherwise the preview stalls on the first frame of the transition.
						</li>
						<li>
							Leave <code>motionBlur</code> off on the <code>TransitionSeries.Transition</code>.{' '}
							{entry.title} blurs along its own camera path.
						</li>
						<li>
							The first frame matches the outgoing scene and the last frame matches the incoming
							scene, so neither cut jumps.
						</li>
					</ul>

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

					<details className="reference-section" open>
						<summary>
							<h2 id="controls">Key controls</h2>
						</summary>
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
					</details>
					<details className="reference-section" open>
						<summary>
							<h2 id="limitations">Before you render</h2>
						</summary>
						<aside className="limitation">{entry.limitation}</aside>
						<p>
							If the transition renders blank or reports a WebGL error, add <code>--gl=angle</code>{' '}
							to your <code>remotion render</code> command. See{' '}
							<a href="https://www.remotion.dev/docs/gl-options">Remotion's OpenGL options</a>. If
							renders time out, raise <code>--timeout</code> or lower <code>detail</code> and{' '}
							<code>motionBlur</code>.
						</p>
					</details>
					<p>
						<Link to="/transitions">All {transitionsSection.title.toLowerCase()}</Link>
					</p>
				</div>
			</div>
		</>
	);
}
