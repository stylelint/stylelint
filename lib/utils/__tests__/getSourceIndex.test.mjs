import { describe, it } from 'node:test';

import postcss from 'postcss';
import postcssLess from 'postcss-less';
import postcssScss from 'postcss-scss';
import sugarss from 'sugarss';

import getSourceIndex, { isInlineCommentInSource } from '../getSourceIndex.mjs';
import setRuleSelector from '../setRuleSelector.mjs';

describe('getSourceIndex', () => {
	it('returns the same index for a block comment', (t) => {
		const node = postcss.parse('a, /* foo */\nb {}').first;

		t.assert.strictEqual(getSourceIndex(node, 13), 13);
	});

	it('returns the same index for a node without raws', (t) => {
		const node = postcssScss.parse('// foo').first;

		t.assert.strictEqual(getSourceIndex(node, 3), 3);
	});

	it('returns the same index before an inline comment', (t) => {
		const node = postcssScss.parse('a { color: red // foo\n; }').first.first;

		t.assert.strictEqual(getSourceIndex(node, 0), 0);
		t.assert.strictEqual(getSourceIndex(node, 7), 7);
	});

	it('converts an index after an inline comment in postcss-less', (t) => {
		const source = 'a, // foo\nb {}';
		const node = postcssLess.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('b')), source.indexOf('b'));
	});

	it('converts an index after an inline comment in postcss-scss', (t) => {
		const source = 'a, // foo\nb {}';
		const node = postcssScss.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('b')), source.indexOf('b'));
	});

	it('converts an index after an inline comment in sugarss', (t) => {
		const source = 'a, // foo\nb\n  top: 0';
		const node = sugarss.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('b')), source.indexOf('b'));
	});

	it('converts the indices in a declaration value with an inline comment', (t) => {
		const source = 'transition: top 1s, // foo\n left 2s';
		const node = postcssScss.parse(`a { ${source}; }`).first.first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('1')), source.indexOf('1'));
		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('2')), source.indexOf('2'));
	});

	it('converts the indices in at-rule params with an inline comment', (t) => {
		const source = '@container (width > 1px) and // foo\n (height > 2px) {}';
		const node = postcssScss.parse(source).first;

		t.assert.strictEqual(
			getSourceIndex(node, node.toString().indexOf('and')),
			source.indexOf('and'),
		);
		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('2')), source.indexOf('2'));
	});

	it('converts an index after several inline comments', (t) => {
		const source = 'a, // foo\nb, // bar\ni {}';
		const node = postcssScss.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('i')), source.indexOf('i'));
	});

	it('converts an index after an inline comment that contains block comment delimiters', (t) => {
		const source = 'a, // */ foo /*\nb {}';
		const node = postcssScss.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('b')), source.indexOf('b'));
	});

	it('converts the index of the end of an inline comment', (t) => {
		const source = 'a, // foo\nb {}';
		const node = postcssScss.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('\n')), source.indexOf('\n'));
	});

	it('converts an index after the selector', (t) => {
		const source = 'a, // foo\nb {}';
		const node = postcssScss.parse(source).first;

		t.assert.strictEqual(getSourceIndex(node, node.toString().indexOf('{')), source.indexOf('{'));
	});

	it('returns the same index for a Less variable, whose params are the source text', (t) => {
		const node = postcssLess.parse('@foo: 1, // foo\n 2;').first;

		t.assert.strictEqual(getSourceIndex(node, 17), 17);
	});

	it('converts an index counted before a fix', (t) => {
		const source = 'a, // foo\nb {}';
		const node = postcssScss.parse(source).first;
		const index = node.toString().indexOf('b');

		t.assert.strictEqual(getSourceIndex(node, index), source.indexOf('b'));

		setRuleSelector(node, 'main, /* foo*/\nb');

		t.assert.strictEqual(getSourceIndex(node, index), source.indexOf('b'));
	});
});

describe('isInlineCommentInSource', () => {
	it('tells an inline comment from a block comment', (t) => {
		const node = postcssScss.parse('a, // foo\nb, /* bar */\ni {}').first;
		const raw = node.toString();

		t.assert.strictEqual(isInlineCommentInSource(node, raw.indexOf('/* foo')), true);
		t.assert.strictEqual(isInlineCommentInSource(node, raw.indexOf('/* bar')), false);
	});

	it('returns false for a node without inline comments', (t) => {
		const node = postcssScss.parse('a, /* foo */\nb {}').first;

		t.assert.strictEqual(isInlineCommentInSource(node, 3), false);
	});
});
