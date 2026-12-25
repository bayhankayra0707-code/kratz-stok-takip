// Çalıştırma: node test/hepsi.js  (Node.js 18 veya üstü; kurulum gerekmez)
const { execFileSync } = require('child_process');
let hata = 0;
for (const f of ['senaryolar', 'ayirma-oneri', 'guvenlik-kurallar']) {
  const c = execFileSync('node', [__dirname + '/' + f + '.js'], { encoding: 'utf8' }).trim().split('\n');
  const son = c[c.length - 1];
  console.log(f + ': ' + son);
  if (!/ 0 kaldı$|HATA 0$/.test(son)) hata++;
}
process.exit(hata ? 1 : 0);
