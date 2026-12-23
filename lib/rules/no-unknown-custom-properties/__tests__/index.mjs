import stripIndent from '../../../testUtils/stripIndent.mjs';
import testRule from '../../../testUtils/testRule.mjs';

import rule from '../index.mjs';
const { messages, ruleName } = rule;

testRule({
	ruleName,
	config: [true],

	accept: [
		{
			code: 'a { --foo: #f00; color: var(--foo); }',
			description: 'declared custom property',
		},
		{
			code: 'a { --foo: #f00; border: solid var(--foo); }',
			description: 'declared custom property in multi-value property',
		},
		{
			code: 'a { color: var(--foo, #f00); }',
			description: 'undeclared custom property with fallback',
		},
		{
			code: 'a { --foo: #f00; color: var(--bar, var(--foo)); }',
			description: 'undeclared custom property with declared custom property fallback',
		},
		{
			code: stripIndent`
				@property --foo { syntax: "<color>"; inherits: false; initial-value: #f00; }
				a { color: var(--foo); }
			`,
			description: 'declared custom property via at-property',
		},
		{
			code: stripIndent`
				@property --foo, --bar { syntax: "<color>"; inherits: false; initial-value: #f00; }
				a { color: var(--bar); }
			`,
			description: 'declared custom property via at-property with a list of names',
		},
		{
			code: 'a { color: var(); }',
			description: 'empty function',
		},
		{
			code: stripIndent`
				@function --foo(--length) {
					result: calc(var(--length) * 2);
				}
			`,
			description: 'var() reference to a custom function parameter',
		},
		{
			code: stripIndent`
				@function --foo(--length: 10px) {
					result: var(--length);
				}
			`,
			description: 'var() reference to a custom function parameter with a default value',
		},
		{
			code: stripIndent`
				@function --foo(--length <length>, --other: 10px) {
					result: calc(var(--length) + var(--other));
				}
			`,
			description: 'var() references to custom function parameters with types and defaults',
		},
		{
			code: stripIndent`
				@mixin --mixin(--length) {
					width: var(--length);
				}
			`,
			description: 'var() reference to a custom mixin parameter',
		},
	],

	reject: [
		{
			code: 'a { color: var(--foo); }',
			description: 'undeclared custom property',
			message: messages.rejected('--foo'),
			line: 1,
			column: 16,
			endLine: 1,
			endColumn: 21,
		},
		{
			code: 'a { border: solid var(--foo); }',
			description: 'undeclared custom property in multi-value property',
			message: messages.rejected('--foo'),
			line: 1,
			column: 23,
			endLine: 1,
			endColumn: 28,
		},
		{
			code: 'a { color: var(--foo, var(--bar)); }',
			description: 'undeclared custom property with undeclared custom property fallback',
			message: messages.rejected('--bar'),
			line: 1,
			column: 27,
			endLine: 1,
			endColumn: 32,
		},
		{
			code: stripIndent`
				@function --foo(--length: --fallback) {
					result: var(--fallback);
				}
			`,
			description: 'undeclared custom property used as a default value',
			message: messages.rejected('--fallback'),
			line: 2,
			column: 14,
			endLine: 2,
			endColumn: 24,
		},
		{
			code: stripIndent`
				@function --foo(--length) {
					result: var(--unknown);
				}
			`,
			description: 'undeclared custom property in a custom function body',
			message: messages.rejected('--unknown'),
			line: 2,
			column: 14,
			endLine: 2,
			endColumn: 23,
		},
		{
			code: stripIndent`
				@function --foo(--length) {
					result: var(--length);
				}
				a { color: var(--length); }
			`,
			description: 'var() reference to a custom function parameter outside the function body',
			message: messages.rejected('--length'),
			line: 4,
			column: 16,
			endLine: 4,
			endColumn: 24,
		},
	],
});
