import { isTokenComment, tokenize } from '@csstools/css-tokenizer';

/**
 * Each comment becomes as many spaces, so that an index counts the same in both strings.
 *
 * @param {string} source
 * @returns {string}
 */
export default function blurComments(source) {
	if (!source.includes('/*')) return source;

	return tokenize({ css: source })
		.map((token) => (isTokenComment(token) ? ' '.repeat(token[1].length) : token[1]))
		.join('');
}
