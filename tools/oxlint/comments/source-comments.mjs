const GLSL =
	/\b(?:uniform|varying|precision\s+(?:high|medium|low)p|gl_FragColor|gl_Position)\b|#version\b|\b(?:void|float|int|bool|[biu]?vec[234]|mat[234])\s+\w+\s*\([^)]*\)\s*\{/;

function glslComments(raw, offset) {
	const comments = [];
	let index = 0;
	while (index < raw.length) {
		if (raw.startsWith('//', index)) {
			const lineEnd = raw.indexOf('\n', index);
			const end = lineEnd === -1 ? raw.length : lineEnd;
			comments.push({
				kind: 'Line',
				value: raw.slice(index + 2, end),
				start: offset + index,
				end: offset + end,
			});
			index = end;
		} else if (raw.startsWith('/*', index)) {
			const close = raw.indexOf('*/', index + 2);
			const end = close === -1 ? raw.length : close + 2;
			const value = raw.slice(index + 2, close === -1 ? raw.length : close);
			comments.push({kind: 'Block', value, start: offset + index, end: offset + end});
			index = end;
		} else {
			index += 1;
		}
	}
	return comments;
}

export function visitComments(context, check) {
	const {sourceCode} = context;
	const shaderComments = [];
	return {
		TemplateLiteral(node) {
			if (!GLSL.test(node.quasis.map((quasi) => quasi.value.raw).join(''))) return;
			for (const quasi of node.quasis) {
				const offset = sourceCode.text.indexOf(quasi.value.raw, quasi.start);
				for (const comment of glslComments(quasi.value.raw, offset)) {
					shaderComments.push({...comment, glsl: true});
				}
			}
		},
		'Program:exit'() {
			const comments = sourceCode.getAllComments().map((comment) => ({
				kind: comment.type,
				value: comment.value,
				start: comment.start,
				end: comment.end,
				glsl: false,
			}));
			check([...comments, ...shaderComments].sort((a, b) => a.start - b.start));
		},
	};
}
