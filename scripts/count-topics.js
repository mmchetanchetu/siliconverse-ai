const fs = require('fs');
const path = require('path');
const ts = require('typescript');

require.extensions['.ts'] = function (module, filename) {
  const src = fs.readFileSync(filename, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  module._compile(out, filename);
};

// tsconfig path alias '@/*' -> src/*
const Module = require('module');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith('@/')) {
    request = path.resolve(__dirname, '../src', request.slice(2));
  }
  return origResolve.call(this, request, parent, isMain, options);
};

const idx = require(path.resolve(__dirname, '../src/lib/learning-content/index.ts'));
console.log('DOMAINS:');
for (const d of idx.LEARNING_DOMAINS) {
  console.log(`  ${d.slug}: ${d.topics.length} topics`);
}
console.log('ALL_TOPICS total lessons:', idx.ALL_TOPICS.length);
