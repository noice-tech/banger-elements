import {Collection} from '../components/site/Collection';
import {pageMeta, type PageHandle} from '../lib/site';

const pitch = 'Audio-reactive visuals for Remotion.';

export const handle: PageHandle = {pageClass: 'page-home'};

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
			<section className="hero" aria-labelledby="hero-title">
				<div className="wrap hero-copy">
					<h1 id="hero-title">Customizable audio-reactive visuals</h1>
					<p className="lede">Tweak it here, drop it into your video, then make it your own.</p>
				</div>
			</section>

			<section className="section" id="collection" aria-label="Elements">
				<div className="wrap">
					<Collection />
				</div>
			</section>
		</>
	);
}
