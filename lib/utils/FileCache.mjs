import { dirname, join, resolve } from 'node:path';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import process from 'node:process';

import writeFileAtomic from 'write-file-atomic';

import {
	CACHE_STRATEGY_CONTENT,
	CACHE_STRATEGY_METADATA,
	DEFAULT_CACHE_LOCATION,
	DEFAULT_CACHE_STRATEGY,
	STYLELINT_VERSION,
} from '../constants.mjs';
import { isPlainObject, isString } from './validateTypes.mjs';
import createDebug from './createDebug.mjs';
import getOrInsertComputed from './getOrInsertComputed.mjs';
import hash from './hash.mjs';
import resolveFilePath from './resolveFilePath.mjs';

/** @import {Config} from 'stylelint' */

const debug = createDebug('stylelint:file-cache');

/**
 * Persisted across runs, so that a linted file is skipped until it, its config, a plugin package
 * version or a reference file changes
 */
export default class FileCache {
	/** @type {Map<string, string> | undefined} read on first use, as there's always a cache */
	#hashesByFile;
	#cacheFile;
	#cacheStrategy;

	/** @type {Map<string, string>} keyed by the config and its reference files as JSON, as each linted file has its own config object */
	#hashesByConfig = new Map();

	constructor(
		cacheLocation = DEFAULT_CACHE_LOCATION,
		cacheStrategy = DEFAULT_CACHE_STRATEGY,
		cwd = process.cwd(),
	) {
		if (![CACHE_STRATEGY_METADATA, CACHE_STRATEGY_CONTENT].includes(cacheStrategy)) {
			throw new Error(
				`"${cacheStrategy}" cache strategy is unsupported. Specify either "${CACHE_STRATEGY_METADATA}" or "${CACHE_STRATEGY_CONTENT}"`,
			);
		}

		this.#cacheFile = resolve(resolveFilePath(cacheLocation, cwd, `.stylelintcache_${hash(cwd)}`));
		this.#cacheStrategy = cacheStrategy;

		debug(`Cache file is created at ${this.#cacheFile}`);
	}

	/**
	 * @param {string} absoluteFilepath
	 * @param {Config} config
	 * @param {string[]} referenceFiles - with the files their loaders inlined
	 * @returns {boolean}
	 */
	hasFileChanged(absoluteFilepath, config, referenceFiles) {
		const hashesByFile = this.#getHashesByFile();
		const hashOfConfig = this.#calcHashOfConfig(config, referenceFiles);
		const hashOfFile = hash(`${hashOfConfig}_${this.#getMetadataOrContent(absoluteFilepath)}`);
		const changed = hashesByFile.get(absoluteFilepath) !== hashOfFile;

		hashesByFile.set(absoluteFilepath, hashOfFile);

		if (!changed) debug(`Skip linting ${absoluteFilepath}. File hasn't changed.`);

		return changed;
	}

	/**
	 * @param {Config} config
	 * @param {string[]} referenceFiles
	 * @returns {string} of the Stylelint version and the config, with its plugin package versions and its reference files' metadata or content
	 */
	#calcHashOfConfig(config, referenceFiles) {
		const key = JSON.stringify([config, referenceFiles]);

		return getOrInsertComputed(this.#hashesByConfig, key, () =>
			hash(
				[
					STYLELINT_VERSION,
					key,
					...this.#getPluginPackageVersions(config),
					...referenceFiles.map((file) => this.#getMetadataOrContent(file)),
				].join('_'),
			),
		);
	}

	/**
	 * Needed as a plugin's path in the config is the same after an upgrade
	 *
	 * @param {Config} config
	 * @returns {string[]}
	 */
	#getPluginPackageVersions(config) {
		return [config.plugins]
			.flat()
			.filter(isString)
			.map((plugin) => this.#getPackageVersion(dirname(plugin)));
	}

	/**
	 * @param {string} directory
	 * @returns {string} of the nearest package that has one, or empty when there's none
	 */
	#getPackageVersion(directory) {
		try {
			const { version } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));

			if (isString(version)) return version;
		} catch {
			// Most directories have no package.json
		}

		const parentDirectory = dirname(directory);

		return parentDirectory === directory ? '' : this.#getPackageVersion(parentDirectory);
	}

	/**
	 * @param {string} file
	 * @returns {string}
	 */
	#getMetadataOrContent(file) {
		return this.#cacheStrategy === CACHE_STRATEGY_CONTENT
			? readFileSync(file, 'utf8')
			: this.#getMetadata(file);
	}

	/**
	 * @param {string} file
	 * @returns {string} the size and modification time
	 */
	#getMetadata(file) {
		const { mtimeMs, size } = statSync(file);

		return `${mtimeMs}:${size}`;
	}

	reconcile() {
		const hashesByFile = this.#getHashesByFile();

		for (const absoluteFilepath of hashesByFile.keys()) {
			if (!existsSync(absoluteFilepath)) hashesByFile.delete(absoluteFilepath);
		}

		mkdirSync(dirname(this.#cacheFile), { recursive: true });
		writeFileAtomic.sync(this.#cacheFile, JSON.stringify(Object.fromEntries(hashesByFile)), {
			fsync: false, // A cache needn't survive a crash
		});
	}

	destroy() {
		this.#hashesByFile = new Map();
		rmSync(this.#cacheFile, { force: true });
	}

	/**
	 * @param {string} absoluteFilepath
	 */
	removeEntry(absoluteFilepath) {
		this.#getHashesByFile().delete(absoluteFilepath);
	}

	#getHashesByFile() {
		return (this.#hashesByFile ??= this.#readHashesByFile());
	}

	/**
	 * @returns {Map<string, string>} empty for a missing, corrupt or older-format file
	 */
	#readHashesByFile() {
		try {
			const hashesByFile = JSON.parse(readFileSync(this.#cacheFile, 'utf8'));

			if (this.#isHashesByFile(hashesByFile)) return new Map(Object.entries(hashesByFile));
		} catch (error) {
			debug(`Starting with an empty cache: ${error}`);
		}

		return new Map();
	}

	/**
	 * @param {unknown} value
	 * @returns {value is Record<string, string>}
	 */
	#isHashesByFile(value) {
		return isPlainObject(value) && Object.values(value).every(isString);
	}
}
