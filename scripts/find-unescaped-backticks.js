const fs = require('fs');
const file = process.argv[2];
const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
lines.forEach((line, i) => {
  for (let j = 0; j < line.length; j++) {
    if (line[j] === '`') {
      let slashes = 0;
      for (let k = j - 1; k >= 0 && line[k] === '\\'; k--) slashes++;
      if (slashes % 2 === 0) {
        // unescaped backtick
        console.log(`line ${i + 1} col ${j + 1}: ${line.slice(Math.max(0, j - 40), j + 60)}`);
      }
    }
  }
});
