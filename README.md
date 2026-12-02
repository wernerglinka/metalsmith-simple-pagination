# metalsmith-simple-pagination

A simple pagination plugin for Metalsmith that creates paginated directories from a source directory
of similar files, with pagination metadata compatible with metalsmith-pagination.

[![metalsmith:plugin][metalsmith-badge]][metalsmith-url] [![npm: version][npm-badge]][npm-url]
[![license: MIT][license-badge]][license-url] [![coverage][coverage-badge]][coverage-url]
[![ESM][modules-badge]][npm-url]

This package is **ESM-only** and requires Node >= 22. CommonJS projects on Node 22.12 or newer can still load it, because Node can load ES modules from CommonJS there; the plugin is the `default` property of the loaded module.

## Features

- Creates paginated directories from a source directory with a configurable number of files per page
- Generates clean pagination URLs for both permalink and non-permalink styles
- Provides pagination metadata compatible with metalsmith-pagination
- Customizable sorting by any metadata property, including nested properties
- Preserves all file metadata while adding pagination references
- Works seamlessly with blog posts and similar collections of files

## Installation

```bash
npm install metalsmith-simple-pagination
```

## Usage

This plugin follows the standard Metalsmith plugin pattern.

```javascript
import Metalsmith from 'metalsmith';
import simplePagination from 'metalsmith-simple-pagination';

Metalsmith(import.meta.dirname)
  .use(
    simplePagination({
      directory: 'blog', // Directory containing files to paginate
      perPage: 10, // Number of posts per page
      sortBy: 'date', // Sort posts by this property (e.g., date or post.date)
      reverse: true, // Sort in descending order (newest first)
      firstIndexFile: 'blog.md', // First page will update metadata of this file
    })
  )
  .build((err) => {
    if (err) throw err;
    console.log('Build complete!');
  });
```

## Options

| Option         | Type    | Default           | Description                                                 |
| -------------- | ------- | ----------------- | ----------------------------------------------------------- |
| directory      | String  | 'blog'            | Directory containing files to paginate                      |
| perPage        | Number  | 10                | Number of files per page; must be a positive integer        |
| sortBy         | String  | 'date'            | Property to sort by (e.g., 'date' or 'post.date')           |
| reverse        | Boolean | true              | Whether to reverse the sort order (true = newest first)     |
| outputDir      | String  | ':directory/:num' | Directory pattern for output (supports :directory and :num) |
| indexLayout    | String  | 'blog-index.njk'  | Layout to use for index pages                               |
| firstIndexFile | String  | 'blog.md'         | Name of first page file (e.g., 'blog.md')                   |
| usePermalinks  | Boolean | true              | Whether to use permalinks-style URLs (/blog/ vs /blog.html) |

## Examples

### Basic Usage

```js
import Metalsmith from 'metalsmith';
import simplePagination from 'metalsmith-simple-pagination';

Metalsmith(import.meta.dirname)
  .source('./src')
  .destination('./build')
  .use(simplePagination())
  .build((err) => {
    if (err) throw err;
    console.log('Build complete!');
  });
```

### With Options

```js
import Metalsmith from 'metalsmith';
import simplePagination from 'metalsmith-simple-pagination';

Metalsmith(import.meta.dirname)
  .source('./src')
  .destination('./build')
  .use(
    simplePagination({
      directory: 'articles',
      perPage: 5,
      sortBy: 'publishDate',
      reverse: true,
      outputDir: ':directory/page/:num',
      indexLayout: 'article-list.njk',
      firstIndexFile: 'articles.md',
    })
  )
  .build((err) => {
    if (err) throw err;
    console.log('Articles paginated!');
  });
```

### Advanced Usage with Nested Property Sorting

```js
import Metalsmith from 'metalsmith';
import simplePagination from 'metalsmith-simple-pagination';

Metalsmith(import.meta.dirname)
  .source('./src')
  .destination('./build')
  .use(
    simplePagination({
      directory: 'posts',
      perPage: 8,
      sortBy: 'post.metadata.publishedAt', // Sort by nested property
      reverse: true,
      outputDir: 'blog/page/:num',
      usePermalinks: false,
      firstIndexFile: 'index.md',
    })
  )
  .build((err) => {
    if (err) throw err;
    console.log('Posts paginated with nested sorting!');
  });
```

## How It Works

This plugin provides a simple way to paginate a collection of files (like blog posts) into separate
pages. Here's what it does:

1. **Sources files**: Finds all files in the specified directory
2. **Sorts files**: Sorts them by the specified property (e.g., date)
3. **Groups files**: Creates groups based on the perPage setting
4. **Creates index pages**: For every group after the first, creates an empty index file at the
   `outputDir` pattern (`blog/2/index.html`, or `blog/2.html` without permalinks) that carries the
   pagination metadata and the `indexLayout`

The content files are never moved into the page directories. With `usePermalinks: true` each one
moves from `blog/post.md` to `blog/post/index.md`, so that it is served at `/blog/post/`. A file in
a subdirectory keeps its subdirectory (`blog/2026/post.md` becomes `blog/2026/post/index.md`), and a
file that already is an index file stays where it is. With `usePermalinks: false` no file moves.

The plugin throws when `perPage` is not a positive integer.

### First Page Handling

No index file is generated for the first page. The plugin adds the pagination metadata to the
existing `firstIndexFile` (e.g., `blog.md`) instead. When that file does not exist the first page
gets no metadata, and the only notice is a debug message. The `firstIndexFile` may live inside the
paginated directory (`blog/index.md`); it is not counted as one of the posts.

### Generated Metadata

Each paginated file will have these additional properties:

- `pageNumber`: The page number this file appears on
- `totalPages`: Total number of pages in the pagination
- `originalPath`: The file path before the move; only present on files that were moved

Each generated index file has this metadata. The first index file receives `pagination` and
`pageFiles` only.

```javascript
{
  pagination: {
    name: 'blog',           // The directory name
    num: 2,                 // Current page number
    total: 5,               // Total number of pages
    pages: 5,               // Same as total (the name metalsmith-pagination uses)
    files: [...],           // Array of file metadata for this page
    next: '/blog/3/',       // URL to next page (null if last page)
    previous: '/blog/',     // URL to previous page (null if first page)
    first: '/blog/',        // URL to first page
    last: '/blog/5/',       // URL to last page
    usePermalinks: true     // The option value, for templates
  },
  pageFiles: [...],         // Same as pagination.files (for backward compatibility)
  date: [Date object],      // Most recent sortBy value on this page, or null when
                            // those values are not Date objects
  stats: {...},             // atime, mtime, ctime and birthtime, set to the build time
  layout: 'blog-index.njk', // Layout template for the index page
  contents: <Buffer >       // Empty
}
```

With `usePermalinks: false` the URLs are `/blog.html`, `/blog/2.html` and so on.

Each entry in `files` is the post's frontmatter without `contents`, plus a `path` holding the
post's URL (`/blog/post/`, or `/blog/post.html` without permalinks).

All of the global Metalsmith metadata is also copied onto each generated index file. The fields
listed above win when a global key has the same name.

## Example Project Structure

Before pagination:

```
src/
├── blog/
│   ├── etiam-porta-sem-malesuada-magna-mollis-euismod.md
│   ├── curabitur-blandit-empus-porttitor.md
│   ├── cras-mattis-consectetur-purus.md
│   ├── ipsum-cras-ullamcorper-fringilla.md
│   └── duis-mollis-est-non-commodo-uctus.md
└── blog.md  // Index page for the blog
```

The files object after this plugin has run (with perPage = 2), before Markdown conversion and
permalinks:

```
├── blog.md             // First page, now with pagination metadata
├── blog/
│   ├── 2/
│   │   └── index.html  // Pagination metadata for page 2
│   ├── 3/
│   │   └── index.html  // Pagination metadata for page 3
│   ├── etiam-porta-sem-malesuada-magna-mollis-euismod/
│   │   └── index.md    // Individual post
│   ├── curabitur-blandit-empus-porttitor/
│   │   └── index.md    // Individual post
│   ├── cras-mattis-consectetur-purus/
│   │   └── index.md    // Individual post
│   ├── ipsum-cras-ullamcorper-fringilla/
│   │   └── index.md    // Individual post
│   └── duis-mollis-est-non-commodo-uctus/
│       └── index.md    // Individual post
```

At this point the generated index files (`2/index.html` and `3/index.html`)will be empty but their
metadata will be populated.

## Test Coverage

This plugin maintains high test coverage to ensure reliability. Current test coverage is displayed
in the badge at the top of this README.

To run tests locally:

```bash
npm test
```

To view coverage details:

```bash
npm run coverage
```

## Debug

This plugin uses Metalsmith's debug functionality. To enable debug logs, set the `DEBUG` environment
variable:

```js
metalsmith.env('DEBUG', 'metalsmith-simple-pagination')
```

## CLI Usage

To use this plugin with the Metalsmith CLI, add it to your `metalsmith.json` file:

```json
{
  "plugins": {
    "metalsmith-simple-pagination": {
      "directory": "blog",
      "perPage": 10,
      "sortBy": "date",
      "reverse": true,
      "firstIndexFile": "blog.md"
    }
  }
}
```

## License

MIT

[npm-badge]: https://img.shields.io/npm/v/metalsmith-simple-pagination.svg
[npm-url]: https://www.npmjs.com/package/metalsmith-simple-pagination
[metalsmith-badge]: https://img.shields.io/badge/metalsmith-plugin-green.svg?longCache=true
[metalsmith-url]: https://metalsmith.io
[license-badge]: https://img.shields.io/github/license/wernerglinka/metalsmith-simple-pagination
[license-url]: LICENSE
[coverage-badge]: https://img.shields.io/badge/test%20coverage-95%25-brightgreen
[coverage-url]:
  https://github.com/wernerglinka/metalsmith-simple-pagination/actions/workflows/test.yml
[modules-badge]: https://img.shields.io/badge/module-ESM-blue
