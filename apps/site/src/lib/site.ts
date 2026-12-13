import type {MetaDescriptor} from 'react-router';
import {media} from './media';

export const SITE = 'https://banger-elements.dev';
const SITE_NAME = 'Banger Elements';
export const GITHUB = 'https://github.com/noice-tech/banger-elements';

export const elementPath = (slug: string) => `/elements/${slug}`;
export const transitionPath = (slug: string) => `/transitions/${slug}`;

const DESCRIPTION_LIMIT = 160;

const summary = (text: string) => {
	if (text.length <= DESCRIPTION_LIMIT) return text;
	const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [text];
	let result = '';
	for (const sentence of sentences) {
		if ((result + sentence).trimEnd().length > DESCRIPTION_LIMIT) break;
		result += sentence;
	}
	return result.trimEnd() || `${text.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
};

const absolute = (path: string) => new URL(path, SITE).href;

export const breadcrumbs = (trail: readonly (readonly [name: string, path: string])[]) => ({
	'@context': 'https://schema.org',
	'@type': 'BreadcrumbList',
	itemListElement: [['Home', '/'] as const, ...trail].map(([name, path], index) => ({
		'@type': 'ListItem',
		position: index + 1,
		name,
		item: absolute(path),
	})),
});

const publisher = {'@type': 'Organization', name: 'Noice Tech', url: 'https://noice.tech/'};

export const siteSchema = (description: string) => ({
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	name: SITE_NAME,
	url: absolute('/'),
	description,
	publisher,
});

export const sourceSchema = ({
	name,
	description,
	path,
	image,
	source,
}: {
	name: string;
	description: string;
	path: string;
	image: string;
	source: string;
}) => ({
	'@context': 'https://schema.org',
	'@type': 'SoftwareSourceCode',
	name,
	description,
	url: absolute(path),
	image,
	codeRepository: GITHUB,
	codeSampleType: 'full solution',
	programmingLanguage: 'TypeScript',
	runtimePlatform: 'Remotion',
	license: 'https://opensource.org/licenses/MIT',
	isAccessibleForFree: true,
	sameAs: `${GITHUB}/blob/main/${source}`,
	author: publisher,
});

export const pageMeta = ({
	title,
	description: fullDescription,
	path,
	image = media('share/site.jpg'),
	imageAlt = 'A grid of Banger Elements visualizers, shaders and effects',
	markdown = '/llms.txt',
	payload,
	schema = [],
	noindex = false,
}: {
	title: string;
	description: string;
	path: string;
	image?: string;
	imageAlt?: string;
	markdown?: string;
	payload?: string;
	schema?: object[];
	noindex?: boolean;
}): MetaDescriptor[] => {
	const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
	const description = summary(fullDescription);
	const canonical = absolute(path);
	const imageUrl = absolute(image);
	return [
		{title: fullTitle},
		{name: 'description', content: description},
		...(noindex
			? [{name: 'robots', content: 'noindex'}]
			: [{tagName: 'link', rel: 'canonical', href: canonical}]),
		{property: 'og:type', content: 'website'},
		{property: 'og:locale', content: 'en_US'},
		{property: 'og:title', content: title},
		{property: 'og:description', content: description},
		{property: 'og:url', content: canonical},
		{property: 'og:site_name', content: SITE_NAME},
		{property: 'og:image', content: imageUrl},
		{property: 'og:image:type', content: 'image/jpeg'},
		{property: 'og:image:width', content: '1200'},
		{property: 'og:image:height', content: '630'},
		{property: 'og:image:alt', content: imageAlt},
		{name: 'twitter:card', content: 'summary_large_image'},
		{name: 'twitter:title', content: title},
		{name: 'twitter:description', content: description},
		{name: 'twitter:image', content: imageUrl},
		{name: 'twitter:image:alt', content: imageAlt},
		{
			tagName: 'link',
			rel: 'alternate',
			type: 'text/markdown',
			href: markdown,
			title: 'Markdown for coding agents',
		},
		...(payload
			? [
					{
						tagName: 'link',
						rel: 'alternate',
						type: 'application/vnd.remotion.element+json',
						href: payload,
					} satisfies MetaDescriptor,
				]
			: []),
		...schema.map((entry) => ({'script:ld+json': entry}) as MetaDescriptor),
	];
};

export const GL_DOCS = 'https://www.remotion.dev/docs/gl-options#selecting-the-renderer-backend';
