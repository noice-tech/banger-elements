import {transitionMarkdown} from '../data/transition-guide';
import {transitions} from '../data/transitions';
import type {Route} from './+types/transition.md';

const readmes = import.meta.glob<string>('../../../../packages/elements/src/elements/*/README.md', {
	query: '?raw',
	import: 'default',
	eager: true,
});

export const loader = ({params}: Route.LoaderArgs) => {
	const entry = transitions.find(({slug}) => slug === params.slug);
	const readme =
		entry && readmes[`../../../../packages/elements/src/elements/${entry.slug}/README.md`];
	if (!entry || !readme) return new Response('Not found', {status: 404});
	return new Response(transitionMarkdown(entry, readme), {
		headers: {'Content-Type': 'text/markdown; charset=utf-8'},
	});
};
