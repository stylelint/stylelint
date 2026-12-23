import ignore from 'ignore';

/**
 * @param {import('ignore').Ignore} ignorer
 * @param {string[]} filePaths
 * @returns {string[]}
 */
export default function filterFilePaths(ignorer, filePaths) {
	return filePaths.filter((filePath) => {
		// `ignore` throws on paths outside the working directory, e.g. `../style.css`
		if (!ignore.isPathValid(filePath)) return true;

		return !ignorer.ignores(filePath);
	});
}
