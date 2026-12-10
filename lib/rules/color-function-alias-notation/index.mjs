import valueParser from 'postcss-value-parser';

import {
	legacyNotationColorFunctions,
	withAlphaAliasColorFunctions,
} from '../../reference/functions.mjs';
import { declarationValueIndex } from '../../utils/nodeFieldIndices.mjs';
import getDeclarationValue from '../../utils/getDeclarationValue.mjs';
import isComma from '../../utils/isComma.mjs';
import isSlash from '../../utils/isSlash.mjs';
import isStandardSyntaxColorFunction from '../../utils/isStandardSyntaxColorFunction.mjs';
import { isValueFunction } from '../../utils/typeGuards.mjs';
import isVarFunction from '../../utils/isVarFunction.mjs';
import { mayIncludeRegexes } from '../../utils/regexes.mjs';
import optionsMatches from '../../utils/optionsMatches.mjs';
import report from '../../utils/report.mjs';
import ruleMessages from '../../utils/ruleMessages.mjs';
import setDeclarationValue from '../../utils/setDeclarationValue.mjs';
import validateOptions from '../../utils/validateOptions.mjs';

const ruleName = 'color-function-alias-notation';

const messages = ruleMessages(ruleName, {
	expected: (unfixed, fixed) => `Expected "${unfixed}" to be "${fixed}"`,
});

const meta = {
	url: 'https://stylelint.io/user-guide/rules/color-function-alias-notation/',
	fixable: true,
};

/** @type {import('stylelint').CoreRules[typeof ruleName]} */
const rule = (primary, secondaryOptions) => {
	return (root, result) => {
		const validOptions = validateOptions(
			result,
			ruleName,
			{
				actual: primary,
				possible: ['with-alpha', 'without-alpha'],
			},
			{
				actual: secondaryOptions,
				possible: { except: ['with-alpha-component'] },
				optional: true,
			},
		);

		if (!validOptions) return;

		const exceptWithAlphaComponent = optionsMatches(
			secondaryOptions,
			'except',
			'with-alpha-component',
		);
		let targetFunctionCall = mayIncludeRegexes.legacyNotationColorFunction;

		if (!exceptWithAlphaComponent) {
			targetFunctionCall =
				primary === 'with-alpha'
					? mayIncludeRegexes.withoutAlphaAliasColorFunction
					: mayIncludeRegexes.withAlphaAliasColorFunction;
		}

		root.walkDecls((decl) => {
			if (!targetFunctionCall.test(decl.value)) return;

			const parsedValue = valueParser(getDeclarationValue(decl));

			parsedValue.walk((node) => {
				if (!isValueFunction(node) || !isStandardSyntaxColorFunction(node)) return;

				const { value, sourceIndex, nodes } = node;
				const name = value.toLowerCase();

				if (!legacyNotationColorFunctions.has(name)) return;

				let expectAlphaAlias = primary === 'with-alpha';

				if (exceptWithAlphaComponent) {
					if (hasAlphaComponent(nodes)) {
						expectAlphaAlias = !expectAlphaAlias;
					} else if (nodes.some(isVarFunction)) {
						return;
					}
				}

				if (withAlphaAliasColorFunctions.has(name) === expectAlphaAlias) return;

				const fixed = expectAlphaAlias ? `${value}a` : value.slice(0, -1);
				const fix = () => {
					node.value = fixed;
					setDeclarationValue(decl, parsedValue.toString());
				};

				const index = declarationValueIndex(decl) + sourceIndex;
				const endIndex = index + value.length;

				report({
					message: messages.expected,
					messageArgs: [value, fixed],
					node: decl,
					index,
					endIndex,
					result,
					ruleName,
					fix: {
						apply: fix,
						node: decl,
					},
				});
			});
		});
	};
};

/** @param {import('postcss-value-parser').Node[]} nodes */
function hasAlphaComponent(nodes) {
	return nodes.some(isSlash) || nodes.filter(isComma).length === 3;
}

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;
export default rule;
