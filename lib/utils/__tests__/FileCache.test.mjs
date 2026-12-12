import { afterEach, beforeEach, describe, it } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import FileCache from '../FileCache.mjs';

describe('FileCache', () => {
	/** @type {string} */
	let tempDir;
	/** @type {string} */
	let cacheFile;
	/** @type {string} */
	let cssFile;
	/** @type {string} */
	let pluginFile;

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stylelint-file-cache-'));
		cacheFile = path.join(tempDir, '.stylelintcache');
		cssFile = path.join(tempDir, 'a.css');
		pluginFile = path.join(tempDir, 'plugin.mjs');

		fs.writeFileSync(cssFile, 'a {}\n');
		fs.writeFileSync(pluginFile, 'export default {};\n');
	});

	afterEach(() => {
		fs.rmSync(tempDir, { force: true, recursive: true });
	});

	it('caches a file when the config and the local plugin are unchanged', (t) => {
		const first = new FileCache(cacheFile, 'content', tempDir);

		first.calcHashOfConfig({ plugins: [pluginFile], rules: {} });
		t.assert.strictEqual(first.hasFileChanged(cssFile), true);
		first.reconcile();

		const second = new FileCache(cacheFile, 'content', tempDir);

		second.calcHashOfConfig({ plugins: [pluginFile], rules: {} });
		t.assert.strictEqual(second.hasFileChanged(cssFile), false);
	});

	it('invalidates the cache when a local plugin changes', (t) => {
		const first = new FileCache(cacheFile, 'content', tempDir);

		first.calcHashOfConfig({ plugins: [pluginFile], rules: {} });
		first.hasFileChanged(cssFile);
		first.reconcile();

		fs.writeFileSync(pluginFile, 'export default { ruleName: "local/check" };\n');

		const second = new FileCache(cacheFile, 'content', tempDir);

		second.calcHashOfConfig({ plugins: [pluginFile], rules: {} });
		t.assert.strictEqual(second.hasFileChanged(cssFile), true);
	});

	it('ignores plugin lookups that are not local files', (t) => {
		const cache = new FileCache(cacheFile, 'content', tempDir);

		t.assert.doesNotThrow(() => {
			cache.calcHashOfConfig({
				plugins: ['stylelint-plugin-unknown', { ruleName: 'local/check', rule: () => {} }],
				rules: {},
			});
		});
		t.assert.strictEqual(cache.hasFileChanged(cssFile), true);
	});
});
