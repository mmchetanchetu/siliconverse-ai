const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const dir = path.join(process.cwd(), 'src/lib/learning-content/dv');
let total = 0;
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.ts'))) {
  const full = path.join(dir, f);
  const src = fs.readFileSync(full, 'utf8');
  const sf = ts.createSourceFile(full, src, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TS);
  const diags = sf.parseDiagnostics || [];
  if (diags.length) {
    total += diags.length;
    console.log('---', f);
    for (const d of diags.slice(0, 8)) {
      const pos = sf.getLineAndCharacterOfPosition(d.start || 0);
      console.log('  line', pos.line + 1, 'col', pos.character + 1, '|', ts.flattenDiagnosticMessageText(d.messageText, ' '));
      console.log('  >>>', src.slice(d.start || 0, (d.start || 0) + 80).replace(/\n/g, '\\n'));
    }
  }
}
console.log('TOTAL DIAGNOSTICS:', total);
