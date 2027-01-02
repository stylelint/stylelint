import assert from 'node:assert/strict';
import { it } from 'node:test';

import assignDisabledRanges from '../assignDisabledRanges.mjs';
import postcss from 'postcss';
import postcssLess from 'postcss-less';
import postcssScss from 'postcss-scss';
import stripIndent from '../testUtils/stripIndent.mjs';

it('no disabling', async (t) => {
	const result = await testDisableRanges('a {}');

	t.assert.deepStrictEqual(result.stylelint.disabledRanges, { all: [] });
});

it('disable without re-enabling', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				strictStart: true,
			},
		],
	});
});

it('disable and re-enable', async () => {
	const result = await testDisableRanges(
		`a {}
		/* stylelint-disable */
		b {}
		/* stylelint-enable */
		.foo {}`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable and re-enable twice', async () => {
	const result = await testDisableRanges(
		`a {}
		/* stylelint-disable */
		b {}
		/* stylelint-enable */
		.foo {}
		/* stylelint-disable */
		b {}
		/* stylelint-enable */
		.foo {}`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 6,
				end: 8,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable rule without re-enabling', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo-bar */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'foo-bar': [
			{
				start: 1,
				strictStart: true,
				end: undefined,
				strictEnd: undefined,
			},
		],
	});

	const result_2 = await testDisableRanges(
		`/* stylelint-disable selector-combinator-space-before */
		a {}`,
	);

	expectDisableRanges(result_2, {
		all: [],
		'selector-combinator-space-before': [
			{
				start: 1,
				strictStart: true,
				end: undefined,
				strictEnd: undefined,
			},
		],
	});
});

it('mixed disabling of specific and all rules, enabling of all', async () => {
	const result = await testDisableRanges(
		`a {}
		/* stylelint-disable foo-bar */
		b {}
		/* stylelint-enable */
		.foo {}
		/* stylelint-disable foo-bar,baz-maz */
		b {}
		/* stylelint-enable */
		.foo {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'foo-bar': [
			{
				start: 2,
				end: 4,
				strictStart: true,
				strictEnd: false,
			},
			{
				start: 6,
				end: 8,
				strictStart: true,
				strictEnd: false,
			},
		],
		'baz-maz': [
			{
				start: 6,
				end: 8,
				strictStart: true,
				strictEnd: false,
			},
		],
	});
});

it('disable rules with newline in rule list', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo-bar, hoo-hah,
		slime */
		b {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'foo-bar': [
			{
				start: 1,
				strictStart: true,
			},
		],
		'hoo-hah': [
			{
				start: 1,
				strictStart: true,
			},
		],
		slime: [
			{
				start: 1,
				strictStart: true,
			},
		],
	});
});

it('disable single line all rules', async () => {
	const result = await testDisableRanges('a {} /* stylelint-disable-line */');

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				end: 1,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable single line all rules, in a rule node', async () => {
	const result = await testDisableRanges(stripIndent`
		/* offset by one line */
		a,/* stylelint-disable-line */
		b/* stylelint-disable-line */,
		c,/* stylelint-disable-line */
		long-selector/* stylelint-disable-line */,
		/* stylelint-disable-line */long-selector,
		d(/* stylelint-disable-line */),
		e/* stylelint-disable-line */ {}
	`);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 3,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 4,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 6,
				end: 6,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 7,
				end: 7,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 8,
				end: 8,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable single line all rules, in an at rule node', async () => {
	const result = await testDisableRanges(stripIndent`
		/* offset by one line */
		@a/* stylelint-disable-line */
		/* stylelint-disable-line*/tty,
		tv/* stylelint-disable-line*/,
		(min-width: 20px/* stylelint-disable-line*/),
		screen,/* stylelint-disable-line*/
		print/* stylelint-disable-line*/ {}
	`);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 3,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 4,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 6,
				end: 6,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 7,
				end: 7,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable single line all rules, in a declaration node', async () => {
	const result = await testDisableRanges(stripIndent`
		.foo{
			/* stylelint-disable-line */
			a/* stylelint-disable-line */
			:/* stylelint-disable-line */
			b/* stylelint-disable-line */
			c/* stylelint-disable-line */
			/* stylelint-disable-line */d
			e(/* stylelint-disable-line */)
			;/* stylelint-disable-line*/
		}
	`);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 3,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 4,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 6,
				end: 6,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 7,
				end: 7,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 8,
				end: 8,
				strictStart: true,
				strictEnd: true,
			},
			{
				start: 9,
				end: 9,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable single line one rule', async () => {
	const result = await testDisableRanges('a {} /* stylelint-disable-line block-no-empty */');

	expectDisableRanges(result, {
		all: [],
		'block-no-empty': [
			{
				start: 1,
				end: 1,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable single line multiple rules', async () => {
	const result = await testDisableRanges(
		`b {}

		a {} /* stylelint-disable-line block-no-empty, blergh */`,
	);

	expectDisableRanges(result, {
		all: [],
		'block-no-empty': [
			{
				start: 3,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
		],
		blergh: [
			{
				start: 3,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable single line one rule and re-enable all', (t) => {
	return t.assert.rejects(
		testDisableRanges(
			`a {} /* stylelint-disable-line block-no-empty */
			/* stylelint-enable */`,
		),
		{ message: /No rules have been disabled/ },
	);
});

it('disable next line all rules', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable-next-line */
		a {} `,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable next line one rule', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable-next-line block-no-empty */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'block-no-empty': [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('disable next line multiple rules', async () => {
	const result = await testDisableRanges(
		`
		b {}

		/* stylelint-disable-next-line block-no-empty, blergh */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'block-no-empty': [
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
		],
		blergh: [
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('SCSS // line-disabling comment', async () => {
	const result = await testDisableRangesScss(
		`a {
			color: pink !important; // stylelint-disable-line declaration-no-important
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('Less // line-disabling comment', async () => {
	const result = await testDisableRangesLess(
		`a {
			color: pink !important; // stylelint-disable-line declaration-no-important
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('nested ranges all rule-specific', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo */
		/* stylelint-disable bar */
		/* stylelint-disable baz, hop */
		/* stylelint-enable bar */
		/* stylelint-enable foo, hop */
		/* stylelint-enable baz */`,
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
		],
		bar: [
			{
				start: 2,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
		],
		baz: [
			{
				start: 3,
				end: 6,
				strictStart: true,
				strictEnd: true,
			},
		],
		hop: [
			{
				start: 3,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('nested ranges all for all rules', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable */
		/* stylelint-enable bar */
		/* stylelint-disable bar */
		/* stylelint-enable */`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				end: 4,
				strictStart: true,
				strictEnd: true,
			},
		],
		bar: [
			{
				start: 1,
				end: 2,
				strictStart: false,
				strictEnd: true,
			},
			{
				start: 3,
				end: 4,
				strictStart: true,
				strictEnd: false,
			},
		],
	});
});

it('nested ranges disable rules enable all', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo */
		/* stylelint-disable bar, baz */
		/* stylelint-enable */`,
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				end: 3,
				strictStart: true,
				strictEnd: false,
			},
		],
		bar: [
			{
				start: 2,
				end: 3,
				strictStart: true,
				strictEnd: false,
			},
		],
		baz: [
			{
				start: 2,
				end: 3,
				strictStart: true,
				strictEnd: false,
			},
		],
	});
});

it('nested ranges mix disabling enabling all rules and specific rules', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable */
		/* stylelint-enable foo */
		/* stylelint-enable */
		/* stylelint-disable bar */`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
		],
		foo: [
			{
				start: 1,
				end: 2,
				strictStart: false,
				strictEnd: true,
			},
		],
		bar: [
			{
				start: 1,
				end: 3,
				strictStart: false,
				strictEnd: false,
			},
			{
				start: 4,
				strictStart: true,
				strictEnd: undefined,
				end: undefined,
			},
		],
	});
});

it('nested ranges another mix', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable */
		/* stylelint-enable bar */
		/* stylelint-enable foo */
		/* stylelint-disable foo */
		/* stylelint-enable */`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				end: 5,
				strictStart: true,
				strictEnd: true,
			},
		],
		bar: [
			{
				start: 1,
				end: 2,
				strictStart: false,
				strictEnd: true,
			},
		],
		foo: [
			{
				start: 1,
				end: 3,
				strictStart: false,
				strictEnd: true,
			},
			{
				start: 4,
				end: 5,
				strictStart: true,
				strictEnd: false,
			},
		],
	});
});

it('disable line for all rules after disabling all', (t) => {
	return t.assert.rejects(
		testDisableRanges(
			`/* stylelint-disable */
			a {} /* stylelint-disable-line */`,
		),
		{ message: /All rules have already been disabled/ },
	);
});

it('disable line for one rule after disabling all', (t) => {
	return t.assert.rejects(
		testDisableRanges(
			`/* stylelint-disable */
			a {} /* stylelint-disable-line foo */`,
		),
		{ message: /All rules have already been disabled/ },
	);
});

it('disable line for rule after disabling rule', async (t) => {
	await t.assert.rejects(
		testDisableRanges(
			`/* stylelint-disable foo */
			a {} /* stylelint-disable-line foo */`,
		),
		{ message: /"foo" has already been disabled/ },
	);
});

it('disable all twice on the same line', async (t) => {
	await t.assert.rejects(testDisableRanges('/* stylelint-disable */ /* stylelint-disable */'), {
		message: /All rules have already been disabled/,
	});
});

it('disable rule twice on the same line', async (t) => {
	await t.assert.rejects(
		testDisableRanges('/* stylelint-disable foo */ /* stylelint-disable foo*/'),
		{ message: /"foo" has already been disabled/ },
	);
});

it('disable rule twice in the same comment', async (t) => {
	await t.assert.rejects(testDisableRanges('/* stylelint-disable foo, foo */'), {
		message: /Duplicate rule name "foo"/,
	});
});

it('enable all without disabling any', async (t) => {
	await t.assert.rejects(testDisableRanges('/* stylelint-enable */'), {
		message: /No rules have been disabled/,
	});
});

it('enable rule without disabling any', async (t) => {
	await t.assert.rejects(testDisableRanges('/* stylelint-enable foo */'), {
		message: /"foo" has not been disabled/,
	});
});

it('enable rule without disabling rule', async (t) => {
	await t.assert.rejects(
		testDisableRanges(
			`/* stylelint-disable */
			/* stylelint-enable bar */
			/* stylelint-enable foo */
			/* stylelint-disable foo */
			/* stylelint-enable bar */
			/* stylelint-enable */`,
		),
		{ message: /"bar" has not been disabled/ },
	);
});

// Command comment descriptions.

it('disable (with description) without re-enabling', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable -- Description */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
	});
});

it('disable and re-enable (with descriptions)', async () => {
	const result = await testDisableRanges(
		`a {}
		/* stylelint-disable -- Description */
		b {}
		/* stylelint-enable -- Description */
		.foo {}`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 2,
				end: 4,
				strictStart: true,
				strictEnd: true,
				description: 'Description',
			},
		],
	});
});

it('disable rule (with description) without re-enabling', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo-bar -- Description */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'foo-bar': [
			{
				start: 1,
				strictStart: true,
				end: undefined,
				strictEnd: undefined,
				description: 'Description',
			},
		],
	});
});

it('disable rules (with description) with newline in rule list', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo-bar, hoo-hah,
		slime -- Description */
		b {}`,
	);

	expectDisableRanges(result, {
		all: [],
		'foo-bar': [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
		'hoo-hah': [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
		slime: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
	});
});

it('disable rules (with description) with * at the start of each line', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo,
		 * bar
		 * --
		 * Description */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
		bar: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
	});
});

it('disable rules (with description) with * at the end of a line', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo, bar *
		 * -- Description             */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
		bar: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
	});
});

it('disable (with description) in a JSDoc-style comment', async () => {
	const result = await testDisableRanges(
		`/*
		 * stylelint-disable
		 * -- Description
		 */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
	});
});

it('disable rule (with description) with a closing **/', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo -- Description **/
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				strictStart: true,
				description: 'Description',
			},
		],
	});
});

it('disable rule (with empty description)', async () => {
	const result = await testDisableRanges(
		`/* stylelint-disable foo -- */
		a {}`,
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				strictStart: true,
				description: '',
			},
		],
	});
});

it('disable comments without source location', async () => {
	const result = postcss()
		.use((root) => {
			// Insert nodes without a `source` value.
			root.append({ text: 'b /* stylelint-disable-line */ {}' });
			root.append({ text: 'c { color: rgb(255 0 /* stylelint-disable-line */ 0); }' });
			root.append({ text: '@media (width: 400px /* stylelint-disable-line */) d {} }' });
			root.append({ text: '/* stylelint-disable */' });
			root.append({ text: 'e {}' });
		})
		.process(
			`/* stylelint-disable */
			a {}
			/* stylelint-enable */`,
			{ from: undefined },
		);

	result.stylelint = { disabledRanges: {} };
	assignDisabledRanges(result.root, result);

	expectDisableRanges(result, {
		all: [
			{
				start: 1,
				end: 3,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('SCSS // line-disabling comment (with description)', async () => {
	const result = await testDisableRangesScss(
		`a {
			color: pink !important; // stylelint-disable-line declaration-no-important -- Description
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
				description: 'Description',
			},
		],
	});
});

it('SCSS // disable next-line comment (with multi-line description)', async () => {
	const result = await testDisableRangesScss(
		`a {
			// stylelint-disable-next-line declaration-no-important
			// --
			// Long-winded description
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
				description: 'Long-winded description',
			},
		],
	});
});

it('SCSS // disable comment (with // comment after blank line)', async () => {
	const result = await testDisableRangesScss(
		`a {
			// stylelint-disable declaration-no-important

			// Unrelated
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				strictStart: true,
			},
		],
	});
});

it('SCSS // disable comment (with // comment immediately after)', async () => {
	const result = await testDisableRangesScss(
		`a {
			// stylelint-disable declaration-no-important
			// Unrelated
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				strictStart: true,
			},
		],
	});
});

it('SCSS /* disable comment (with // comment after blank line)', async () => {
	const result = await testDisableRangesScss(
		`a {
			/* stylelint-disable declaration-no-important */

			// Unrelated
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				strictStart: true,
			},
		],
	});
});

it('SCSS // disable comment (with // comment immediately before)', async () => {
	const result = await testDisableRangesScss(
		`a {
			// Unrelated
			// stylelint-disable declaration-no-important
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 3,
				strictStart: true,
			},
		],
	});
});

it('SCSS two adjacent // disable comments', async () => {
	const result = await testDisableRangesScss(
		`a {
			// stylelint-disable declaration-no-important
			// stylelint-disable foo-bar
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				strictStart: true,
			},
		],
		'foo-bar': [
			{
				start: 3,
				strictStart: true,
			},
		],
	});
});

it('SCSS two adjacent // disable comments with multi-line descriptions', async () => {
	const result = await testDisableRangesScss(
		`a {
			// stylelint-disable declaration-no-important --
			// Description 1
			// stylelint-disable foo-bar
			// --
			// Description 2
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				strictStart: true,
				description: 'Description 1',
			},
		],
		'foo-bar': [
			{
				start: 4,
				strictStart: true,
				description: 'Description 2',
			},
		],
	});
});

it('SCSS two // disable comments with an unrelated comment between them', async () => {
	const result = await testDisableRangesScss(
		`a {
			// stylelint-disable declaration-no-important
			// Unrelated
			// stylelint-disable foo-bar
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				strictStart: true,
			},
		],
		'foo-bar': [
			{
				start: 4,
				strictStart: true,
			},
		],
	});
});

it('Less // line-disabling comment (with description)', async () => {
	const result = await testDisableRangesLess(
		`a {
			color: pink !important; // stylelint-disable-line declaration-no-important -- Description
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
				description: 'Description',
			},
		],
	});
});

it('Less // disable next-line comment (with multi-line description)', async () => {
	const result = await testDisableRangesLess(
		`a {
			// stylelint-disable-next-line declaration-no-important
			// --
			// Long-winded description
			color: pink !important;
		}`,
	);

	expectDisableRanges(result, {
		all: [],
		'declaration-no-important': [
			{
				start: 5,
				end: 5,
				strictStart: true,
				strictEnd: true,
				description: 'Long-winded description',
			},
		],
	});
});

it('Less // disable next-line comment within a selector', async () => {
	const result = await testDisableRangesLess('a, // stylelint-disable-next-line foo\nb {}');

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('SCSS // disable next-line comment within a selector', async () => {
	const result = await testDisableRangesScss('a, // stylelint-disable-next-line foo\nb {}');

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('Less /* line-disabling comment at the start of a variable */', async () => {
	const result = await testDisableRangesLess('@foo: /* stylelint-disable-line foo */ 1;');

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				end: 1,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('Less // line-disabling comment in a variable', async () => {
	const result = await testDisableRangesLess('@foo: 1, // stylelint-disable-line foo\n 2;');

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 1,
				end: 1,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('Less /* line-disabling comment in a variable (after a leading comment) */', async () => {
	const result = await testDisableRangesLess(
		'@foo: // foo bar baz qux\n 1, /* stylelint-disable-line foo */\n 2;',
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
			},
		],
	});
});

it('Less // disable next-line comment within a value (with multi-line description)', async () => {
	const result = await testDisableRangesLess(
		'a { margin: 0 // stylelint-disable-next-line foo -- bar\n// baz\n 1px; }',
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 3,
				end: 3,
				strictStart: true,
				strictEnd: true,
				description: 'bar\nbaz',
			},
		],
	});
});

it('SCSS // disable next-line comment within a selector (with multi-line description)', async () => {
	const result = await testDisableRangesScss(
		'a, // stylelint-disable-next-line foo\n// --\n// bar\nb {}',
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 4,
				end: 4,
				strictStart: true,
				strictEnd: true,
				description: 'bar',
			},
		],
	});
});

it('SCSS /* disable next-line comment within a selector (with block comment after)', async () => {
	const result = await testDisableRangesScss(
		'a, /* stylelint-disable-next-line foo -- bar */\n/* baz */ b, // qux\ni {}',
	);

	expectDisableRanges(result, {
		all: [],
		foo: [
			{
				start: 2,
				end: 2,
				strictStart: true,
				strictEnd: true,
				description: 'bar',
			},
		],
	});
});

function expectDisableRanges(result, expected) {
	const actual = result.stylelint.disabledRanges;

	assert.deepEqual(Object.keys(actual), Object.keys(expected));

	for (const [name, expectedRanges] of Object.entries(expected)) {
		const actualRanges = actual[name];

		assert.equal(actualRanges.length, expectedRanges.length);

		for (const [i, expectedRange] of expectedRanges.entries()) {
			expectDisableRange(actualRanges[i], expectedRange);
		}
	}
}

function expectDisableRange(actual, expected) {
	assert.deepEqual(actual, {
		end: undefined,
		strictEnd: undefined,
		description: undefined,
		...expected,
		node: actual.node,
	});
}

function testDisableRanges(source, options) {
	return postcss()
		.use((root, result) => {
			result.stylelint = { disabledRanges: {} };
			assignDisabledRanges(root, result);
		})
		.process(source, { from: undefined, ...options });
}

function testDisableRangesLess(source) {
	return testDisableRanges(source, { syntax: postcssLess });
}

function testDisableRangesScss(source) {
	return testDisableRanges(source, { syntax: postcssScss });
}
