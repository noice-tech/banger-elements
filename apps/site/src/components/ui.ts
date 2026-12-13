const gutter = 'mx-auto w-full px-gutter';
export const wrap = `${gutter} max-w-[calc(1200px+2*var(--spacing-gutter))]`;
export const wrapWide = `${gutter} max-w-[calc(1360px+2*var(--spacing-gutter))]`;
export const wrapDocs = `${gutter} max-w-[calc(46rem+2*var(--spacing-gutter))]`;

export const lede = 'text-fg-2 text-[clamp(1rem,1.25vw,1.125rem)] leading-[1.6] text-pretty';

export const pageHero = 'pt-[clamp(1.75rem,3.5vw,2.5rem)] pb-[clamp(1.25rem,2.5vw,1.75rem)]';
export const pageHeroTitle = 'text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] tracking-[-0.035em]';
export const pageBottom = 'pb-[clamp(4rem,8vw,6rem)]';

const buttonShape =
	'inline-flex items-center justify-center gap-[0.55rem] border rounded-full font-medium tracking-[-0.005em] leading-none no-underline whitespace-nowrap cursor-pointer transition-[background-color,border-color,color,translate] duration-160 active:not-disabled:translate-y-px disabled:opacity-45 disabled:cursor-wait';
export const buttonSize = {
	md: 'min-h-10 px-[1.05rem] text-[0.875rem]',
	lg: 'min-h-[42px] px-[1.2rem] text-[0.875rem]',
	header: 'min-h-[34px] px-[0.95rem] text-[0.82rem]',
} as const;
export const button = `${buttonShape} border-line-strong bg-surface-2 text-fg hover:not-disabled:bg-surface-3 hover:not-disabled:border-white/20`;
export const buttonPrimary = `${buttonShape} border-fg bg-fg text-canvas hover:not-disabled:bg-[color-mix(in_srgb,var(--color-fg)_86%,var(--color-canvas))] hover:not-disabled:border-transparent`;
export const actions = 'flex flex-wrap items-center gap-2';

export const controlNote = 'mt-3 text-fg-3 text-[0.74rem] leading-[1.6]';

/** Markdown-like docs written in JSX: headings, paragraphs, code, lists and links. */
export const prose = [
	'[&_h2]:mb-3 [&_h2]:text-[1.3rem] [&_h2]:tracking-[-0.02em] [&>h2]:mt-4',
	'[&_:is(p,li)]:text-fg-2 [&_:is(p,li)]:text-base [&_:is(p,li)]:leading-[1.7]',
	'[&_:is(p,pre,aside,ul)+p]:mt-4',
	'[&_a]:text-fg [&_a]:underline [&_a]:decoration-[color-mix(in_srgb,var(--color-accent-hi)_60%,transparent)] [&_a]:underline-offset-[3px] [&_a:hover]:decoration-accent-hi',
	'[&_code]:py-[0.12em] [&_code]:px-[0.4em] [&_code]:rounded-[6px] [&_code]:bg-surface-2 [&_code]:text-fg [&_code]:font-mono [&_code]:text-[0.85em] [&_code]:leading-[normal]',
	'[&_pre]:my-5 [&_pre]:py-[1.15rem] [&_pre]:px-[1.3rem] [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-raised [&_pre]:shadow-[0_0_0_1px_var(--color-line)]',
	'[&_pre_code]:p-0 [&_pre_code]:bg-transparent [&_pre_code]:text-fg-2 [&_pre_code]:text-[0.82rem] [&_pre_code]:leading-[1.75]',
	'[&_ul]:mt-1 [&_ul]:mb-4 [&_ul]:pl-[1.15rem] [&_li]:mb-[0.4rem] [&_li]:marker:text-fg-3',
].join(' ');
