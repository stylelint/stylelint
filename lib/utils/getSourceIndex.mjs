import { atRuleParamIndex, declarationValueIndex } from './nodeFieldIndices.mjs';
import { isAtRule, isDeclaration, isRule } from './typeGuards.mjs';
import { isString } from './validateTypes.mjs';
import memoize from './memoize.mjs';

/** @import { Node } from 'postcss' */

/**
 * postcss-less, postcss-scss and sugarss write each inline comment as a longer block comment
 * in `raws.*.raw`.
 *
 * @typedef {object} ConvertedField
 * @property {number} index - where the selector, value or params start in the node
 * @property {string} raw - with the block comments
 * @property {string} nonStandardRaw - with the inline comments, as in the source
 */

// Memoised, as a rule that fixes a node still counts its later indices in the raw from before the fix
const getConvertedField = memoize(findConvertedField);

/**
 * @param {Node} node
 * @param {number} index - Counted in the text that a rule reads, e.g. from `getRuleSelector()`
 * @returns {number} Counted in the source
 */
export default function getSourceIndex(node, index) {
	const field = getConvertedField(node);

	if (!field) return index;

	return convertIndex(field, index);
}

/**
 * @param {Node} node
 * @param {number} index - Counted in `raws.*.raw`, where the comment starts
 * @returns {boolean}
 */
export function isInlineCommentInSource(node, index) {
	const field = getConvertedField(node);

	if (!field) return false;

	return field.nonStandardRaw.startsWith('//', convertIndex(field, index) - field.index);
}

/**
 * @param {Node} node
 * @returns {ConvertedField | undefined}
 */
function findConvertedField(node) {
	if (isRule(node)) return createConvertedField(0, node.selector, node.raws.selector);

	if (isDeclaration(node)) {
		return createConvertedField(declarationValueIndex(node), node.value, node.raws.value);
	}

	if (isAtRule(node)) {
		return createConvertedField(atRuleParamIndex(node), node.params, node.raws.params);
	}

	return undefined;
}

/**
 * @param {number} index
 * @param {string} value
 * @param {{ value: string, raw: string, less?: string, scss?: string, sss?: string }} [raw]
 * @returns {ConvertedField | undefined}
 */
function createConvertedField(index, value, raw) {
	// The params of a Less variable are already the source text
	if (raw?.value !== value) return undefined;

	const nonStandardRaw = raw.less ?? raw.scss ?? raw.sss;

	if (!isString(nonStandardRaw)) return undefined;

	return { index, raw: raw.raw, nonStandardRaw };
}

/**
 * @param {ConvertedField} field
 * @param {number} index
 * @returns {number}
 */
function convertIndex({ index: fieldIndex, raw, nonStandardRaw }, index) {
	const indexInRaw = index - fieldIndex;

	if (indexInRaw <= 0) return index;

	if (indexInRaw >= raw.length) return index - (raw.length - nonStandardRaw.length);

	// An inline comment ends its line, so the other lines have the same columns in both raws
	const rawLines = raw.slice(0, indexInRaw).split('\n');
	const lines = nonStandardRaw.split('\n', rawLines.length);
	const lastLine = lines.pop()?.slice(0, rawLines.at(-1)?.length);

	return fieldIndex + [...lines, lastLine].join('\n').length;
}
