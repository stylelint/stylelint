import stripIndent from '../../../testUtils/stripIndent.mjs';
import testRule from '../../../testUtils/testRule.mjs';

import rule from '../index.mjs';
const { messages, ruleName } = rule;

testRule({
	ruleName,
	config: [true],

	accept: [
		{
			code: 'a:hover { }',
		},
		{
			code: 'a:Hover { }',
		},
		{
			code: 'a:hOvEr { }',
		},
		{
			code: 'a:HOVER { }',
		},
		{
			code: 'a:focus-visible { }',
		},
		{
			code: 'a:before { }',
		},
		{
			code: 'a::before { }',
		},
		{
			code: ':modal { }',
		},
		{
			code: ':has-slotted { }',
		},
		{
			code: "input:not([type='submit']) { }",
		},
		{
			code: ':matches(section, article, aside, nav) h1 { }',
		},
		{
			code: 'a:has(> img) { }',
		},
		{
			code: 'section:has(h1, h2, h3, h4, h5, h6) { }',
		},
		{
			code: ':root { }',
		},
		{
			code: 'p:has(img):not(:has(:not(img))) { }',
		},
		{
			code: 'div.sidebar:has(*:nth-child(5)):not(:has(*:nth-child(6))) { }',
		},
		{
			code: 'div :nth-child(2 of .widget) { }',
		},
		{
			code: 'a:hover::before { }',
		},
		{
			code: 'a:-moz-placeholder { }',
		},
		{
			code: 'a,\nb > .foo:hover { }',
		},
		{
			code: ':--heading { }',
		},
		{
			code: ':heading, :heading(1, 4), :heading(odd) { }',
		},
		{
			code: '::-webkit-scrollbar-thumb:window-inactive { }',
		},
		{
			code: '::selection:window-inactive { }',
		},
		{
			code: '@page :first {}',
		},
		{
			code: '@page :blank:left {}',
		},
		{
			code: '@page foo:left {}',
		},
		{
			code: '@page bar:verso {}',
		},
		{
			code: '@page :recto {}',
		},
		{
			code: '@page :nth(2n) {}',
		},
		{
			code: 'body:not(div):not(span) {}',
		},
		{
			code: ':root { --foo: 1px; }',
			description: 'custom property in root',
		},
		{
			code: 'html { --foo: 1px; }',
			description: 'custom property in selector',
		},
		{
			code: ':root { --custom-property-set: {} }',
			description: 'custom property set in root',
		},
		{
			code: 'html { --custom-property-set: {} }',
			description: 'custom property set in selector',
		},
		{
			code: '::-webkit-scrollbar-button:horizontal:decrement {}',
			description: 'webkit scrollbar multiple pseudo classes',
		},
		{
			code: '.test::-webkit-scrollbar-button:horizontal:decrement {}',
			description: 'non-standalone webkit scrollbar multiple pseudo classes',
		},
		{
			code: '::-webkit-scrollbar { &:horizontal {} }',
			description: 'webkit scrollbar pseudo class in nested rule with explicit &',
		},
		{
			code: '::-webkit-scrollbar { & { &:horizontal {} } }',
			description: 'webkit scrollbar pseudo class in deeply nested rule',
		},
		{
			code: '::-webkit-scrollbar-button { &:horizontal:decrement {} }',
			description: 'multiple webkit scrollbar pseudo classes in nested rule',
		},
		{
			code: '::-webkit-scrollbar-button { &:horizontal { &:decrement {} } }',
			description: 'nested webkit scrollbar pseudo classes',
		},
		{
			code: '::-webkit-scrollbar { @media all { &:horizontal {} } }',
			description: 'webkit scrollbar pseudo class nested through an at-rule',
		},
		{
			code: 'a:defined { }',
			description:
				'represents any element that has been defined; includes any standard element built into the browser, and custom elements that have been successfully defined (i.e. with the CustomElementRegistry.define() method).',
		},
		{
			code: '*:is(*) { }',
			description:
				'takes a selector list as its argument, and selects any element that can be selected by one of the selectors in that list',
		},
		{
			code: ':popover-open {}',
			description: 'explicit :popover-open test',
		},
		{
			code: ':open {}',
			description: 'explicit :open test',
		},
		{
			code: ':user-error {}',
			description: 'deprecated pseudo-class',
		},
		{
			code: ':active-view-transition, :active-view-transition-type() {}',
		},
		{
			code: ':seeking, :stalled, :buffering, :volume-locked, :muted {}',
		},
		{
			code: ':checked, :unchecked, :indeterminate {}',
		},
		{
			code: 'meter:low-value, meter:suboptimal-value {}',
		},
		{
			code: stripIndent`
				/* stylelint-disable-next-line selector-pseudo-class-no-unknown */
				:unknown, /* stylelint-disable-next-line selector-pseudo-class-no-unknown */
				:unknown,
				/* stylelint-disable-next-line selector-pseudo-class-no-unknown */
				:unknown
				{}
			`,
		},
		{
			code: stripIndent`
				/* stylelint-disable-next-line selector-pseudo-class-no-unknown */
				@page :unknown, /* stylelint-disable-next-line selector-pseudo-class-no-unknown */
				@page :unknown,
				/* stylelint-disable-next-line selector-pseudo-class-no-unknown */
				@page :unknown
				{}
			`,
		},
	],

	reject: [
		{
			code: 'a:unknown { }',
			message: messages.rejected(':unknown'),
			line: 1,
			column: 2,
			endLine: 1,
			endColumn: 10,
		},
		{
			code: 'a:Unknown { }',
			message: messages.rejected(':Unknown'),
			line: 1,
			column: 2,
			endLine: 1,
			endColumn: 10,
		},
		{
			code: 'a:uNkNoWn { }',
			message: messages.rejected(':uNkNoWn'),
			line: 1,
			column: 2,
			endLine: 1,
			endColumn: 10,
		},
		{
			code: 'a:UNKNOWN { }',
			message: messages.rejected(':UNKNOWN'),
			line: 1,
			column: 2,
			endLine: 1,
			endColumn: 10,
		},
		{
			code: 'a:pseudo-class { }',
			message: messages.rejected(':pseudo-class'),
			line: 1,
			column: 2,
			endLine: 1,
			endColumn: 15,
		},
		{
			code: 'body:not(div):noot(span) {}',
			message: messages.rejected(':noot'),
			line: 1,
			column: 14,
			endLine: 1,
			endColumn: 19,
		},
		{
			code: 'a:unknown::before { }',
			message: messages.rejected(':unknown'),
			line: 1,
			column: 2,
			endLine: 1,
			endColumn: 10,
		},
		{
			code: 'a,\nb > .foo:error { }',
			message: messages.rejected(':error'),
			line: 2,
			column: 9,
			endLine: 2,
			endColumn: 15,
		},
		{
			code: 'a[open]:unknown {}',
			description: 'attribute selector without a value',
			message: messages.rejected(':unknown'),
			line: 1,
			column: 8,
			endLine: 1,
			endColumn: 16,
		},
		{
			code: '::-webkit-scrollbar-button:horizontal:unknown {}',
			message: messages.rejected(':unknown'),
			line: 1,
			column: 38,
			endLine: 1,
			endColumn: 46,
		},
		{
			code: '.foo { &:horizontal {} }',
			description: 'webkit scrollbar pseudo class nested without webkit scrollbar ancestor',
			message: messages.rejected(':horizontal'),
			line: 1,
			column: 9,
			endLine: 1,
			endColumn: 20,
		},
		{
			code: '::-webkit-scrollbar { :horizontal {} }',
			description: 'webkit scrollbar pseudo class via implicit nesting (descendant)',
			message: messages.rejected(':horizontal'),
			line: 1,
			column: 23,
			endLine: 1,
			endColumn: 34,
		},
		{
			code: '::-webkit-scrollbar { & :horizontal {} }',
			description: 'webkit scrollbar pseudo class with descendant combinator after &',
			message: messages.rejected(':horizontal'),
			line: 1,
			column: 25,
			endLine: 1,
			endColumn: 36,
		},
		{
			code: ':first { }',
			message: messages.rejected(':first'),
			line: 1,
			column: 1,
			endLine: 1,
			endColumn: 7,
		},
		{
			code: ':slotted {}',
			message: messages.rejected(':slotted'),
			line: 1,
			column: 1,
			endLine: 1,
			endColumn: 9,
		},
		{
			code: ':placeholder {}',
			message: messages.rejected(':placeholder'),
			line: 1,
			column: 1,
			endLine: 1,
			endColumn: 13,
		},
		{
			code: '@page :blank:unknown { }',
			message: messages.rejected(':unknown'),
			line: 1,
			column: 13,
			endLine: 1,
			endColumn: 21,
		},
		{
			code: '@page foo:unknown { }',
			message: messages.rejected(':unknown'),
			line: 1,
			column: 10,
			endLine: 1,
			endColumn: 18,
		},
		{
			code: ':horizontal:decrement {}',
			warnings: [
				{
					message: messages.rejected(':horizontal'),
					line: 1,
					column: 1,
					endLine: 1,
					endColumn: 12,
				},
				{
					message: messages.rejected(':decrement'),
					line: 1,
					column: 12,
					endLine: 1,
					endColumn: 22,
				},
			],
		},
		{
			code: stripIndent`
				/* a comment */
				:unknown, /* a comment */
				:unknown,
				/* a comment */
				:unknown
				{}
			`,
			warnings: [
				{
					message: messages.rejected(':unknown'),
					line: 2,
					column: 1,
					endLine: 2,
					endColumn: 9,
				},
				{
					message: messages.rejected(':unknown'),
					line: 3,
					column: 1,
					endLine: 3,
					endColumn: 9,
				},
				{
					message: messages.rejected(':unknown'),
					line: 5,
					column: 1,
					endLine: 5,
					endColumn: 9,
				},
			],
		},
		{
			code: stripIndent`
				/* a comment */
				@page :unknown, /* a comment */
				@page :unknown,
				/* a comment */
				@page :unknown
				{}
			`,
			warnings: [
				{
					message: messages.rejected(':unknown'),
					line: 2,
					column: 7,
					endLine: 2,
					endColumn: 15,
				},
				{
					message: messages.rejected(':unknown'),
					line: 3,
					column: 7,
					endLine: 3,
					endColumn: 15,
				},
				{
					message: messages.rejected(':unknown'),
					line: 5,
					column: 7,
					endLine: 5,
					endColumn: 15,
				},
			],
		},
	],
});

testRule({
	ruleName,
	config: [true],
	customSyntax: 'postcss-scss',

	accept: [
		{
			code: ':#{$variable} {}',
		},
		{
			code: ':#{$VARIABLE} {}',
		},
		{
			code: 'a:#{$variable} {}',
		},
		{
			code: '@directive ":foo";',
		},
	],
});

testRule({
	ruleName,
	config: [true],
	customSyntax: 'postcss-less',

	accept: [
		{
			code: 'a { &:extend(.extended); }',
		},
		{
			code: 'a { &:extend(.extended all); }',
		},
	],
});

testRule({
	ruleName,
	config: [true, { ignorePseudoClasses: ['unknown', '/^my-/', /^YOUR-/i] }],

	accept: [
		{
			code: 'a:unknown { }',
		},
		{
			code: 'a:my-pseudo { }',
		},
		{
			code: 'a:YOUR-pseudo { }',
		},
		{
			code: 'a:your-pseudo { }',
		},
		{
			code: '@page :unknown { }',
		},
	],

	reject: [
		{
			code: 'a:uNkNoWn { }',
			message: messages.rejected(':uNkNoWn'),
			line: 1,
			column: 2,
		},
		{
			code: 'a:UNKNOWN { }',
			message: messages.rejected(':UNKNOWN'),
			line: 1,
			column: 2,
		},
		{
			code: 'a:MY-other-pseudo { }',
			message: messages.rejected(':MY-other-pseudo'),
			line: 1,
			column: 2,
		},
		{
			code: 'a:pseudo-class { }',
			message: messages.rejected(':pseudo-class'),
			line: 1,
			column: 2,
		},
		{
			code: 'a:not-my-pseudo { }',
			message: messages.rejected(':not-my-pseudo'),
			line: 1,
			column: 2,
		},
		{
			code: '@page :not-my-pseudo { }',
			message: messages.rejected(':not-my-pseudo'),
			line: 1,
			column: 7,
		},
	],
});
