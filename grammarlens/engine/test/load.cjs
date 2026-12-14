// Loads the engine into Node (same files, same order as the browser).
const path = require('path');
const FILES = [
  'data/en.js', 'data/vi.js', 'data/thes-core.js', 'data/thes-en.js',
  'src/core.js', 'src/en-spell.js', 'src/en-grammar.js', 'src/en-learner.js', 'src/en-style.js', 'src/vi.js', 'src/vi-style.js', 'src/common.js', 'src/synonyms.js', 'src/engine.js',
];
for (const f of FILES) require(path.join(__dirname, '..', f));
module.exports = globalThis.GLEngine;
module.exports.FILES = FILES;
