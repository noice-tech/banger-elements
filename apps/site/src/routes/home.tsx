import {Collection} from '../components/site/collection';
import {pageMeta, siteSchema} from '../lib/site';
import {pageTop, wrap} from '../components/ui';

const pitch =
	'Free, open-source audio visualizers, shader backgrounds and effects for Remotion. Preview and tweak each one in the browser, then install it into your video.';

export const meta = () =>
	pageMeta({
		title: 'Banger Elements | Audio-reactive visuals for Remotion',
		description: pitch,
		path: '/',
		markdown: '/index.md',
		schema: [siteSchema(pitch)],
	});

export default function Home() {
	return (
		<>
			<section className={`${pageTop} studio:hidden`} aria-labelledby="hero-title">
				<div className={`${wrap} grid justify-items-start`}>
					<h1
						id="hero-title"
						className="text-[clamp(2rem,3.6vw,3rem)] leading-none tracking-[-0.055em] max-sm:text-[clamp(1.75rem,8vw,2.25rem)]"
					>
						Customizable audio-reactive visuals for Remotion
					</h1>
					<p className="max-w-[52rem] mt-[0.6rem] text-fg-2 text-base leading-[1.6] text-pretty">
						Music visualizers, shader backgrounds and effects. Tweak one here, drop it into your
						video, then make it your own.
					</p>
				</div>
			</section>

			<section
				className="pt-[clamp(1.25rem,2.5vw,1.75rem)] pb-[clamp(5rem,10vw,8.5rem)] studio:pt-[clamp(2rem,5vw,3rem)]"
				id="collection"
				aria-label="Elements"
			>
				<div className={wrap}>
					<Collection />
				</div>
			</section>
		</>
	);
}
