import type {DragEvent, Ref} from 'react';
import {Link} from 'react-router';
import {elementPath} from '../../lib/site';
import {useHoverPlay} from './media';
import {media} from '../../lib/media';

/** The tile wrapper is `group/item`, so the Use button can show while it is hovered or focused. */
export const tileItem = 'group/item relative';

/** A looping preview that links to an Element or transition page. */
export const TileCard = ({
	slug,
	to,
	title,
	tagline,
	video,
	onDragStart,
}: {
	slug: string;
	to: string;
	title: string;
	tagline: string;
	video: Ref<HTMLVideoElement>;
	onDragStart?: (event: DragEvent) => void;
}) => (
	<Link
		className="group/tile relative block aspect-video overflow-hidden isolate rounded-md bg-stage shadow-[0_0_0_1px_var(--color-line)] no-underline transition-shadow duration-200 hover:shadow-[0_0_0_1px_rgb(255_255_255/0.22)] focus-visible:outline-offset-2"
		to={to}
		draggable={onDragStart ? true : undefined}
		onDragStart={onDragStart}
	>
		<video
			ref={video}
			className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out motion-safe:group-hover/tile:scale-[1.035]"
			muted
			loop
			playsInline
			preload="none"
			poster={media(`posters/${slug}.webp`)}
			aria-hidden="true"
		>
			<source src={media(`previews/${slug}.webm`)} type="video/webm" />
		</video>
		<span
			className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.7),rgb(0_0_0/0)_52%)] pointer-events-none"
			aria-hidden="true"
		></span>
		<span className="absolute right-22 bottom-[0.9rem] left-4 grid gap-[0.15rem]">
			<span className="text-base font-[550] tracking-[-0.015em] [text-shadow:0_1px_12px_rgb(0_0_0/0.5)]">
				{title}
			</span>
			<span className="overflow-hidden text-white/72 text-[0.8rem] whitespace-nowrap text-ellipsis opacity-0 translate-y-1 transition-[opacity,translate] duration-220 ease-out group-hover/tile:opacity-100 group-hover/tile:translate-y-0 group-focus-visible/tile:opacity-100 group-focus-visible/tile:translate-y-0 max-sm:opacity-100 max-sm:translate-y-0">
				{tagline}
			</span>
		</span>
	</Link>
);

export const ElementTile = ({
	slug,
	title,
	tagline,
	hidden,
	sending,
	sent,
	onWarm,
	onUse,
	onDrag,
}: {
	slug: string;
	title: string;
	tagline: string;
	hidden: boolean;
	sending: boolean;
	sent: boolean;
	onWarm: () => void;
	onUse: (button: HTMLButtonElement) => void;
	onDrag: (event: DragEvent) => void;
}) => {
	const {video, hoverProps} = useHoverPlay();
	return (
		<div
			className={tileItem}
			hidden={hidden}
			{...hoverProps}
			onPointerEnter={(event) => {
				onWarm();
				hoverProps.onPointerEnter(event);
			}}
			onFocus={() => {
				onWarm();
				hoverProps.onFocus();
			}}
		>
			<TileCard
				slug={slug}
				to={elementPath(slug)}
				title={title}
				tagline={tagline}
				video={video}
				onDragStart={onDrag}
			/>
			<button
				className="absolute right-3 bottom-3 min-w-16 h-[30px] px-3 border-0 rounded-full bg-white text-[#0b0b12] font-medium text-[0.8rem] leading-none cursor-pointer shadow-[0_2px_10px_rgb(0_0_0/0.35)] transition-[opacity,background-color] duration-160 hover:bg-[#e9e9ee] disabled:cursor-wait pointer-fine:opacity-0 pointer-fine:pointer-events-none pointer-fine:group-hover/item:opacity-100 pointer-fine:group-hover/item:pointer-events-auto pointer-fine:group-focus-within/item:opacity-100 pointer-fine:group-focus-within/item:pointer-events-auto pointer-fine:aria-busy:opacity-100 pointer-fine:aria-busy:pointer-events-auto"
				type="button"
				aria-label={`Use ${title} in Studio`}
				aria-busy={sending || undefined}
				disabled={sending}
				onClick={(event) => onUse(event.currentTarget)}
			>
				{sent ? 'Sent' : 'Use'}
			</button>
		</div>
	);
};
