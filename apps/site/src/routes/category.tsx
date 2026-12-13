import {useLocation, type MetaArgs} from 'react-router';
import {Collection} from '../components/site/collection';
import {elementCategories} from '../data/elements';
import {breadcrumbs, pageMeta} from '../lib/site';
import {media} from '../lib/media';
import {lede, pageBottom, pageHero, pageHeroTitle, wrap} from '../components/ui';

const categoryAt = (pathname: string) =>
	elementCategories.find(({id}) => pathname.replace(/\/$/, '') === `/${id}`)!;

export const meta = ({location}: MetaArgs) => {
	const category = categoryAt(location.pathname);
	return pageMeta({
		title: category.heading,
		description: `${category.description} Open one to play it and change its settings, then add it to Remotion Studio.`,
		path: `/${category.id}`,
		image: media(`share/${category.id}.jpg`),
		imageAlt: `A grid of Banger Elements ${category.title.toLowerCase()}`,
		markdown: `/${category.id}.md`,
		schema: [breadcrumbs([[category.title, `/${category.id}`]])],
	});
};

export default function CategoryPage() {
	const category = categoryAt(useLocation().pathname);
	return (
		<div className={`${wrap} ${pageBottom}`}>
			<header className={pageHero}>
				<h1 className={pageHeroTitle}>{category.heading}</h1>
				<p className={`${lede} mt-[0.6rem]`}>{category.description}</p>
			</header>
			<Collection category={category.id} />
		</div>
	);
}
