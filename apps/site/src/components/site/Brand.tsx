import {Link} from 'react-router';
import lockup from '../../assets/brand/banger-elements.svg?raw';

const mark = lockup.replace(
	'<svg ',
	'<svg class="block w-auto h-[37px] max-sm:h-[33px]" aria-hidden="true" focusable="false" ',
);

export const Brand = () => (
	<Link
		className="inline-flex shrink-0 text-fg no-underline"
		to="/"
		aria-label="Banger Elements home"
		dangerouslySetInnerHTML={{__html: mark}}
	/>
);
