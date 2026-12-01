import {createRequire} from 'node:module';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath, URL} from 'node:url';
import {reactRouter} from '@react-router/dev/vite';
import {defineConfig} from 'vite';

const mediaUtils = path.join(
	path.dirname(createRequire(import.meta.url).resolve('@remotion/media-utils/package.json')),
	'dist/esm/index.mjs',
);
const port = Number(process.env.PORT ?? 3300);

export default defineConfig({
	publicDir: 'static',
	plugins: [reactRouter()],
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
