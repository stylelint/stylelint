import stripIndent from '../../../testUtils/stripIndent.mjs';
import testRule from '../../../testUtils/testRule.mjs';

import rule from '../index.mjs';
const { messages, ruleName } = rule;

testRule({
	ruleName,
	config: [true],
	fix: true,
	computeEditInfo: true,

	accept: [
		{
			code: '@media (-ms-min-resolution: 96dpi) {}',
		},
		{
			code: '@media (-ms-device-pixel-ratio: 2) {}',
		},
		{
			code: '@media (device-pixel-ratio: 2) {}',
		},
		{
			code: '@media (min-device-pixel-ratio: 2) {}',
		},
	],

	reject: [
		{
			code: '@media (-webkit-min-device-pixel-ratio: 1) {}',
			fixed: '@media (min-device-pixel-ratio: 1) {}',
			fix: {
				range: [8, 16],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 9,
		},
		{
			code: '@media (-webkit-min-device-pixel-ratio: 1) { /* -webkit-min-device-pixel-ratio */ }',
			fixed: '@media (min-device-pixel-ratio: 1) { /* -webkit-min-device-pixel-ratio */ }',
			fix: {
				range: [8, 16],
				text: '',
			},
			description: 'name in a comment in the block',
			message: messages.rejected,
			line: 1,
			column: 9,
		},
		{
			code: '@media (-wEbKiT-mIn-DeViCe-PiXeL-rAtIo: 1) {}',
			fixed: '@media (mIn-DeViCe-PiXeL-rAtIo: 1) {}',
			fix: {
				range: [8, 16],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 9,
		},
		{
			code: '@media (-WEBKIT-MIN-DEVICE-PIXEL-RATIO: 1) {}',
			fixed: '@media (MIN-DEVICE-PIXEL-RATIO: 1) {}',
			fix: {
				range: [8, 16],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 9,
		},
		{
			code: '@media (min--moz-device-pixel-ratio: 1) {}',
			fixed: '@media (min-device-pixel-ratio: 1) {}',
			fix: {
				range: [12, 17],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 9,
		},
		{
			code: '@media ( max--moz-device-pixel-ratio: 1) {}',
			fixed: '@media ( max-device-pixel-ratio: 1) {}',
			fix: {
				range: [13, 18],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 10,
		},
		{
			code: '@media (/* a comment */MIN--moz-device-pixel-ratio: 1) {}',
			fixed: '@media (/* a comment */MIN-device-pixel-ratio: 1) {}',
			fix: {
				range: [27, 32],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 24,
		},
		{
			code: '@media\n\t(min--moz-device-pixel-ratio: 1) {}',
			fixed: '@media\n\t(min-device-pixel-ratio: 1) {}',
			fix: {
				range: [13, 18],
				text: '',
			},
			message: messages.rejected,
			line: 2,
			column: 3,
		},
		{
			code: '@media   (-o-max-device-pixel-ratio: 1/1) {}',
			fixed: '@media   (max-device-pixel-ratio: 1/1) {}',
			fix: {
				range: [10, 13],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 11,
		},
		{
			code: '@media (-o-device-pixel-ratio > 1) {}',
			fixed: '@media (device-pixel-ratio > 1) {}',
			fix: {
				range: [8, 11],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 9,
			endLine: 1,
			endColumn: 30,
		},
		{
			code: '@media (0 < -webkit-device-pixel-ratio < 2) {}',
			fixed: '@media (0 < device-pixel-ratio < 2) {}',
			fix: {
				range: [12, 20],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 13,
			endLine: 1,
			endColumn: 39,
		},
		{
			code: '@media (-webkit-min-device-pixel-ratio: 0) and (-webkit-max-device-pixel-ratio: 2) {}',
			fixed: '@media (min-device-pixel-ratio: 0) and (max-device-pixel-ratio: 2) {}',
			warnings: [
				{
					message: messages.rejected,
					fix: {
						range: [8, 16],
						text: '',
					},
					line: 1,
					column: 9,
					endLine: 1,
					endColumn: 39,
				},
				{
					message: messages.rejected,
					fix: undefined,
					line: 1,
					column: 49,
					endLine: 1,
					endColumn: 79,
				},
			],
		},
		{
			code: '@media all /* -webkit-min-device-pixel-ratio */ and (-webkit-min-device-pixel-ratio: 1) {}',
			fixed: '@media all /* -webkit-min-device-pixel-ratio */ and (min-device-pixel-ratio: 1) {}',
			fix: {
				range: [53, 61],
				text: '',
			},
			description: 'comment that contains the same feature name',
			message: messages.rejected,
			line: 1,
			column: 54,
			endLine: 1,
			endColumn: 84,
		},
		{
			code: stripIndent`
				@media (-webkit-min-device-pixel-ratio: 1), /* stylelint-disable-line */
				(-webkit-min-device-pixel-ratio: 2) {}
			`,
			fixed: stripIndent`
				@media (-webkit-min-device-pixel-ratio: 1), /* stylelint-disable-line */
				(min-device-pixel-ratio: 2) {}
			`,
			fix: {
				range: [74, 82],
				text: '',
			},
			description: 'same feature name on a line with a disable comment',
			message: messages.rejected,
			line: 2,
			column: 2,
			endLine: 2,
			endColumn: 32,
		},
	],
});

testRule({
	ruleName,
	config: [true, { ignoreMediaFeatureNames: ['-webkit-min-device-pixel-ratio', '/^-o/'] }],
	fix: true,
	computeEditInfo: true,

	accept: [
		{
			code: '@media (min-device-pixel-ratio: 2) {}',
		},
		{
			code: '@media (-webkit-min-device-pixel-ratio: 1) {}',
		},
		{
			code: '@media   (-o-max-device-pixel-ratio: 1/1) {}',
		},
		{
			code: '@media (-o-device-pixel-ratio > 1) {}',
		},
	],

	reject: [
		{
			code: '@media (-WEBKIT-MIN-DEVICE-PIXEL-RATIO: 1) {}',
			fixed: '@media (MIN-DEVICE-PIXEL-RATIO: 1) {}',
			fix: {
				range: [8, 16],
				text: '',
			},
			message: messages.rejected,
			line: 1,
			column: 9,
		},
	],
});

testRule({
	ruleName,
	config: [true],
	customSyntax: 'postcss-less',
	fix: true,
	computeEditInfo: true,

	reject: [
		{
			code: stripIndent`
				@media all, // foo
				(-webkit-min-device-pixel-ratio: 1) {}
			`,
			fixed: stripIndent`
				@media all, // foo
				(min-device-pixel-ratio: 1) {}
			`,
			fix: {
				range: [20, 28],
				text: '',
			},
			description: 'inline comment in the prelude',
			message: messages.rejected,
			line: 2,
			column: 2,
			endLine: 2,
			endColumn: 32,
		},
	],
});
