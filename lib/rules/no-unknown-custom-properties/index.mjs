import valueParser from 'postcss-value-parser';

import eachNodeUpToRoot, { STOP } from '../../utils/eachNodeUpToRoot.mjs';
import { isAtRule, isValueDiv, isValueFunction } from '../../utils/typeGuards.mjs';
import { atRuleRegexes } from '../../utils/regexes.mjs';
import { declarationValueIndex } from '../../utils/nodeFieldIndices.mjs';
import getAtRuleParams from '../../utils/getAtRuleParams.mjs';
import getDeclaredCustomPropertyNames from '../../utils/getDeclaredCustomPropertyNames.mjs';
import isCustomProperty from '../../utils/isCustomProperty.mjs';
import isVarFunction from '../../utils/isVarFunction.mjs';
import memoizeForReferenceRoots from '../../utils/memoizeForReferenceRoots.mjs';
import report from '../../utils/report.mjs';
import ruleMessages from '../../utils/ruleMessages.mjs';
import validateOptions from '../../utils/validateOptions.mjs';

const ruleName = 'no-unknown-custom-properties';

const messages = ruleMessages(ruleName, {
	rejected: (property) => `Unknown custom property "${property}"`,
});

const meta = {
	url: 'https://stylelint.io/user-guide/rules/no-unknown-custom-properties/',
};

const getDeclaredCustomPropertyNamesOfRoots = memoizeForReferenceRoots(
	getDeclaredCustomPropertyNames,
);

/** @type {import('stylelint').CoreRules[typeof ruleName]} */
const rule = (primary) => {
	return (root, result) => {
		const validOptions = validateOptions(result, ruleName, { actual: primary });

		if (!validOptions) return;

		const declaredCustomProperties = getDeclaredCustomPropertyNamesOfRoots(
			root,
			result.stylelint.referenceRoots,
		);

		/** @type {WeakMap<import('postcss').AtRule, Set<string>>} */
		const parameterNamesByAtRule = new WeakMap();

		/**
		 * @param {import('postcss').Declaration} decl
		 * @returns {Set<string> | undefined}
		 */
		const getEnclosingParameterNames = (decl) => {
			/** @type {import('postcss').AtRule | undefined} */
			let found;

			eachNodeUpToRoot(decl, (node) => {
				if (!isAtRule(node) || !atRuleRegexes.customFunctionName.test(node.name)) return;

				found = node;

				return STOP;
			});

			if (!found) return undefined;

			let names = parameterNamesByAtRule.get(found);

			if (!names) {
				names = getCustomFunctionParameterNames(found);
				parameterNamesByAtRule.set(found, names);
			}

			return names;
		};

		/**
		 * @param {string} name
		 * @param {Set<string> | undefined} parameterNames
		 */
		const isDeclared = (name, parameterNames) =>
			declaredCustomProperties.some((declared) => declared.has(name)) ||
			(parameterNames?.has(name) ?? false);

		root.walkDecls((decl) => {
			const { value } = decl;

			const parsedValue = valueParser(value);

			const enclosingParameterNames = getEnclosingParameterNames(decl);

			parsedValue.walk((node) => {
				if (!isVarFunction(node)) return;

				const [firstNode, secondNode] = node.nodes;

				if (!firstNode || isDeclared(firstNode.value, enclosingParameterNames)) return;

				// Second node (div) indicates fallback exists in all cases
				if (isValueDiv(secondNode)) return;

				const startIndex = declarationValueIndex(decl);

				report({
					result,
					ruleName,
					message: messages.rejected,
					messageArgs: [firstNode.value],
					node: decl,
					index: startIndex + firstNode.sourceIndex,
					endIndex: startIndex + firstNode.sourceEndIndex,
				});
			});
		});
	};
};

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;
export default rule;

/**
 * The names of the parameters in the prelude of a custom `@function` or `@mixin` rule
 *
 * @see https://drafts.csswg.org/css-mixins-1/#at-ruledef-function
 * @param {import('postcss').AtRule} atRule
 * @returns {Set<string>}
 */
function getCustomFunctionParameterNames(atRule) {
	/** @type {Set<string>} */
	const names = new Set();

	for (const functionNode of valueParser(getAtRuleParams(atRule)).nodes) {
		if (!isValueFunction(functionNode) || !isCustomProperty(functionNode.value)) continue;

		// The name of a parameter comes immediately after the opening parenthesis
		// of the function or after a comma separating the parameters
		let isParameterStart = true;

		for (const node of functionNode.nodes) {
			switch (node.type) {
				case 'div':
					if (node.value === ',') isParameterStart = true;

					break;
				case 'space':
				case 'comment':
					break;
				case 'word':
					if (isParameterStart && isCustomProperty(node.value)) names.add(node.value);

					isParameterStart = false;
					break;
				default:
					isParameterStart = false;
			}
		}

		break;
	}

	return names;
}
