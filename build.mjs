import fs from 'node:fs';
const engine = fs.readFileSync('src/engine.js', 'utf8');
const tpl = fs.readFileSync('src/app.template.html', 'utf8');
if (engine.includes('</script')) throw new Error('engine contains </script');
const out = tpl.replace('/*__ENGINE__*/', engine);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/iktebly.html', out, 'utf8');
console.log('built dist/iktebly.html', (out.length / 1024).toFixed(1) + ' KB');
