import {Collection} from '../components/site/collection';
import {pageMeta} from '../lib/site';
import {wrap} from '../components/ui';

const pitch = 'Audio-reactive visuals for Remotion.';

export const meta = () =>
	pageMeta({
		title: 'Banger Elements | Audio-reactive visuals for Remotion',
		description: pitch,
		path: '/',
		markdown: '/index.md',
	});

export default function Home() {
	return (
		<>
			<section
				className="pt-[clamp(1.75rem,3.5vw,2.5rem)] studio:hidden"
				aria-labelledby="hero-title"
			>
				<div className={`${wrap} grid justify-items-start`}>
					<h1
						id="hero-title"
						className="text-[clamp(2rem,3.6vw,3rem)] leading-none tracking-[-0.055em] max-sm:text-[clamp(1.75rem,8vw,2.25rem)]"
					>
						Customizable audio-reactive visuals
					</h1>
					<p className="max-w-[52rem] mt-[0.6rem] text-fg-2 text-base leading-[1.6] text-pretty">
						Tweak it here, drop it into your video, then make it your own.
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
