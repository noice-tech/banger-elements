import {Link} from 'react-router';
import {Collection} from '../components/site/Collection';
import {PlayVideo} from '../components/site/PlayVideo';
import {elements} from '../data/elements';
import {shaderDetails} from '../data/shader-updates';
import {pageMeta, type PageHandle} from '../lib/site';

const pitch =
	'Visualizers and shaders for Remotion that react to your music, plus effects to wrap them in.';
const added = ['wet-glass', ...Object.keys(shaderDetails)].map((slug) =>
	elements.find((entry) => entry.slug === slug)!,
);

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
					<h1 id="hero-title">
						Audio-reactive{' '}
						<span className="halo-word">
							<span className="halo-word-glow" aria-hidden="true">
								<PlayVideo
									muted
									loop
									playsInline
									preload="auto"
									tabIndex={-1}
									disablePictureInPicture
									onPlaying={(event) => event.currentTarget.toggleAttribute('data-playing', true)}
								>
									<source src="/hero/word.webm" type="video/webm" />
								</PlayVideo>
							</span>
							visuals
						</span>{' '}
						for Remotion.
					</h1>
					<p className="lede">
						Visualizers and shaders that react to your music, plus effects to wrap them in.
					</p>
					<div className="announce">
						<Link
							className="announce-link"
							to="/elements/wet-glass"
							aria-label={`Wet Glass and ${added.length - 1} shaders`}
						>
							<span className="deck" aria-hidden="true">
								{added.map((entry, index) => (
									<img
										key={entry.slug}
										src={`/posters/icons/${entry.slug}.webp`}
										alt=""
										width="32"
										height="18"
										decoding="async"
										style={{'--i': index} as React.CSSProperties}
									/>
								))}
							</span>
							<span className="announce-text">
								<strong>Wet Glass</strong> and {added.length - 1} shaders
							</span>
						</Link>
					</div>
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
