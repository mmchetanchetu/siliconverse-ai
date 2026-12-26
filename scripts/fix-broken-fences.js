const fs = require('fs');
const path = require('path');

const files = [
  'amba-axi-verification.ts',
  'riscv-core-verification.ts',
  'sequence-arbitration-libraries.ts',
  'tlm-analysis-communication.ts',
  'systemverilog-processes-scheduling.ts',
];

const dir = path.join(process.cwd(), 'src/lib/learning-content/dv');
const fenceRe = /^(\s*)(?:\\`){3}(\w*)\s*$/;

for (const f of files) {
  const full = path.join(dir, f);
  const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
  let changed = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(fenceRe);
    if (m) {
      lines[i] = `${m[1]}~~~${m[2]}`;
      changed++;
    }
  }
  fs.writeFileSync(full, lines.join('\n'));
  console.log(f, 'lines fixed:', changed);
}
