import { isRegExp, isString } from '../../utils/validateTypes.mjs';
import { atRuleParamIndex } from '../../utils/nodeFieldIndices.mjs';
import { atRuleRegexes } from '../../utils/regexes.mjs';
import blurComments from '../../utils/blurComments.mjs';
import getAtRuleParams from '../../utils/getAtRuleParams.mjs';
import isAutoprefixable from '../../utils/isAutoprefixable.mjs';
import optionsMatches from '../../utils/optionsMatches.mjs';
import report from '../../utils/report.mjs';
import ruleMessages from '../../utils/ruleMessages.mjs';
import setAtRuleParams from '../../utils/setAtRuleParams.mjs';
import validateOptions from '../../utils/validateOptions.mjs';

const ruleName = 'media-feature-name-no-vendor-prefix';

const messages = ruleMessages(ruleName, {
	rejected: 'Vendor-prefixed media feature name',
});

const meta = {
	url: 'https://stylelint.io/user-guide/rules/media-feature-name-no-vendor-prefix/',
	fixable: true,
};

const FEATURES = [
	'-webkit-device-pixel-ratio',
	'-webkit-min-device-pixel-ratio',
	'-webkit-max-device-pixel-ratio',
	'-o-device-pixel-ratio',
	'-o-min-device-pixel-ratio',
	'-o-max-device-pixel-ratio',
	'-moz-device-pixel-ratio',
	'min--moz-device-pixel-ratio',
	'max--moz-device-pixel-ratio',
];

/** @type {import('stylelint').CoreRules[typeof ruleName]} */
const rule = (primary, secondaryOptions) => {
	return (root, result) => {
		const validOptions = validateOptions(
			result,
			ruleName,
			{ actual: primary },
			{
				optional: true,
				actual: secondaryOptions,
				possible: {
					ignoreMediaFeatureNames: [isString, isRegExp],
				},
			},
		);

		if (!validOptions) {
			return;
		}

		root.walkAtRules(atRuleRegexes.mediaName, (atRule) => {
			const params = blurComments(getAtRuleParams(atRule));

			if (!isAutoprefixable.mediaFeatureName(params)) {
				return;
			}

			const matches = params.matchAll(new RegExp(`${FEATURES.join('|')}`, 'gi'));

			for (const { 0: match, index: matchIndex } of matches) {
				if (optionsMatches(secondaryOptions, 'ignoreMediaFeatureNames', match)) continue;

				const fix = () => {
					const fixedMatch = match.replace(/-moz-|-o-|-webkit-/i, '');
					const rawParams = getAtRuleParams(atRule);
					const start = matchIndex + rawParams.length - params.length;

					setAtRuleParams(
						atRule,
						rawParams.slice(0, start) + fixedMatch + rawParams.slice(start + match.length),
					);
				};

				const index = atRuleParamIndex(atRule) + matchIndex;

				report({
					message: messages.rejected,
					messageArgs: [],
					node: atRule,
					index,
					endIndex: index + match.length,
					result,
					ruleName,
					fix: {
						apply: fix,
						node: atRule,
					},
				});
			}
		});
	};
};

rule.ruleName = ruleName;
rule.messages = messages;
rule.meta = meta;
export default rule;
