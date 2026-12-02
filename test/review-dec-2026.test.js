import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import Metalsmith from 'metalsmith';
import simplePagination from '../src/index.js';

/**
 * Run the plugin against in-memory files with a real Metalsmith instance
 * @param {Object} files - Metalsmith files object
 * @param {Object} options - Plugin options
 * @param {Object} [metadata] - Global metadata
 * @returns {Promise<Object>} The files object after the plugin ran
 */
const run = (files, options, metadata = {}) =>
  new Promise((resolve, reject) => {
    const metalsmith = Metalsmith(import.meta.dirname).metadata(metadata);
    simplePagination(options)(files, metalsmith, (error) => (error ? reject(error) : resolve(files)));
  });

const post = (title, day, extra = {}) => ({
  title,
  date: new Date(`2026-01-${String(day).padStart(2, '0')}`),
  contents: Buffer.from(title),
  ...extra
});

describe('December 2026 review', () => {
  it('does not let global metadata replace the fields of a generated index page', async () => {
    const files = {
      'blog/a.md': post('A', 1),
      'blog/b.md': post('B', 2),
      'blog.md': { title: 'Blog', contents: Buffer.from('') }
    };
    await run(files, { perPage: 1 }, { siteName: 'Site', pagination: 'global', date: 'global', stats: 'global' });

    const page = files['blog/2/index.html'];
    assert.equal(page.siteName, 'Site');
    assert.equal(page.pagination.num, 2);
    assert.ok(page.date instanceof Date);
    assert.ok(page.stats.mtime instanceof Date);
  });

  it('keeps files in subdirectories apart instead of flattening them', async () => {
    const files = {
      'blog/2025/news.md': post('Old news', 1),
      'blog/2026/news.md': post('New news', 2),
      'blog.md': { title: 'Blog', contents: Buffer.from('') }
    };
    await run(files, { perPage: 10 });

    assert.equal(files['blog/2025/news/index.md'].title, 'Old news');
    assert.equal(files['blog/2026/news/index.md'].title, 'New news');
    assert.deepEqual(
      files['blog.md'].pagination.files.map((file) => file.path),
      ['/blog/2026/news/', '/blog/2025/news/']
    );
  });

  it('leaves files that are already index files where they are', async () => {
    const files = {
      'blog/one/index.md': post('One', 1),
      'blog/two/index.md': post('Two', 2),
      'blog.md': { title: 'Blog', contents: Buffer.from('') }
    };
    await run(files, { perPage: 10 });

    assert.equal(files['blog/one/index.md'].title, 'One');
    assert.equal(files['blog/two/index.md'].title, 'Two');
    assert.equal(files['blog/one/index.md'].originalPath, undefined);
    assert.equal(files['blog/one/index.md'].pageNumber, 1);
    assert.deepEqual(
      files['blog.md'].pagination.files.map((file) => file.path),
      ['/blog/two/', '/blog/one/']
    );
  });

  it('does not list the first index file as a post when it lives in the directory', async () => {
    const files = {
      'blog/a.md': post('A', 1),
      'blog/index.md': { title: 'Blog', contents: Buffer.from('') }
    };
    await run(files, { perPage: 10, firstIndexFile: 'blog/index.md' });

    assert.ok(files['blog/index.md']);
    assert.deepEqual(
      files['blog/index.md'].pagination.files.map((file) => file.title),
      ['A']
    );
  });

  it('handles a frontmatter field named path', async () => {
    const files = {
      'blog/a.md': post('A', 1, { path: 'from-frontmatter' }),
      'blog.md': { title: 'Blog', contents: Buffer.from('') }
    };
    await run(files, { perPage: 10 });

    assert.equal(files['blog/a.md'], undefined);
    assert.equal(files['blog/a/index.md'].path, 'from-frontmatter');
    assert.equal(files['blog/a/index.md'].originalPath, 'blog/a.md');
    assert.equal(files['blog.md'].pagination.files[0].path, '/blog/a/');
  });

  it('does not add a path property to moved files', async () => {
    const files = {
      'blog/a.md': post('A', 1),
      'blog.md': { title: 'Blog', contents: Buffer.from('') }
    };
    await run(files, { perPage: 10 });

    assert.equal('path' in files['blog/a/index.md'], false);
  });

  it('rejects a perPage that is not a positive integer', () => {
    for (const perPage of [0, -1, 2.5, '5', null]) {
      assert.throws(() => simplePagination({ perPage }), /perPage must be a positive integer/);
    }
  });
});
