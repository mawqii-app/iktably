// بناء مجلد نشر مستقل: index.html + مانيفست + أيقونات + README
// التشغيل: node build-deploy.mjs
import fs from 'node:fs';
import path from 'node:path';

const OUT = 'deploy';
const ICONS_SRC = '/workspace/icons';
const ICON_FILES = {
  'icon-192.png': 'icon-192.png',
  'icon-512.png': 'icon-512.png',
  'apple-touch-icon-180.png': 'apple-touch-icon.png',
};

const engine = fs.readFileSync('src/engine.js', 'utf8');
const tpl = fs.readFileSync('src/app.template.html', 'utf8');
if (engine.includes('</script')) throw new Error('engine contains </script>');

fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
for (const f of ['policy.js', 'policy.css']) fs.copyFileSync(f, path.join(OUT, f));
fs.writeFileSync(path.join(OUT, 'index.html'), tpl.replace('/*__ENGINE__*/', engine), 'utf8');

for (const [dest, src] of Object.entries(ICON_FILES)) {
  fs.copyFileSync(path.join(ICONS_SRC, src), path.join(OUT, 'icons', dest));
}

const manifest = {
  name: 'اكتبلي — تحويل الكلام لكتابة',
  short_name: 'اكتبلي',
  description: 'تحويل الكلام المصري لكتابة نضيفة: إملاء مباشر، أوامر صوتية، وقاموس بيصلّح أخطاء التعرّف.',
  lang: 'ar-EG',
  dir: 'rtl',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#0e1216',
  theme_color: '#0e1216',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

fs.writeFileSync(path.join(OUT, 'README.md'), `# اكتبلي — مجلد نشر مستقل

تطبيق تحويل الكلام لكتابة: صفحة واحدة، من غير سيرفر ولا حساب ولا مفتاح.

## النشر
ارفع محتويات المجلد دي زي ما هي (index.html + manifest.webmanifest + icons/) على أي استضافة ثابتة (GitHub Pages، Netlify، Cloudflare Pages، أو أي مجلد على دومين)، وخلاص — مفيش build ولا npm ولا backend.

## إعادة البناء
\`node build-deploy.mjs\` من مجلد المشروع.

## ملاحظات
- الميكروفون والتعرّف على الكلام بيشتغلوا على https أو localhost. فتح الملف بـ file:// بيدي الميك في كروم، بس التثبيت كتطبيق (Add to Home screen) محتاج https.
- التعرّف نفسه بيتم من المتصفح (كروم أو إيدج) ومحتاج إنترنت. مفيش صوت بيتبعت لأي سيرفر بتاعنا.
- الإعدادات والقاموس والسجل بيتحفظوا في localStorage على جهاز المستخدم.
`, 'utf8');

const size = (f) => (fs.statSync(f).size / 1024).toFixed(1) + ' KB';
console.log('deploy/ ready');
console.log('  index.html            ' + size(path.join(OUT, 'index.html')));
console.log('  manifest.webmanifest  ' + size(path.join(OUT, 'manifest.webmanifest')));
for (const f of fs.readdirSync(path.join(OUT, 'icons'))) console.log('  icons/' + f.padEnd(24) + ' ' + size(path.join(OUT, 'icons', f)));
