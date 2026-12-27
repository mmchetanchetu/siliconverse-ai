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

const dir = path.resolve(__dirname, '../src/lib/learning-content/dv');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'types.ts');
const only = process.argv[2];
let missingTotal = 0;
for (const f of files) {
  if (only && !f.includes(only)) continue;
  try {
    const mod = require(path.join(dir, f));
    const topics = Object.values(mod).find((v) => Array.isArray(v)) || [];
    for (const t of topics) {
      const body = t.body || '';
      const words = body.split(/\s+/).filter(Boolean).length;
      const a = t.academic;
      const gaps = [];
      const need = (ok, label) => { if (!ok) gaps.push(label); };
      need(/##\s+What (you|You)'?ll learn/i.test(body), 'What-you-learn');
      need(/Common .*(Mistake|Pitfall)/i.test(body), 'Common-mistakes');
      need(/Practice (Exercise|Lab)/i.test(body), 'Practice');
      need(/##\s+Summary/i.test(body), 'Summary');
      need(/##\s+Quiz/i.test(body) || (!!a && Array.isArray(a.quiz) && a.quiz.length >= 5), 'Quiz');
      need(!!a, 'academic');
      if (a) {
        need(Array.isArray(a.quiz) && a.quiz.length >= 5, 'quiz>=5');
        need(Array.isArray(a.labs) && a.labs.length >= 2, 'labs>=2');
        need(Array.isArray(a.glossary) && a.glossary.length >= 6, 'glossary>=6');
        need(Array.isArray(a.references) && a.references.length >= 2, 'refs>=2');
        need(Array.isArray(a.prerequisites), 'prereqs');
        need(Array.isArray(a.outcomes) && a.outcomes.length >= 4, 'outcomes>=4');
        need(Array.isArray(a.sources) && a.sources.length >= 1, 'sources');
        need(Array.isArray(a.examples) && a.examples.length >= 1, 'examples');
        need(typeof a.version === 'string' && !!a.version, 'version');
        need(['draft', 'in-review', 'reviewed'].includes(a.reviewStatus), 'reviewStatus');
      }
      missingTotal += gaps.length;
      console.log(`\n=== ${f} :: ${t.slug} [${t.difficulty}] ~${words} words`);
      console.log('  gaps:', gaps.length ? gaps.join(', ') : 'none');
      console.log('  academic:', a ? `quiz=${(a.quiz || []).length} labs=${(a.labs || []).length} glossary=${(a.glossary || []).length} refs=${(a.references || []).length} examples=${(a.examples || []).length} prereqs=${(a.prerequisites || []).length} status=${a.reviewStatus}` : 'MISSING');
    }
  } catch (e) {
    console.log(`\n=== ${f} :: ERROR ${e.message}`);
    missingTotal += 100;
  }
}
console.log('\nTOTAL GAPS:', missingTotal);
