import { dirname, resolve } from 'node:path';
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
import hash from './hash.mjs';
import resolveFilePath from './resolveFilePath.mjs';

const debug = createDebug('stylelint:file-cache');

/**
 * Persisted across runs, so that a linted file is skipped until it or the config changes
 */
export default class FileCache {
	/** @type {Map<string, string> | undefined} read on first use, as there's always a cache */
	#hashesByFile;
	#cacheFile;
	#cacheStrategy;
	#hashOfConfig = '';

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
	 * @param {import('stylelint').Config} config
	 */
	calcHashOfConfig(config) {
		if (this.#hashOfConfig) return;

		const configString = JSON.stringify(config || {});
		const pluginsString = this.#calcHashOfLocalPlugins(config);

		this.#hashOfConfig = hash(`${STYLELINT_VERSION}_${configString}_${pluginsString}`);
	}

	/**
	 * A local plugin can change without the config changing, so the content of
	 * each local plugin file is part of the cache fingerprint.
	 *
	 * @param {import('stylelint').Config | undefined} config
	 * @returns {string}
	 */
	#calcHashOfLocalPlugins(config) {
		const plugins = [config?.plugins ?? []].flat();
		const hashes = [];

		for (const plugin of plugins) {
			if (!isString(plugin)) continue;

			try {
				// A plugin lookup that is a package name is not a file path
				if (!existsSync(plugin) || !statSync(plugin).isFile()) continue;

				hashes.push(hash(readFileSync(plugin, 'utf8')));
			} catch (error) {
				debug(`Cannot hash the plugin ${plugin}: ${error}`);
			}
		}

		return hashes.join('_');
	}

	/**
	 * @param {string} absoluteFilepath
	 * @returns {boolean}
	 */
	hasFileChanged(absoluteFilepath) {
		const hashesByFile = this.#getHashesByFile();
		const hashOfFile = this.#calcHashOfFile(absoluteFilepath);
		const changed = hashesByFile.get(absoluteFilepath) !== hashOfFile;

		hashesByFile.set(absoluteFilepath, hashOfFile);

		if (!changed) debug(`Skip linting ${absoluteFilepath}. File hasn't changed.`);

		return changed;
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

	/**
	 * @param {string} absoluteFilepath
	 * @returns {string} of the config with the file's metadata or content
	 */
	#calcHashOfFile(absoluteFilepath) {
		const metadataOrContent =
			this.#cacheStrategy === CACHE_STRATEGY_CONTENT
				? readFileSync(absoluteFilepath, 'utf8')
				: this.#getMetadata(absoluteFilepath);

		return hash(`${this.#hashOfConfig}_${metadataOrContent}`);
	}

	/**
	 * @param {string} file
	 * @returns {string} the size and modification time
	 */
	#getMetadata(file) {
		const { mtimeMs, size } = statSync(file);

		return `${mtimeMs}:${size}`;
	}
}
