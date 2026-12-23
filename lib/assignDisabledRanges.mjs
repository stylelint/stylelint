import { RULE_NAME_ALL } from './constants.mjs';

import {
	DISABLE_COMMAND,
	DISABLE_LINE_COMMAND,
	DISABLE_NEXT_LINE_COMMAND,
	ENABLE_COMMAND,
	isConfigurationComment,
	parseConfigurationComment,
} from './utils/configurationComment.mjs';
import { assert, assertNumber } from './utils/validateTypes.mjs';
import getSourceIndex, { isInlineCommentInSource } from './utils/getSourceIndex.mjs';
import { isAtRule, isComment, isDeclaration, isRule } from './utils/typeGuards.mjs';
import isStandardSyntaxComment from './utils/isStandardSyntaxComment.mjs';

import { isTokenComment, tokenize } from '@csstools/css-tokenizer';

/** @import {Node as PostcssNode, Comment as PostcssComment, Document as PostcssDocument, Root as PostcssRoot, Source as PostcssSource} from 'postcss' */
/** @import {DisabledRange, DisabledRangeObject, PostcssResult} from 'stylelint' */
/** @typedef {Pick<PostcssSource, 'start' | 'end'>} Source */
/** @typedef {ReturnType<typeof parseConfigurationComment> & { node: PostcssNode, source: Source }} ConfigurationComment */
/**
 * @typedef {{
 *   node: PostcssNode;
 *   line: number;
 *   ruleName: string;
 *   strict: boolean;
 *   description: string | undefined;
 * }} DisabledRangeArgs
 */

const SINGLE_NEWLINE = /^[^\S\n]*\n[^\S\n]*$/;

/**
 * Run it like a PostCSS plugin
 * @param {PostcssRoot | PostcssDocument} root
 * @param {PostcssResult} result
 * @returns {PostcssResult}
 */
export default function assignDisabledRanges(root, result) {
	/**
	 * Most of the functions below work via side effects mutating this object
	 * @type {DisabledRangeObject}
	 */
	const disabledRanges = result.stylelint.disabledRanges;

	/** @type {DisabledRange[]} */
	const disabledRangesAll = [];

	disabledRanges[RULE_NAME_ALL] = disabledRangesAll;

	// Work around postcss/postcss-scss#109 by merging adjacent `//` comments
	// into a single node before passing to `checkComment`.

	/** @type {PostcssComment?} */
	let inlineEnd;

	const configurationComment = result.stylelint.config?.configurationComment;

	root.walk((node) => {
		if (isComment(node)) {
			if (inlineEnd) {
				// Ignore comments already processed by grouping with a previous one.
				if (inlineEnd === node) inlineEnd = null;

				return;
			}

			const nextComment = node.next();

			// If any of these conditions are not met, do not merge comments.
			if (!(
				!isStandardSyntaxComment(node) &&
				isConfigurationComment(node.text, configurationComment) &&
				nextComment &&
				isComment(nextComment) &&
				(node.text.includes('--') || nextComment.text.startsWith('--'))
			)) {
				checkComment(node, node.source, node.text);

				return;
			}

			let lastLine = node.source?.end?.line ?? 0;
			const fullComment = node.clone();

			let current = nextComment;

			while (
				!isStandardSyntaxComment(current) &&
				!isConfigurationComment(current.text, configurationComment)
			) {
				const currentLine = current.source?.end?.line ?? 0;

				if (lastLine + 1 !== currentLine) break;

				fullComment.text += `\n${current.text}`;

				if (fullComment.source && current.source) {
					fullComment.source.end = current.source.end;
				}

				inlineEnd = current;
				const next = current.next();

				if (!next || !isComment(next)) break;

				current = next;
				lastLine = currentLine;
			}

			checkComment(fullComment, fullComment.source, fullComment.text);
		}

		if (isRule(node)) {
			let offset = 0;
			const selector = node.raws?.selector?.raw;

			checkCommentsInNode(node, selector, offset);

			offset += selector?.length ?? node.selector.length;
			const between = node.raws?.between;

			checkCommentsInNode(node, between, offset);
		}

		if (isAtRule(node)) {
			let offset = node.name.length + 1; // `@` + name
			const afterName = node.raws?.afterName;

			checkCommentsInNode(node, afterName, offset);

			offset += afterName?.length ?? 0;
			// The raw params of a Less variable lack a leading comment, but postcss-less 7 has block comments only there
			const params =
				'variable' in node && node.variable && node.params.includes('/*')
					? node.params
					: node.raws?.params?.raw;

			checkCommentsInNode(node, params, offset);

			offset += params?.length ?? node.params.length;
			const between = node.raws?.between;

			checkCommentsInNode(node, between, offset);
		}

		if (isDeclaration(node)) {
			let offset = node.prop.length;
			const between = node.raws?.between;

			checkCommentsInNode(node, between, offset);

			offset += between?.length ?? 0;
			const value = node.raws?.value?.raw;

			checkCommentsInNode(node, value, offset);
		}
	});

	return result;

	/** @param {ConfigurationComment} comment */
	function processDisableLineCommand({ node, source, rules, description }) {
		if (source.start) {
			const line = source.start.line;

			for (const ruleName of rules) {
				disableLine({ node, line, ruleName, description });
			}
		}
	}

	/** @param {ConfigurationComment} comment */
	function processDisableNextLineCommand({ node, source, rules, description }) {
		if (source.end) {
			const line = source.end.line + 1;

			for (const ruleName of rules) {
				disableLine({ node, line, ruleName, description });
			}
		}
	}

	/** @param {Omit<DisabledRangeArgs, 'strict'>} args */
	function disableLine({ node, line, ruleName, description }) {
		if (ruleIsDisabled(RULE_NAME_ALL)) throw createAlreadyDisabledError(node, RULE_NAME_ALL);

		if (ruleName === RULE_NAME_ALL) {
			for (const disabledRuleName of Object.keys(disabledRanges)) {
				if (ruleIsDisabled(disabledRuleName)) continue;

				const strict = disabledRuleName === RULE_NAME_ALL;

				startDisabledRange({ node, line, ruleName: disabledRuleName, strict, description });
				endDisabledRange({ line, ruleName: disabledRuleName, strict });
			}
		} else {
			if (ruleIsDisabled(ruleName)) throw createAlreadyDisabledError(node, ruleName);

			startDisabledRange({ node, line, ruleName, strict: true, description });
			endDisabledRange({ line, ruleName, strict: true });
		}
	}

	/** @param {ConfigurationComment} comment */
	function processDisableCommand({ node, source, rules, description }) {
		for (const ruleToDisable of rules) {
			if (ruleIsDisabled(ruleToDisable)) throw createAlreadyDisabledError(node, ruleToDisable);

			if (source.start) {
				const line = source.start.line;

				if (ruleToDisable === RULE_NAME_ALL) {
					for (const ruleName of Object.keys(disabledRanges)) {
						const strict = ruleName === RULE_NAME_ALL;

						startDisabledRange({ node, line, ruleName, strict, description });
					}
				} else {
					startDisabledRange({ node, line, ruleName: ruleToDisable, strict: true, description });
				}
			}
		}
	}

	/**
	 * @param {PostcssNode} node
	 * @param {string} ruleName
	 */
	function createAlreadyDisabledError(node, ruleName) {
		return node.error(
			ruleName === RULE_NAME_ALL
				? 'All rules have already been disabled'
				: `"${ruleName}" has already been disabled`,
			{
				plugin: 'stylelint',
			},
		);
	}

	/** @param {ConfigurationComment} comment */
	function processEnableCommand({ node, source, rules }) {
		for (const ruleToEnable of rules) {
			// need fallback if endLine will be undefined
			const endLine = source.end?.line;

			assertNumber(endLine);

			if (ruleToEnable === RULE_NAME_ALL) {
				if (
					Object.values(disabledRanges).every((ranges) => {
						if (ranges.length === 0) return true;

						const lastRange = ranges[ranges.length - 1];

						return lastRange && typeof lastRange.end === 'number';
					})
				) {
					throw node.error('No rules have been disabled', {
						plugin: 'stylelint',
					});
				}

				for (const [ruleName, ranges] of Object.entries(disabledRanges)) {
					const lastRange = ranges[ranges.length - 1];

					if (!lastRange || !lastRange.end) {
						endDisabledRange({ line: endLine, ruleName, strict: ruleName === RULE_NAME_ALL });
					}
				}

				continue;
			}

			if (ruleIsDisabled(RULE_NAME_ALL) && disabledRanges[ruleToEnable] === undefined) {
				// Get a starting point from the where all rules were disabled
				disabledRanges[ruleToEnable] = disabledRangesAll.map((range) => ({
					...range,
					node,
					strictStart: false,
					strictEnd: false,
				}));

				endDisabledRange({ line: endLine, ruleName: ruleToEnable, strict: true });

				continue;
			}

			if (ruleIsDisabled(ruleToEnable)) {
				endDisabledRange({ line: endLine, ruleName: ruleToEnable, strict: true });

				continue;
			}

			throw node.error(`"${ruleToEnable}" has not been disabled`, {
				plugin: 'stylelint',
			});
		}
	}

	/**
	 * @param {PostcssNode} node
	 * @param {string | undefined} part
	 * @param {number} offset
	 */
	function checkCommentsInNode(node, part, offset) {
		if (!(part && part.includes('/*') && part.includes('*/'))) return;

		const comments = tokenize({ css: part })
			.filter(isTokenComment)
			.map(([, comment, start, end]) => ({ text: comment.slice(2, -2).trim(), start, end }));

		for (const [i, comment] of comments.entries()) {
			const { start } = comment;
			let { text, end } = comment;

			if (!isConfigurationComment(text, configurationComment)) continue;

			const isInline = isInlineCommentInSource(node, start + offset);

			// Merge adjacent `//` comments, as for comment nodes
			for (const nextComment of comments.slice(i + 1)) {
				if (!(
					isInline &&
					(text.includes('--') || nextComment.text.startsWith('--')) &&
					SINGLE_NEWLINE.test(part.slice(end + 1, nextComment.start)) &&
					!isConfigurationComment(nextComment.text, configurationComment) &&
					isInlineCommentInSource(node, nextComment.start + offset)
				)) {
					break;
				}

				text += `\n${nextComment.text}`;
				end = nextComment.end;
			}

			const source = node.rangeBy({
				index: getSourceIndex(node, start + offset),
				endIndex: getSourceIndex(node, end + 1 + offset),
			});

			checkComment(node, source, text);
		}
	}

	/**
	 * @param {PostcssNode} node
	 * @param {Source | undefined} source
	 * @param {string} text
	 */
	function checkComment(node, source, text) {
		if (!source) return;

		// Ignore comments that are not relevant commands
		if (!isConfigurationComment(text, configurationComment)) {
			return;
		}

		const comment = { ...parseConfigurationComment(text, configurationComment), node, source };
		const { command, rules } = comment;
		const duplicate = rules.find((rule, index) => rules.indexOf(rule) !== index);

		if (duplicate) {
			throw node.error(`Duplicate rule name "${duplicate}"`, {
				plugin: 'stylelint',
			});
		}

		switch (command) {
			case DISABLE_LINE_COMMAND:
				processDisableLineCommand(comment);
				break;
			case DISABLE_NEXT_LINE_COMMAND:
				processDisableNextLineCommand(comment);
				break;
			case DISABLE_COMMAND:
				processDisableCommand(comment);
				break;
			case ENABLE_COMMAND:
				processEnableCommand(comment);
				break;
		}
	}

	/** @param {DisabledRangeArgs} args */
	function startDisabledRange({ node, line, ruleName, strict, description }) {
		const rangeObj = {
			node,
			start: line,
			end: undefined,
			strictStart: strict,
			strictEnd: undefined,
			description,
		};

		ensureRuleRanges(ruleName);

		const range = disabledRanges[ruleName];

		assert(range);
		range.push(rangeObj);
	}

	/** @param {Pick<DisabledRangeArgs, 'line' | 'ruleName' | 'strict'>} args */
	function endDisabledRange({ line, ruleName, strict }) {
		const ranges = disabledRanges[ruleName];
		const lastRangeForRule = ranges ? ranges[ranges.length - 1] : null;

		if (!lastRangeForRule) {
			return;
		}

		// Add an `end` prop to the last range of that rule
		lastRangeForRule.end = line;
		lastRangeForRule.strictEnd = strict;
	}

	/**
	 * @param {string} ruleName
	 */
	function ensureRuleRanges(ruleName) {
		if (!disabledRanges[ruleName]) {
			disabledRanges[ruleName] = disabledRangesAll.map((range) => ({
				...range,
				strictStart: false,
				strictEnd: false,
			}));
		}
	}

	/**
	 * @param {string} ruleName
	 * @returns {boolean}
	 */
	function ruleIsDisabled(ruleName) {
		const ranges = disabledRanges[ruleName];

		if (!ranges) return false;

		const lastRange = ranges[ranges.length - 1];

		if (!lastRange) return false;

		if (!lastRange.end) return true;

		return false;
	}
}
