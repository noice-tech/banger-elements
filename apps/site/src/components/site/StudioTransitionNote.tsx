import {transitionsSection} from '../../data/transitions';

/**
 * Inside Remotion Studio's Browse Elements a transition page is a dead end: Studio can't install
 * it, and its iframe can't write to the clipboard. CSS shows this note only in Studio mode.
 */
export const StudioTransitionNote = ({path}: {path: string}) => (
	<p className="studio-note">
		{transitionsSection.studio}{' '}
		<a href={path} target="_blank" rel="noreferrer">
			Open in browser <span aria-hidden="true">↗</span>
		</a>
	</p>
);
