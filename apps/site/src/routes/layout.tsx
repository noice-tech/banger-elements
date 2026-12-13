import {Outlet} from 'react-router';
import {SiteFooter} from '../components/site/site-footer';
import {SiteHeader} from '../components/site/site-header';

export default function SiteLayout() {
	return (
		<>
			<a
				className="absolute -top-[100px] left-4 z-100 py-[0.6rem] px-4 rounded-full bg-fg text-canvas text-[0.875rem] no-underline focus:top-3"
				href="#main"
			>
				Skip to content
			</a>
			<SiteHeader />
			<main id="main">
				<Outlet />
			</main>
			<SiteFooter />
		</>
	);
}
