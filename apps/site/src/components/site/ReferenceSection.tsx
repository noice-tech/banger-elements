import type {ReactNode} from 'react';

/** A docs section whose heading opens and closes it, with a chevron on the right. */
export const ReferenceSection = ({
	id,
	title,
	children,
}: {
	id: string;
	title: string;
	children: ReactNode;
}) => (
	<details className="group/reference mt-10 pt-4 border-t border-line" open>
		<summary className="flex items-center justify-between min-h-12 mb-2 list-none cursor-pointer [&::-webkit-details-marker]:hidden after:size-2 after:mr-[0.4rem] after:border-r-[1.5px] after:border-b-[1.5px] after:border-fg-3 after:-rotate-45 after:transition-transform after:duration-200 after:content-[''] group-open/reference:after:rotate-45">
			<h2 id={id} className="m-0!">
				{title}
			</h2>
		</summary>
		{children}
	</details>
);
