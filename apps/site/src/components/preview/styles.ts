/** Tailwind class lists for the preview settings panel and the stage the Player sits on. */

export const panel = 'min-w-0 p-[1.1rem] text-[0.8rem]';
export const panelHeading = 'flex items-center justify-between gap-4 mb-4';
export const panelTitle = 'text-[0.9rem] font-semibold tracking-[-0.01em]';

/** Reset, Remove image and Use demo track. */
export const smallButton =
	'min-h-8 px-3 border border-line-strong rounded-full bg-transparent text-fg-2 text-[0.74rem] cursor-pointer enabled:hover:text-fg enabled:hover:border-white/22 disabled:opacity-50 disabled:cursor-default';

export const tabs =
	'grid auto-cols-fr grid-flow-col gap-0.5 mb-5 p-[3px] rounded-full bg-canvas border border-line';
export const tab =
	'min-h-8 px-2 border-0 rounded-full bg-transparent text-fg-3 text-[0.78rem] cursor-pointer hover:text-fg-2 aria-selected:bg-surface-3 aria-selected:text-fg max-[600px]:min-h-10';

export const fields = 'grid grid-cols-1 gap-[0.95rem] max-md:grid-cols-2 max-sm:grid-cols-1';

export const label = 'grid content-center gap-2 m-0 text-fg-2 text-[0.78rem]';
/** The first line of a label: its name, with the current value on the right. */
export const labelHead = 'flex items-center justify-between gap-2';
export const output = 'text-fg text-[0.72rem] leading-[normal] tabular-nums';
export const input =
	'w-full min-w-0 min-h-9 py-[0.45rem] px-[0.65rem] border border-line-strong rounded-sm bg-canvas text-fg disabled:opacity-55 max-[600px]:min-h-11 max-[600px]:text-[16px]';
export const fileInput =
	'w-full min-w-0 p-0 border-0 bg-transparent text-fg-3 text-[0.74rem] disabled:opacity-55 file:min-h-8 file:mr-[0.7rem] file:px-[0.85rem] file:border file:border-line-strong file:rounded-full file:bg-surface-3 file:text-fg file:cursor-pointer hover:file:border-white/22 max-[600px]:min-h-11 max-[600px]:text-[16px]';

const disclosure = 'mt-[1.4rem] pt-[0.9rem] border-t border-line';
const summary = 'min-h-7 text-fg-2 text-[0.78rem] cursor-pointer';
export const advanced = `group/advanced ${disclosure}`;
export const advancedSummary = `${summary} group-open/advanced:mb-[0.8rem]`;
export const exportSection = `min-w-0 max-w-full ${disclosure}`;
export const exportSummary = summary;
export const exportCode =
	'w-full min-w-0 max-w-full max-h-60 mt-[0.8rem] p-[0.7rem] overflow-auto rounded-sm bg-canvas font-mono text-[0.7rem] leading-[1.7]';

/** Ends the site's scoped base styles, so the Element renders as in a user's project. */
export const stage =
	'group/stage flex justify-center overflow-hidden rounded-md bg-stage text-[#eef0f7] shadow-raised [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-accent-hi [&_button:focus-visible]:rounded-[8px]';
export const stagePlaceholder =
	'w-full aspect-video bg-[radial-gradient(circle_at_50%_50%,rgb(255_255_255/0.04),transparent_40%),var(--color-stage)]';
/** Fades the Player in once its first frame is ready. */
export const stagePlayer =
	'opacity-0 transition-opacity duration-400 ease-[ease-out] group-data-[ready=true]/stage:opacity-100';
