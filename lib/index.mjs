import { STYLELINT_VERSION } from './constants.mjs';
import checkAgainstRule from './utils/checkAgainstRule.mjs';
import createPlugin from './createPlugin.mjs';
import createStylelint from './createStylelint.mjs';
import formatters from './formatters/index.mjs';
import { longhandSubPropertiesOfShorthandProperties } from './reference/properties.mjs';
import postcssPlugin from './postcssPlugin.mjs';
import { reportProblem } from './utils/report.mjs';
import resolveConfig from './resolveConfig.mjs';
import ruleMessages from './utils/ruleMessages.mjs';
import rules from './rules/index.mjs';
import standalone from './standalone.mjs';
import validateOptions from './utils/validateOptions.mjs';

/** @type {import('stylelint').PublicApi} */
const stylelint = Object.assign(postcssPlugin, {
	version: STYLELINT_VERSION,
	lint: standalone,
	rules,
	formatters,
	createPlugin,
	resolveConfig,
	_createLinter: createStylelint,
	utils: {
		report: reportProblem,
		ruleMessages,
		validateOptions,
		checkAgainstRule,
	},
	reference: {
		longhandSubPropertiesOfShorthandProperties,
	},
});

export default stylelint;

// Special `require(ESM)` default export for CommonJS interoperability
// See: https://joyeecheung.github.io/blog/2025/12/30/require-esm-in-node-js-from-experiment-to-stability/
// See: https://joyeecheung.github.io/blog/2025/12/30/require-esm-in-node-js-implementers-tales/
export { stylelint as 'module.exports' };
