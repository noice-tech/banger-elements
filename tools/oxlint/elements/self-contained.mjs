// Based on: https://github.com/remotion-dev/remotion/blob/main/packages/template-element-library/eslint/self-contained.mjs
import {importVisitors, staticString} from './ast.mjs';

export default {
	meta: {
		type: 'problem',
		docs: {
			description: 'Keep copied Element source independent of project files.',
			url: 'https://www.remotion.dev/docs/elements/libraries#1-share-the-element-source',
		},
		schema: [],
		messages: {
			import:
				"Elements are installed as one source file. Inline local code and pass assets through props instead of importing project files or aliases. Package imports must also be declared in the Element's dependencies.",
		},
	},
	create(context) {
		return importVisitors(context.sourceCode, (node) => {
			const value = staticString(node, context.sourceCode);
			if (value === null || !/^(?:@[\w.-]+\/)?[\w-]+(?:[./][\w.-]+)*(?:\/[^\s]*)?$/.test(value)) {
				context.report({node, messageId: 'import'});
			}
		});
	},
};
