import {StudioTransitionNote} from '../components/site/studio-transition-note';
import {TileCard, tileItem} from '../components/site/element-tile';
import {useHoverPlay} from '../components/site/media';
import {collectionGrid} from '../components/site/collection';
import {lede, pageBottom, pageHero, pageHeroTitle, wrap} from '../components/ui';
import {transitions, transitionsSection, type TransitionEntry} from '../data/transitions';
import {breadcrumbs, pageMeta, transitionPath} from '../lib/site';
import {media} from '../lib/media';

export const meta = () =>
	pageMeta({
		title: transitionsSection.heading,
		description: `${transitionsSection.description} Open one to play it and change its settings.`,
		path: '/transitions',
		image: media('share/sky-shift.jpg'),
		imageAlt: 'Sky Shift flying over a coastline between two scenes',
		schema: [breadcrumbs([[transitionsSection.title, '/transitions']])],
	});

const TransitionTile = ({entry}: {entry: TransitionEntry}) => {
	const {video, hoverProps} = useHoverPlay();
	return (
		<div className={tileItem} {...hoverProps}>
			<TileCard
				slug={entry.slug}
				to={transitionPath(entry.slug)}
				title={entry.title}
				tagline={entry.tagline}
				video={video}
			/>
		</div>
	);
};

export default function TransitionsPage() {
	return (
		<div className={`${wrap} ${pageBottom}`}>
			<header className={pageHero}>
				<h1 className={pageHeroTitle}>{transitionsSection.heading}</h1>
				<p className={`${lede} mt-[0.6rem] studio:hidden`}>{transitionsSection.description}</p>
				<StudioTransitionNote path="/transitions" />
			</header>
			<section aria-labelledby="transitions">
				<h2 id="transitions" className="sr-only">
					{transitionsSection.title}
				</h2>
				<div className={collectionGrid}>
					{transitions.map((entry) => (
						<TransitionTile key={entry.slug} entry={entry} />
					))}
				</div>
			</section>
		</div>
	);
}
