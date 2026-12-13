import {Link, useLocation} from 'react-router';
import {elementCategories, elements} from '../../data/elements';
import {transitionsSection} from '../../data/transitions';
import {GITHUB, elementPath} from '../../lib/site';

const styles = {
	bar: {
		nav: 'flex items-center gap-[0.15rem] max-md:hidden',
		link: 'text-[0.875rem] hover:text-fg hover:bg-white/5',
		divider: 'self-center w-px h-4 mx-[0.35rem] bg-line-strong',
	},
	menu: {
		nav: 'absolute top-[calc(100%+0.6rem)] right-0 grid min-w-52 p-[0.4rem] rounded-md bg-surface-2 shadow-raised',
		link: 'justify-between min-h-11 rounded-[10px] text-[0.95rem]',
		divider: 'h-px my-[0.3rem] mx-3 bg-line',
	},
} as const;

export const SiteNav = ({variant, label}: {variant: keyof typeof styles; label: string}) => {
	const current = useLocation().pathname.replace(/\/$/, '') || '/';
	const activeCategory =
		elementCategories.find((category) => current === `/${category.id}`)?.id ??
		elements.find((entry) => current === elementPath(entry.slug))?.category;
	const transitionsActive = current === '/transitions' || current.startsWith('/transitions/');
	const style = styles[variant];
	const link = `inline-flex items-center gap-[0.35rem] py-[0.45rem] px-3 rounded-full text-fg-2 no-underline transition-colors duration-150 aria-[current=page]:text-fg aria-[current=page]:bg-white/8 ${style.link}`;
	return (
		<nav className={style.nav} aria-label={label}>
			{elementCategories.map((category) => (
				<Link
					key={category.id}
					className={link}
					to={`/${category.id}`}
					aria-current={activeCategory === category.id ? 'page' : undefined}
				>
					{category.title}
				</Link>
			))}
			<span className={`${style.divider} studio:hidden`} aria-hidden="true"></span>
			<Link
				className={`${link} studio:hidden`}
				to="/transitions"
				aria-current={transitionsActive ? 'page' : undefined}
			>
				{transitionsSection.title}
			</Link>
			{variant === 'menu' ? (
				<a className={`${link} studio:hidden`} href={GITHUB}>
					GitHub
				</a>
			) : null}
		</nav>
	);
};
