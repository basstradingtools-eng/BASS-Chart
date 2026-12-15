// Membuat versi GitHub Pages yang ringkas dari index.html (index.html asli untuk Apps Script TIDAK diubah).
//   - JS utama index.html  -> app.<hash>.js   (diacak, tanpa spasi/komentar)
//   - CSS utama            -> app.<hash>.css  (dipadatkan)
//   - mover.js             -> diacak di tempat
//   - index.html hasil     -> hanya kerangka + <script src> / <link>; blok updNotes TETAP ada (dipakai pembaruan otomatis)
//   - sw.js                -> app.<hash>.js/.css ikut di-cache (nama berhash = aman di-cache selamanya)
//   - folder hasil dibersihkan: Code.gs, sumber extension, installer, dokumen, dll TIDAK ikut dipublikasikan
// Pemakaian (dari folder repo):  node build/build-web.js dist      (jalankan SETELAH placeholder __API_URL__ diganti)
// Butuh: cd build && npm install
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const JavaScriptObfuscator = require('javascript-obfuscator'), CleanCSS = require('clean-css');

const OUT = path.resolve(process.argv[2] || 'dist');
const KEEP = [                                   // hanya yang cocok daftar ini yang dipublikasikan
  /^index\.html$/, /^sw\.js$/, /^manifest\.json$/, /^favicon\.ico$/, /^apple-touch-icon\.png$/, /^icon[\w.-]*\.(png|svg)$/,
  /^splash(\/|$)/, /^lightweight-charts\.js$/, /^bootstrap-icons\.(css|woff2?)$/, /^mover\.js$/, /^mover-preview\.jpg$/,
  /^bass-status\.json$/, /^app\.[0-9a-f]{10}\.(js|css)$/, /^\.nojekyll$/
];
const BANNER = '/* BASS Chart (c) 2026 BASS Trading Tools. Hak cipta dilindungi. Dilarang menyalin, mengubah, atau membagikan ulang tanpa izin tertulis. */\n';
const OBF = {
  target: 'browser', compact: true, simplify: true, identifierNamesGenerator: 'hexadecimal', renameGlobals: false,   // renameGlobals:false = nama global tetap, jadi skrip lain & onclick tidak putus
  stringArray: true, stringArrayThreshold: 0.8, stringArrayEncoding: ['base64'], stringArrayWrappersCount: 1,
  controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false, disableConsoleOutput: false,
  transformObjectKeys: false, splitStrings: false, unicodeEscapeSequence: false
};
const h10 = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 10);
const obf = src => BANNER + JavaScriptObfuscator.obfuscate(src, OBF).getObfuscatedCode();

// 1) bersihkan folder hasil
(function prune(dir, rel) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f), r = rel ? rel + '/' + f : f;
    if (KEEP.some(re => re.test(r))) continue;
    if (fs.statSync(p).isDirectory() && KEEP.some(re => re.test(r + '/'))) continue;
    fs.rmSync(p, { recursive: true, force: true }); console.log('dibuang :', r);
  }
})(OUT, '');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// 2) index.html -> kerangka
const ip = path.join(OUT, 'index.html');
let html = fs.readFileSync(ip, 'utf8');
const blocks = (tag, attrRe) => { const a = []; const re = new RegExp('<' + tag + attrRe + '>', 'g'); let m;
  while ((m = re.exec(html))) { const s = m.index + m[0].length, e = html.indexOf('</' + tag + '>', s); a.push({ from: m.index, s, e, to: e + tag.length + 3 }); re.lastIndex = e; } return a; };
const biggest = a => a.sort((x, y) => (y.e - y.s) - (x.e - x.s))[0];
const js = biggest(blocks('script', '(?![^>]*\\b(?:src|type)=)[^>]*')), css = biggest(blocks('style', '[^>]*'));
if (!js || js.e - js.s < 100000) throw new Error('Skrip utama tidak ditemukan');
if (!css || css.e - css.s < 10000) throw new Error('CSS utama tidak ditemukan');

const jsOut = obf(html.slice(js.s, js.e)); new Function(jsOut);     // gagal sintaks -> berhenti (jangan sampai terbit rusak)
const cssRes = new CleanCSS({ level: 1 }).minify(html.slice(css.s, css.e));
if (cssRes.errors.length) throw new Error('CSS: ' + cssRes.errors.join('; '));
const jn = 'app.' + h10(jsOut) + '.js', cn = 'app.' + h10(cssRes.styles) + '.css';
fs.writeFileSync(path.join(OUT, jn), jsOut); fs.writeFileSync(path.join(OUT, cn), cssRes.styles);

// ganti dari belakang agar posisi tidak bergeser
[[js, '<script src="' + jn + '"></script>'], [css, '<link rel="stylesheet" href="' + cn + '">']]
  .sort((a, b) => b[0].from - a[0].from).forEach(([b, t]) => { html = html.slice(0, b.from) + t + html.slice(b.to); });
html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/\n{2,}/g, '\n');
fs.writeFileSync(ip, html);

// 3) mover.js diacak di tempat
const mp = path.join(OUT, 'mover.js');
if (fs.existsSync(mp)) fs.writeFileSync(mp, obf(fs.readFileSync(mp, 'utf8')));

// 4) sw.js: file berhash di-cache seperti pustaka
const sp = path.join(OUT, 'sw.js'); let sw = fs.readFileSync(sp, 'utf8');
const A = '/\\/(lightweight-charts\\.js|bootstrap-icons\\.(css|woff2?))$/';
if (!sw.includes(A)) throw new Error('sw.js: pola cache tidak ditemukan');
fs.writeFileSync(sp, sw.replace(A, '/\\/(lightweight-charts\\.js|bootstrap-icons\\.(css|woff2?)|app\\.[0-9a-f]{10}\\.(js|css))$/'));

console.log('index.html:', (html.length / 1024).toFixed(1) + ' KB |', jn, (jsOut.length / 1024).toFixed(0) + ' KB |', cn, (cssRes.styles.length / 1024).toFixed(0) + ' KB');
