import {useEffect, useRef} from 'react';
import {useLocation} from 'react-router';
import {GITHUB} from '../../lib/site';
import {ClientOnly} from '../client-only';
import StudioActions from '../studio-actions';
import {Brand} from './brand';
import {GitHubIcon} from './github-icon';
import {SiteNav} from './site-nav';

export const SiteHeader = () => {
	const menu = useRef<HTMLDetailsElement>(null);
	const {pathname} = useLocation();
	useEffect(() => {
		if (menu.current) menu.current.open = false;
	}, [pathname]);
	useEffect(() => {
		const close = (event: MouseEvent) => {
			if (menu.current?.open && !menu.current.contains(event.target as Node))
				menu.current.open = false;
		};
		document.addEventListener('click', close);
		return () => document.removeEventListener('click', close);
	}, []);
	return (
		<header className="sticky top-0 z-50 h-header border-b border-line bg-[rgb(7_8_12/0.72)] backdrop-blur-[16px] backdrop-saturate-150">
			<div className="flex items-center gap-8 max-w-[calc(1360px+2*var(--spacing-gutter))] h-full mx-auto px-gutter">
				<Brand />
				<SiteNav variant="bar" label="Main" />
				<div className="flex items-center gap-2 ml-auto">
					<a
						className="grid place-items-center size-9 rounded-full text-fg-2 transition-colors duration-150 hover:text-fg hover:bg-white/6 studio:hidden"
						href={GITHUB}
						aria-label="Banger Elements on GitHub"
					>
						<GitHubIcon />
					</a>
					<div className="relative max-sm:hidden">
						<ClientOnly>{() => <StudioActions />}</ClientOnly>
					</div>
					<details className="relative hidden max-md:block" ref={menu}>
						<summary
							className="grid place-items-center size-[38px] border border-line-strong rounded-full text-fg list-none cursor-pointer [&::-webkit-details-marker]:hidden"
							aria-label="Menu"
						>
							<svg
								width="18"
								height="18"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.6"
								aria-hidden="true"
							>
								<path d="M4 8h16M4 16h16" />
							</svg>
						</summary>
						<SiteNav variant="menu" label="Mobile" />
					</details>
				</div>
			</div>
		</header>
	);
};
