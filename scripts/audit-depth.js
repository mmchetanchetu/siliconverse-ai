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
for (const f of files) {
  try {
    const mod = require(path.join(dir, f));
    const topics = Object.values(mod).find((v) => Array.isArray(v)) || [];
    for (const t of topics) {
      const body = t.body || '';
      const words = body.split(/\s+/).filter(Boolean).length;
      const headings = (body.match(/^##\s.+$/gm) || []).map((h) => h.replace(/^##\s+/, ''));
      console.log(`\n=== ${f} :: ${t.slug} [${t.difficulty}] ~${words} words, ${t.keyConcepts ? t.keyConcepts.length : 0} keyConcepts`);
      console.log('  summary:', t.summary);
      console.log('  headings:', headings.join(' | '));
      const has = (label, re) => console.log(`   ${re.test(body) ? 'YES' : 'no '} ${label}`);
      has("What you'll learn", /##\s+What (you|You)'?ll learn/i);
      has('mistakes', /Common .*(Mistake|Error|Pitfall)/i);
      has('practice', /Practice (Exercise|Lab)/i);
      has('summary', /##\s+Summary/i);
      has('quiz', /##\s+Quiz|quiz/i);
      console.log('  academic:', t.academic ? 'yes' : 'no', '| track:', t.track || '-', '| bodyLen:', body.length);
    }
  } catch (e) {
    console.log(`\n=== ${f} :: ERROR ${e.message}`);
  }
}
