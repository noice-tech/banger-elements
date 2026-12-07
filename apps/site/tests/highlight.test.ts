import assert from 'node:assert/strict';
import test from 'node:test';
import {highlightCode} from '../src/components/highlight';

test('the highlighter escapes the source it colors', () => {
	const html = highlightCode(`<Halo playAudio title="a & b" />\n// <script>`);
	assert.ok(!html.includes('<Halo') && !html.includes('<script>'));
	assert.ok(html.includes('&lt;<span class="tc">Halo</span>'));
	assert.ok(html.includes('<span class="tp">playAudio</span>'));
	assert.ok(html.includes('&amp;'));
	assert.ok(html.includes('<span class="tm">// &lt;script&gt;</span>'));
});
