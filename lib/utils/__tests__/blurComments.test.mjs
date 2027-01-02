import { describe, it } from 'node:test';

import blurComments from '../blurComments.mjs';

describe('blurComments', () => {
	it('replaces a comment with as many spaces', (t) => {
		t.assert.strictEqual(blurComments('foo /* a */ bar'), 'foo         bar');
	});

	it('replaces each comment', (t) => {
		t.assert.strictEqual(blurComments('/**/foo/* a */'), '    foo       ');
	});

	it('ignores a comment in a string', (t) => {
		t.assert.strictEqual(blurComments('"/* a */"/**/'), '"/* a */"    ');
	});

	it('ignores a comment in an unquoted URL', (t) => {
		t.assert.strictEqual(blurComments('url(/*.png) /**/'), 'url(/*.png)     ');
	});

	it('returns a source without comments', (t) => {
		t.assert.strictEqual(blurComments('foo bar'), 'foo bar');
	});
});
