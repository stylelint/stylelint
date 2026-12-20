import { assertString, isString } from './validateTypes.mjs';
import { RULE_NAME_ALL } from '../constants.mjs';
import { isComment } from './typeGuards.mjs';

export const DISABLE_COMMAND = '-disable';
export const DISABLE_LINE_COMMAND = '-disable-line';
export const DISABLE_NEXT_LINE_COMMAND = '-disable-next-line';
export const ENABLE_COMMAND = '-enable';

const ALL_COMMANDS = new Set([
	DISABLE_COMMAND,
	DISABLE_LINE_COMMAND,
	DISABLE_NEXT_LINE_COMMAND,
	ENABLE_COMMAND,
]);

export const DEFAULT_CONFIGURATION_COMMENT = 'stylelint';

const FIRST_WORD = /^[\s*]*(\S*)/u;
// A `*` at either end of a rule name or description decorates a multi-line comment.
// The lookbehind starts a trailing match only at the start of a run, which keeps it linear.
const SURROUNDING_WHITESPACE_AND_ASTERISKS = /^[\s*]+|(?<![\s*])[\s*]+$/gu;

/**
 * Extract a command from a given comment.
 *
 * @param {string} commentText
 * @param {string} [configurationComment]
 * @returns {string}
 */
export function extractConfigurationComment(
	commentText,
	configurationComment = DEFAULT_CONFIGURATION_COMMENT,
) {
	if (!commentText) return commentText;

	const command = FIRST_WORD.exec(commentText)?.[1];

	assertString(command);

	return command.replace(configurationComment, '');
}

/**
 * Tests if the given comment is a Stylelint command.
 *
 * @param {string | import('postcss').Node} textOrNode
 * @param {string} [configurationComment]
 * @returns {boolean}
 */
export function isConfigurationComment(
	textOrNode,
	configurationComment = DEFAULT_CONFIGURATION_COMMENT,
) {
	const commentText = isString(textOrNode)
		? textOrNode
		: isComment(textOrNode)
			? textOrNode.text
			: undefined;

	if (!commentText) return false;

	const command = extractConfigurationComment(commentText, configurationComment);

	return command !== undefined && ALL_COMMANDS.has(command);
}

/**
 * @param {string} commentText
 * @param {string} [configurationComment]
 * @returns {{ command: string, rules: string[], description: string | undefined }}
 */
export function parseConfigurationComment(
	commentText,
	configurationComment = DEFAULT_CONFIGURATION_COMMENT,
) {
	const command = extractConfigurationComment(commentText, configurationComment);
	const text = commentText.replace(FIRST_WORD, '');
	// Allow for description (f.e. /* stylelint-disable a, b -- Description */).
	const hyphens = /\s-{2,}(?:\s|$)/u.exec(text);
	const rulesText = hyphens ? text.slice(0, hyphens.index) : text;
	const description = hyphens
		? text
				.slice(hyphens.index + hyphens[0].length)
				.replace(SURROUNDING_WHITESPACE_AND_ASTERISKS, '')
		: undefined;

	const rules = rulesText
		.split(',')
		.map((rule) => rule.replace(SURROUNDING_WHITESPACE_AND_ASTERISKS, ''))
		.filter(Boolean);

	if (rules.length === 0) rules.push(RULE_NAME_ALL);

	return { command, rules, description };
}
