import { readFile, stat } from 'node:fs/promises';
import postcss from 'postcss';

import { ConfigurationError } from './errors.mjs';
import arrayEqual from './arrayEqual.mjs';
import { isDocument } from './typeGuards.mjs';
import { isString } from './validateTypes.mjs';

/** @import {Message, Result, Root} from 'postcss' */
/** @import {Config as StylelintConfig} from 'stylelint' */

/** @typedef {NonNullable<StylelintConfig['_resolvedReferenceFiles']>} ResolvedReferenceFiles */
/**
 * @typedef {object} ParsedReferenceFile
 * @property {Root[]} roots
 * @property {string[]} files - the file and those its loader inlined
 * @property {string[]} metadata - their sizes and modification times when parsed
 */

/**
 * Parsed reference files, reused while they and the files their loader inlined are unchanged on disk
 */
export default class ReferenceRootsCache {
	/** @type {Map<string, { parsed: Promise<ParsedReferenceFile>, revalidation?: Promise<ParsedReferenceFile> }>} */
	#parsedByFile = new Map();

	/** @type {Map<string, Root[]>} */
	#rootsByFiles = new Map();

	/**
	 * Every reference file's roots, as the same array while none changes, so that rules can key
	 * caches on it
	 *
	 * @param {ResolvedReferenceFiles} [entries]
	 * @returns {Promise<Root[]>}
	 */
	async getRoots(entries = []) {
		const parsedFiles = await this.#getParsedFiles(entries);
		const roots = parsedFiles.flatMap((parsedFile) => parsedFile.roots);
		const key = JSON.stringify(entries.map((entry) => entry.files));
		const cached = this.#rootsByFiles.get(key);

		if (cached && arrayEqual(cached, roots)) return cached;

		this.#rootsByFiles.set(key, roots);

		return roots;
	}

	/**
	 * @param {ResolvedReferenceFiles} [entries]
	 * @returns {Promise<string[]>} every reference file and the files its loader inlined
	 */
	async getFiles(entries = []) {
		const parsedFiles = await this.#getParsedFiles(entries);

		return parsedFiles.flatMap((parsedFile) => parsedFile.files);
	}

	/**
	 * @param {ResolvedReferenceFiles} entries
	 * @returns {Promise<ParsedReferenceFile[]>}
	 */
	#getParsedFiles(entries) {
		return Promise.all(
			entries.flatMap((entry) => entry.files.map((file) => this.#getParsedFile(entry, file))),
		);
	}

	/**
	 * @param {ResolvedReferenceFiles[number]} entry
	 * @param {string} file
	 * @returns {Promise<ParsedReferenceFile>}
	 */
	#getParsedFile(entry, file) {
		const cached = this.#parsedByFile.get(file);

		if (!cached) return this.#parse(entry, file);

		// Concurrently linted files share one check, and one re-parse should it fail
		cached.revalidation ??= getUnchangedParsedFile(cached.parsed)
			.then((parsedFile) => parsedFile ?? this.#parse(entry, file))
			.finally(() => {
				cached.revalidation = undefined;
			});

		return cached.revalidation;
	}

	/**
	 * @param {ResolvedReferenceFiles[number]} entry
	 * @param {string} file
	 * @returns {Promise<ParsedReferenceFile>}
	 */
	#parse(entry, file) {
		const parsed = parseReferenceFile(entry, file);

		this.#parsedByFile.set(file, { parsed });

		return parsed;
	}
}

/**
 * @param {ResolvedReferenceFiles[number]} entry
 * @param {string} file
 * @returns {Promise<ParsedReferenceFile>}
 */
async function parseReferenceFile(entry, file) {
	// Read after `stat`, so that an edit in between fails the next check rather than passing it
	const fileMetadata = await getMetadata(file);
	const { root, messages } = await getReferencePostcssResult(entry, file);
	const dependencies = messages.filter(isDependencyMessage).map((message) => message.file);

	return {
		roots: isDocument(root) ? root.nodes : [root],
		files: [file, ...dependencies],
		metadata: [fileMetadata, ...(await Promise.all(dependencies.map(getMetadata)))],
	};
}

/**
 * @param {ResolvedReferenceFiles[number]} entry
 * @param {string} file
 * @returns {Promise<Pick<Result, 'root' | 'messages'>>}
 */
async function getReferencePostcssResult({ customSyntax, loader }, file) {
	try {
		// Without a loader PostCSS parses lazily, when `root` is read, so that read belongs in the try
		const { root, messages } = await postcss(loader ? [loader] : []).process(
			await readFile(file, 'utf8'),
			{ from: file, parser: customSyntax },
		);

		return { root, messages };
	} catch (error) {
		throw new ConfigurationError(
			`Failed to parse reference file "${file}": ${error instanceof Error ? error.message : error}`,
		);
	}
}

/**
 * @param {Promise<ParsedReferenceFile>} parsed
 * @returns {Promise<ParsedReferenceFile | undefined>} none for a failed parse, a missing file or a change, so that each is re-parsed
 */
async function getUnchangedParsedFile(parsed) {
	const parsedFile = await parsed.catch(() => undefined);

	if (!parsedFile) return undefined;

	const metadata = await Promise.all(parsedFile.files.map(getMetadata)).catch(() => undefined);

	return arrayEqual(parsedFile.metadata, metadata) ? parsedFile : undefined;
}

/**
 * @param {string} file
 * @returns {Promise<string>} the size and modification time
 */
async function getMetadata(file) {
	const { mtimeMs, size } = await stat(file);

	return `${mtimeMs}:${size}`;
}

/**
 * @param {Message} message
 * @returns {message is Message & { file: string }}
 */
function isDependencyMessage(message) {
	return message.type === 'dependency' && isString(message.file);
}
