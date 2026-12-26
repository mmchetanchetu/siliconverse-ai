const fs = require('fs');

const files = [
  'src/lib/learning-content/dv/randomization-advanced.ts',
  'src/lib/learning-content/dv/amba-axi-verification.ts',
  'src/lib/learning-content/dv/systemverilog-processes-scheduling.ts',
  'src/lib/learning-content/dv/tlm-analysis-communication.ts',
  'src/lib/learning-content/dv/uvm-reporting-callbacks.ts',
  'src/lib/learning-content/dv/sequence-arbitration-libraries.ts',
  'src/lib/learning-content/dv/amba-apb-ahb-verification.ts',
  'src/lib/learning-content/dv/riscv-core-verification.ts',
];

for (const f of files) {
  const content = fs.readFileSync(f, 'utf8');
  const bodyIdx = content.indexOf('body: `');
  if (bodyIdx < 0) { console.log('NO body:', f); continue; }
  const startTick = bodyIdx + 'body: '.length; // index of the opening backtick
  const end = content.lastIndexOf('`');
  if (end <= startTick) { console.log('BAD range:', f); continue; }
  const body = content.slice(startTick + 1, end);
  const escaped = body.replace(/(?<!\\)`/g, '\\`');
  const out = content.slice(0, startTick + 1) + escaped + content.slice(end);
  fs.writeFileSync(f, out);
  console.log('fixed:', f, '| escaped:', (body.match(/(?<!\\)`/g) || []).length);
}
