import { test } from 'node:test';

import postcss from 'postcss';

import {
	extractConfigurationComment,
	isConfigurationComment,
	parseConfigurationComment,
} from '../configurationComment.mjs';

test('extractConfigurationComment', (t) => {
	t.assert.strictEqual(extractConfigurationComment('stylelint-disable'), '-disable');
	t.assert.strictEqual(extractConfigurationComment('stylelint-disable '), '-disable');
	t.assert.strictEqual(extractConfigurationComment('stylelint-disable\t'), '-disable');
	t.assert.strictEqual(extractConfigurationComment('stylelint-disable --'), '-disable');
	t.assert.strictEqual(extractConfigurationComment('* stylelint-disable'), '-disable');
	t.assert.strictEqual(extractConfigurationComment('*\n * stylelint-disable'), '-disable');

	t.assert.strictEqual(extractConfigurationComment(''), '');
	t.assert.strictEqual(extractConfigurationComment(' '), '');
	t.assert.strictEqual(extractConfigurationComment('\t'), '');

	t.assert.strictEqual(
		extractConfigurationComment('stylelint-disable', 'stylelint-2'),
		'stylelint-disable',
	);
	t.assert.strictEqual(
		extractConfigurationComment('stylelint-2-disable', 'stylelint-2'),
		'-disable',
	);
});

test('parseConfigurationComment', (t) => {
	t.assert.deepStrictEqual(parseConfigurationComment('stylelint-disable'), {
		command: '-disable',
		rules: ['all'],
		description: undefined,
	});
	t.assert.deepStrictEqual(
		parseConfigurationComment('stylelint-disable-line foo, bar -- Description'),
		{
			command: '-disable-line',
			rules: ['foo', 'bar'],
			description: 'Description',
		},
	);
	t.assert.deepStrictEqual(
		parseConfigurationComment('*\n * stylelint-enable foo\n * -- Description'),
		{
			command: '-enable',
			rules: ['foo'],
			description: 'Description',
		},
	);
	t.assert.deepStrictEqual(parseConfigurationComment('stylelint-disable foo, bar *'), {
		command: '-disable',
		rules: ['foo', 'bar'],
		description: undefined,
	});
	t.assert.deepStrictEqual(parseConfigurationComment('stylelint-disable foo, , bar'), {
		command: '-disable',
		rules: ['foo', 'bar'],
		description: undefined,
	});
	t.assert.deepStrictEqual(parseConfigurationComment('stylelint-disable foo,\n\f* bar'), {
		command: '-disable',
		rules: ['foo', 'bar'],
		description: undefined,
	});
	t.assert.deepStrictEqual(parseConfigurationComment('stylelint-disable foo -- 2\n * 3 = 6'), {
		command: '-disable',
		rules: ['foo'],
		description: '2\n * 3 = 6',
	});
	t.assert.deepStrictEqual(parseConfigurationComment('stylelint-disable foo --'), {
		command: '-disable',
		rules: ['foo'],
		description: '',
	});
	t.assert.deepStrictEqual(
		parseConfigurationComment('stylelint-2-disable-next-line foo', 'stylelint-2'),
		{
			command: '-disable-next-line',
			rules: ['foo'],
			description: undefined,
		},
	);
});

test('isConfigurationComment', (t) => {
	t.assert.strictEqual(isConfigurationComment('stylelint-disable'), true);
	t.assert.strictEqual(isConfigurationComment('stylelint-disable-line'), true);
	t.assert.strictEqual(isConfigurationComment('stylelint-disable-next-line'), true);
	t.assert.strictEqual(isConfigurationComment('stylelint-enable'), true);

	t.assert.strictEqual(isConfigurationComment('stylelint-'), false);
	t.assert.strictEqual(isConfigurationComment('stylelint-disable-'), false);
	t.assert.strictEqual(isConfigurationComment('stylelint-disable-lineee'), false);
	t.assert.strictEqual(isConfigurationComment('stylelint-disable-next'), false);
	t.assert.strictEqual(isConfigurationComment('stylelint-enable-'), false);
	t.assert.strictEqual(isConfigurationComment(''), false);
	t.assert.strictEqual(isConfigurationComment(' '), false);
	t.assert.strictEqual(isConfigurationComment('\t'), false);

	t.assert.strictEqual(isConfigurationComment('stylelint-disable', 'stylelint-2'), false);
	t.assert.strictEqual(isConfigurationComment('stylelint-2-disable', 'stylelint-2'), true);
});

test('isConfigurationComment for Comment node', (t) => {
	const commentNode = (text) => postcss.comment({ text });

	t.assert.strictEqual(isConfigurationComment(commentNode('stylelint-disable')), true);
	t.assert.strictEqual(isConfigurationComment(commentNode('foo')), false);
	t.assert.strictEqual(
		isConfigurationComment(commentNode('stylelint-2-disable'), 'stylelint-2'),
		true,
	);

	// Non-comment node
	t.assert.strictEqual(isConfigurationComment(postcss.atRule()), false);
});
