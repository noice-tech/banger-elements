import {Link} from 'react-router';
import {elementCategories} from '../../data/elements';
import {transitionsSection} from '../../data/transitions';
import {GITHUB} from '../../lib/site';
import {Brand} from './brand';

const row = 'max-w-[calc(1360px+2*var(--spacing-gutter))] mx-auto px-gutter';
const heading = 'mb-[0.85rem] text-fg-3 text-[0.75rem] leading-[normal]';
const link = 'block py-[0.3rem] text-fg-2 text-[0.9rem] no-underline hover:text-fg';

export const SiteFooter = () => (
	<footer className="border-t border-line pt-[clamp(3rem,6vw,4.5rem)] studio:hidden">
		<div
			className={`${row} grid grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)] gap-12 max-md:grid-cols-1`}
		>
			<div>
				<Brand />
				<p className="max-w-[30ch] mt-[1.1rem] text-fg-2 text-[0.9rem] leading-[1.6]">
					Audio-reactive visuals for Remotion.
				</p>
			</div>
			<nav className="grid grid-cols-3 gap-8 max-sm:grid-cols-2" aria-label="Footer">
				<div>
					<p className={heading}>Collection</p>
					{elementCategories.map((category) => (
						<Link key={category.id} className={link} to={`/${category.id}`}>
							{category.title}
						</Link>
					))}
					<Link className={link} to="/transitions">
						{transitionsSection.title}
					</Link>
				</div>
				<div>
					<p className={heading}>Resources</p>
					<a className={link} href="/llms.txt">
						llms.txt for agents
					</a>
				</div>
				<div>
					<p className={heading}>Elsewhere</p>
					<a className={link} href={GITHUB}>
						GitHub
					</a>
					<a className={link} href="https://banger.show/">
						banger.show
					</a>
					<a className={link} href="https://www.remotion.dev/">
						Remotion
					</a>
				</div>
			</nav>
		</div>
		<div
			className={`${row} flex flex-wrap justify-between gap-4 mt-[clamp(3rem,6vw,4.5rem)] py-[1.6rem] border-t border-line text-fg-3 text-[0.75rem] leading-[normal]`}
		>
			<span>
				Made by{' '}
				<a className="text-fg-2 no-underline hover:text-fg" href="https://noice.tech/">
					noice.tech
				</a>
			</span>
		</div>
	</footer>
);
