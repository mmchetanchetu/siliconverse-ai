const fs = require('fs');
const path = require('path');

const dir = path.join(process.cwd(), 'src/lib/learning-content/dv');
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.ts')).sort()) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const lines = src.split(/\r?\n/);
  let openTilde = 0;      // lines starting (trimmed) with ~~~ and language
  let closeTilde = 0;     // lines that are exactly ~~~ 
  let escapedFence = 0;   // lines containing \`\`\`
  let strayBacktick = 0;  // unescaped backtick after line 1 (rough)
  for (const line of lines) {
    const t = line.trim();
    if (/^~~~\w+/.test(t)) openTilde++;
    else if (t === '~~~') closeTilde++;
    if (t.includes('\\`\\`\\`')) escapedFence++;
  }
  console.log(f.padEnd(44), 'open:', String(openTilde).padStart(2), 'close:', String(closeTilde).padStart(2), 'escapedFence:', String(escapedFence).padStart(2));
}
