import {transitionsSection} from '../../data/transitions';

export const StudioTransitionNote = ({path}: {path: string}) => (
	<p className="hidden studio:block max-w-xl mt-5 py-[0.8rem] px-4 rounded-md bg-surface-2 text-fg-2 text-[0.875rem] leading-[1.6]">
		{transitionsSection.studio}{' '}
		<a className="text-fg whitespace-nowrap" href={path} target="_blank" rel="noreferrer">
			Open in browser <span aria-hidden="true">↗</span>
		</a>
	</p>
);
