import {Collection} from '../components/site/Collection';
import {PlayVideo} from '../components/site/PlayVideo';
import {pageMeta, type PageHandle} from '../lib/site';
import {media} from '../lib/media';

const pitch =
	'Visualizers and shaders for Remotion that react to your music, plus effects to wrap them in.';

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
									<source src={media('hero/word.webm')} type="video/webm" />
								</PlayVideo>
							</span>
							visuals
						</span>{' '}
						for Remotion.
					</h1>
					<p className="lede">
						Visualizers and shaders that react to your music, plus effects to wrap them in.
					</p>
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
