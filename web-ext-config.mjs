// Settings for `npx web-ext lint` and `npx web-ext build` (picked up automatically).
// Only the extension itself and LICENSE go into the package; tests, docs and repository
// tooling stay in the repository. Dotfiles (.github, .editorconfig, ...) are ignored by
// web-ext anyway and are listed for clarity.
export default {
  ignoreFiles: [
    'test',
    'docs',
    '.github',
    '*.md',
    'package.json',
    'package-lock.json',
    'node_modules',
    'web-ext-config.mjs',
    'web-ext-artifacts',
    '.editorconfig',
    '.gitattributes',
    '.gitignore',
    // Folder metadata that Windows Explorer may create anywhere.
    '**/desktop.ini',
    '**/Thumbs.db',
  ],
  build: {
    overwriteDest: true,
    filename: 'lab-alarm-{version}.zip',
  },
};
