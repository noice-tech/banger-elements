import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath, URL} from 'node:url';
import {reactRouter} from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import {defineConfig, type Plugin} from 'vite';

const mediaUtils = path.join(
	path.dirname(createRequire(import.meta.url).resolve('@remotion/media-utils/package.json')),
	'dist/esm/index.mjs',
);
const port = Number(process.env.PORT ?? 3300);
const packageRoot = fileURLToPath(new URL('../../packages/elements', import.meta.url));

const sourceFor = (pathname: string) => {
	const element = /^\/elements\/([a-z0-9-]+)\.(json|tsx)$/.exec(pathname);
	if (element) {
		const [, slug, extension] = element;
		return extension === 'json'
			? path.join(packageRoot, 'dist', 'payloads', `${slug}.json`)
			: path.join(packageRoot, 'dist', 'elements', `${slug}.tsx`);
	}
	const transition = /^\/transitions\/([a-z0-9-]+)\.tsx$/.exec(pathname);
	if (transition) {
		const [, slug] = transition;
		return path.join(packageRoot, 'src', 'elements', slug!, `${slug}.tsx`);
	}
	return null;
};

const serveBuiltElementFiles = (): Plugin => ({
	name: 'element-files',
	apply: 'serve',
	configureServer(server) {
		server.middlewares.use(async (request, response, next) => {
			const file = sourceFor(request.url?.split('?')[0] ?? '');
			if (!file) return next();
			try {
				const body = await readFile(file);
				response.setHeader(
					'Content-Type',
					file.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8',
				);
				response.end(body);
			} catch {
				next();
			}
		});
	},
});

export default defineConfig({
	publicDir: 'static',
	plugins: [serveBuiltElementFiles(), tailwindcss(), reactRouter()],
	resolve: {
		alias: [
			{
				find: /^@remotion\/media-utils$/,
				replacement: fileURLToPath(
					new URL('./src/components/preview/media-utils.ts', import.meta.url),
				),
			},
			{find: '@banger/media-utils-original', replacement: mediaUtils},
		],
	},
	server: {host: '127.0.0.1', port},
	preview: {host: '127.0.0.1', port},
});
