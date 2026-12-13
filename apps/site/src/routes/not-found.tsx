import {Link} from 'react-router';
import {pageMeta} from '../lib/site';
import {
	button,
	buttonSize,
	lede,
	pageBottom,
	pageHero,
	pageHeroTitle,
	wrap,
} from '../components/ui';

export const meta = () =>
	pageMeta({
		title: 'Page not found',
		description: 'This page does not exist. Browse the Banger Elements collection instead.',
		path: '/404',
		noindex: true,
	});

export default function NotFound() {
	return (
		<div className={`${wrap} ${pageBottom}`}>
			<header className={pageHero}>
				<h1 className={pageHeroTitle}>
					Page not found. <span className="text-tone">Try the collection.</span>
				</h1>
				<p className={lede}>The page you asked for does not exist or has moved.</p>
				<p>
					<Link className={`${button} ${buttonSize.md}`} to="/">
						Browse elements
					</Link>
				</p>
			</header>
		</div>
	);
}
