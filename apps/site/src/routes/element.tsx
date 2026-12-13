import {lazy, Suspense} from 'react';
import {Link, data, useLoaderData, type MetaArgs} from 'react-router';
import {ClientOnly} from '../components/client-only';
import {highlightCode} from '../components/highlight';
import type {PreviewKind} from '../components/preview/examples';
import {GitHubIcon} from '../components/site/github-icon';
import {elementPayloadHtml, elementPayloadMimeType} from '../data/element-payloads';
import {controlHints} from '../data/control-hints';
import type {Credit, CreditSource} from '../data/credits';
import {elementCategories, elements} from '../data/elements';
import {media} from '../lib/media';
import {GITHUB, GL_DOCS, breadcrumbs, elementPath, pageMeta, sourceSchema} from '../lib/site';
import type {Route} from './+types/element';
import {ReferenceSection} from '../components/site/reference-section';
import {stage, stagePlaceholder} from '../components/preview/styles';
import {measure, pageTop, prose, wrap} from '../components/ui';

const Preview = lazy(() => import('../components/preview'));

const entryFor = (slug: string | undefined) => elements.find((entry) => entry.slug === slug);

export const loader = ({params}: Route.LoaderArgs) => {
	const entry = entryFor(params.slug);
	if (!entry) throw data('Element not found', {status: 404});
	return {payloadHtml: elementPayloadHtml(entry.slug)};
};

export const meta = ({params}: MetaArgs) => {
	const entry = entryFor(params.slug);
	if (!entry) return [{title: 'Element not found | Banger Elements'}];
	const category = elementCategories.find(({id}) => id === entry.category)!;
	const title = `${entry.title} ${category.kind} for Remotion`;
	const path = elementPath(entry.slug);
	const image = media(`share/${entry.slug}.jpg`);
	return pageMeta({
		title,
		description: entry.description,
		path,
		image,
		imageAlt: `${entry.title}: ${entry.tagline}`,
		markdown: `${path}.md`,
		payload: `/elements/${entry.slug}.json`,
		schema: [
			breadcrumbs([
				[category.title, `/${category.id}`],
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

const SourceLink = ({source}: {source: CreditSource}) => (
	<>
		<a
			className="text-inherit decoration-current underline-offset-2 hover:text-fg-2"
			href={source.url}
			target="_blank"
			rel="noreferrer"
		>
			{source.work ? `"${source.work}"` : 'a shader'}
		</a>
		, © {source.author}
	</>
);

const Credits = ({credit}: {credit: Credit}) => (
	<p className="col-span-full mt-3 text-fg-3 text-[0.75rem] leading-normal opacity-75">
		Remixed from <SourceLink source={credit.original} />.
		{credit.includes?.map((source) => (
			<span key={source.url}>
				{' '}
				Also uses <SourceLink source={source} />.
			</span>
		))}
	</p>
);

export default function ElementPage({params}: Route.ComponentProps) {
	const {payloadHtml} = useLoaderData<typeof loader>();
	const entry = entryFor(params.slug)!;
	const isWrapper = entry.category === 'effects';
	const wrapperName = entry.name;
	const bypassKey = entry.slug === 'wet-glass' ? 'amount' : 'strength';
	const bypassValues: Record<string, number> = {'wet-glass': 0.65, vhs: 1};
	const wrapperExample = `import {${wrapperName}} from './${entry.slug}.element';
import {Space} from './space.element';
import {Halo} from './halo.element';

// Install Space and Halo separately, or use your existing content.
<${wrapperName} width={1280} height={720} ${bypassKey}={${bypassValues[entry.slug] ?? 0.75}}>
  <Space playAudio={false} style={{position: 'absolute', inset: 0}} />
  <Halo playAudio style={{position: 'absolute', inset: 0}} />
</${wrapperName}>`;
	const category = elementCategories.find(({id}) => id === entry.category)!;
	const fillHint =
		'Shaders fill the composition by default. Change this to install the Element at a fixed size.';
	const hints = {
		...controlHints[entry.slug],
		...(entry.category === 'shaders' && {width: fillHint, height: fillHint}),
	};
	const featured: readonly string[] = category.featured;
	const rank = (slug: string) =>
		featured.includes(slug) ? featured.indexOf(slug) : featured.length;
	const siblings = elements
		.filter((element) => element.category === entry.category)
		.sort((a, b) => rank(a.slug) - rank(b.slug));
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
				</header>
				<div className="grid grid-cols-[minmax(0,1fr)_21.5rem] items-start gap-5 max-lg:grid-cols-[minmax(0,1fr)_19rem] max-md:grid-cols-1">
					<div className="sticky top-[calc(var(--spacing-header)+1rem)] min-w-0 max-md:static">
						<ClientOnly fallback={fallback}>
							{() => (
								<Suspense fallback={fallback}>
									<Preview
										key={entry.slug}
										slug={entry.slug as PreviewKind}
										hints={hints}
										editable
										installTargetId={`${entry.slug}-studio-actions`}
										remotionNew={!isWrapper}
										controlsTargetId={`${entry.slug}-preview-controls`}
									/>
								</Suspense>
							)}
						</ClientOnly>
						<section
							className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 pt-5 max-sm:grid-cols-1"
							aria-label={`${entry.title} installation`}
						>
							<script
								type={elementPayloadMimeType}
								dangerouslySetInnerHTML={{__html: payloadHtml}}
							/>
							<div id={`${entry.slug}-studio-actions`}></div>
							<div className="flex flex-wrap items-center justify-end gap-x-5 max-sm:justify-start [&_a]:inline-flex [&_a]:items-center [&_a]:gap-[0.45rem] [&_a]:min-h-[42px] [&_a]:text-fg-2 [&_a]:text-[0.875rem] [&_a]:no-underline [&_a:hover]:text-fg">
								<a
									href={`${GITHUB}/blob/main/packages/elements/src/elements/${entry.slug}/${entry.slug}.tsx`}
									target="_blank"
									rel="noreferrer"
								>
									<GitHubIcon /> Source
								</a>
							</div>
							{isWrapper && (
								<p className="col-span-full mt-2 text-fg-3 text-[0.8rem] leading-[1.6]">{`Installs the wrapper only, not the demo. After confirming in Studio, move your existing JSX inside <${wrapperName}> in code. Inserting it as a sibling does not apply the effect.`}</p>
							)}
							{entry.credit && <Credits credit={entry.credit} />}
						</section>
					</div>
					<aside
						className="sticky top-[calc(var(--spacing-header)+1rem)] max-h-[calc(100vh-var(--spacing-header)-2rem)] overflow-auto rounded-lg bg-surface shadow-[0_0_0_1px_var(--color-line)] [scrollbar-width:thin] [scrollbar-color:var(--color-surface-3)_transparent] max-md:static max-md:max-h-none"
						aria-label={`${entry.title} preview settings`}
					>
						<div id={`${entry.slug}-preview-controls`} className="empty:hidden"></div>
					</aside>
				</div>
			</div>

			<div className={`${wrap} mt-[clamp(3.5rem,7vw,5.5rem)]`}>
				<p className={measure}>{entry.description}</p>
				<div className={`${prose} ${measure}`}>
					{isWrapper && (
						<>
							<h2 id="after-installation">After installation</h2>

							<p>
								Confirm installation in Studio, then wrap the Elements you want to affect in{' '}
								<code>
									&lt;{wrapperName}&gt;…&lt;/{wrapperName}&gt;
								</code>
								. The wrapper is empty until you add children; it does not automatically wrap
								selected layers. The preview's visualizers and title are demo content, not bundled
								dependencies.
							</p>
							<pre>
								<code dangerouslySetInnerHTML={{__html: highlightCode(wrapperExample)}} />
							</pre>
							<p>
								Match child dimensions to the wrapper and position stacked layers absolutely. Each
								Element keeps its own Sequence; moving the wrapper moves the group. Select the
								wrapper in Studio for effect controls. Set <code>{bypassKey}</code> to zero for a
								clean bypass.
							</p>
						</>
					)}
					<ReferenceSection id="caveats" title="Caveats">
						<p>When stacking elements, let only one play audio.</p>
						{entry.renderer === 'WebGL2' && (
							<>
								<p>
									If the render fails with a WebGL error, switch the renderer to ANGLE. In Studio,
									click Render, open the Other tab and set <strong>OpenGL render backend</strong> to{' '}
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
							</>
						)}
					</ReferenceSection>
				</div>
			</div>

			<section className={`${wrap} my-[clamp(4.5rem,9vw,7rem)]`} aria-labelledby="sibling-heading">
				<div className="p-[1.1rem] rounded-lg bg-surface shadow-[0_0_0_1px_var(--color-line)]">
					<h2 id="sibling-heading" className="m-0 text-fg text-base font-semibold">
						All {category.title.toLowerCase()}
					</h2>
					<ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-0.5 mt-[0.85rem] mb-0 p-0 overflow-auto list-none [scrollbar-width:thin] [scrollbar-color:var(--color-surface-3)_transparent]">
						{siblings.map((element) => (
							<li key={element.slug}>
								<Link
									className="flex items-center gap-[0.8rem] p-[0.35rem] rounded-[10px] text-fg-2 text-[0.9rem] no-underline hover:bg-surface-2 hover:text-fg aria-[current=page]:bg-surface-3 aria-[current=page]:text-fg"
									to={elementPath(element.slug)}
									aria-current={element.slug === entry.slug ? 'page' : undefined}
								>
									<img
										className="w-14 h-8 rounded-[6px] object-cover bg-stage"
										src={media(`posters/${element.slug}.webp`)}
										alt=""
										width="96"
										height="54"
										loading="lazy"
										decoding="async"
									/>
									<span>{element.title}</span>
								</Link>
							</li>
						))}
					</ul>
				</div>
			</section>
		</>
	);
}
