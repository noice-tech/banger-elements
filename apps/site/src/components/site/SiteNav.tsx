import type {ReactNode} from 'react';
import {Link, useLocation} from 'react-router';
import {elementCategories, elements} from '../../data/elements';
import {transitionsSection} from '../../data/transitions';
import {elementPath} from '../../lib/site';

export const SiteNav = ({
	className,
	label,
	children,
}: {
	className: string;
	label: string;
	children?: ReactNode;
}) => {
	const current = useLocation().pathname.replace(/\/$/, '') || '/';
	const activeCategory =
		elementCategories.find((category) => current === `/${category.id}`)?.id ??
		elements.find((entry) => current === elementPath(entry.slug))?.category;
	const transitionsActive = current === '/transitions' || current.startsWith('/transitions/');
	return (
		<nav className={className} aria-label={label}>
			{elementCategories.map((category) => (
				<Link
					key={category.id}
					to={`/${category.id}`}
					aria-current={activeCategory === category.id ? 'page' : undefined}
				>
					{category.title}
				</Link>
			))}
			<span className="nav-divider" aria-hidden="true"></span>
			<Link
				className="nav-transitions"
				to="/transitions"
				aria-current={transitionsActive ? 'page' : undefined}
			>
				{transitionsSection.title}
			</Link>
			{children}
		</nav>
	);
};
