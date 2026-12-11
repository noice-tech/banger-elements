import {Link} from 'react-router';
import {StudioTransitionNote} from '../components/site/StudioTransitionNote';
import {useHoverPlay} from '../components/site/media';
import {transitions, transitionsSection, type TransitionEntry} from '../data/transitions';
import {pageMeta, transitionPath, type PageHandle} from '../lib/site';
import {media} from '../lib/media';

export const handle: PageHandle = {pageClass: 'page-category'};

export const meta = () =>
	pageMeta({
		title: `${transitionsSection.title} for Remotion`,
		description: `${transitionsSection.description} Open one to play it and change its settings.`,
		path: '/transitions',
		image: media('share/sky-shift.jpg'),
		imageAlt: 'Sky Shift flying over a coastline between two scenes',
	});

const TransitionTile = ({entry}: {entry: TransitionEntry}) => {
	const {video, hoverProps} = useHoverPlay();
	return (
		<div className="tile-item" {...hoverProps}>
			<Link className="tile" to={transitionPath(entry.slug)}>
				<video
					ref={video}
					muted
					loop
					playsInline
					preload="none"
					poster={media(`posters/${entry.slug}.webp`)}
					aria-hidden="true"
				>
					<source src={media(`previews/${entry.slug}.webm`)} type="video/webm" />
				</video>
				<span className="tile-shade" aria-hidden="true"></span>
				<span className="tile-copy">
					<span className="tile-title">{entry.title}</span>
					<span className="tile-tagline">{entry.tagline}</span>
				</span>
			</Link>
		</div>
	);
};

export default function TransitionsPage() {
	return (
		<div className="wrap">
			<header className="page-hero">
				<h1>
					{transitionsSection.title} <span className="tone">for Remotion.</span>
				</h1>
				<p className="lede">
					{transitionsSection.description} Transitions aren't Elements, so Studio can't add them.
					Open one to play it and change its settings, then download the file into your project.
				</p>
				<StudioTransitionNote path="/transitions" />
			</header>
			<section className="collection-category" aria-labelledby="transitions">
				<h2 id="transitions" className="sr-only">
					{transitionsSection.title}
				</h2>
				<div className="collection-grid">
					{transitions.map((entry) => (
						<TransitionTile key={entry.slug} entry={entry} />
					))}
				</div>
			</section>
		</div>
	);
}
