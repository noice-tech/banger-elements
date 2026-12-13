import {definePlugin} from '@oxlint/plugins';
import assetsAsProps from './assets-as-props.mjs';
import editableText from './editable-text.mjs';
import interactiveName from './interactive-name.mjs';
import noGlobalStyles from './no-global-styles.mjs';
import selfContained from './self-contained.mjs';

export default definePlugin({
	meta: {name: 'elements'},
	rules: {
		'assets-as-props': assetsAsProps,
		'editable-text': editableText,
		'interactive-name': interactiveName,
		'no-global-styles': noGlobalStyles,
		'self-contained': selfContained,
	},
});
