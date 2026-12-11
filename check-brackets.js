const fs = require('fs');
const content = fs.readFileSync('src/app/admin/page.tsx', 'utf8');
let depth = 0;
let inString = false;
let stringChar = '';
let inComment = false;
for (let i = 0; i < content.length; i++) {
  const ch = content[i];
  if (inString) {
    if (ch === stringChar && content[i-1] !== '\\') inString = false;
    continue;
  }
  if (inComment) {
    if (content[i-1] === '*' && ch === '/') inComment = false;
    continue;
  }
  if (ch === '/' && content[i+1] === '/') { i++; continue; }
  if (ch === '/' && content[i+1] === '*') { inComment = true; i++; continue; }
  if (ch === '"' || ch === "'") { inString = true; stringChar = ch; continue; }
  if (ch === '<') depth++;
  if (ch === '>') depth--;
  if (depth < 0) {
    console.log('Negative depth at line', content.substring(0, i).split('\n').length, 'char index', i);
    console.log('Context:', content.substring(Math.max(0,i-50), i+50));
    break;
  }
}
console.log('Final depth:', depth);
