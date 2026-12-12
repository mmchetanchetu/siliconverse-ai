// Patch next-auth/css/index.js to avoid webpack CSS parsing error
// The original file exports a CSS string with multi-line literals that break webpack
const fs = require('fs')
const path = 'node_modules/next-auth/css/index.js'
if (fs.existsSync(path)) {
  fs.writeFileSync(path, 'module.exports=function(){return""}')
  console.log('Patched next-auth/css/index.js')
} else {
  console.log('next-auth/css/index.js not found (may not be installed yet)')
}
