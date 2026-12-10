// The catalogue hub's pages load a few joined files instead of about twenty-five. On a phone far from the server every
// file costs time (each one waits its turn at the server), so a scanned QR code took seconds longer than it needed to.
//
//   node build/bundle.mjs            make dist/ again and fill in index.html's "bundle" parts
//   node build/bundle.mjs --check    only say whether dist/ and index.html are up to date (exit code 1 if not)
//
// After changing anything in js/, css/ (app, view, hub), vendor/jinharsh-ui.css|js or js/theme-boot.js, run it and
// commit dist/ and index.html with your change. The files in js/ and css/ stay the ones to edit (and the Team Portal
// still loads some of them directly). Needs esbuild: run  npm install  in this folder once. See README.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(SITE, 'dist');
const CHECK = process.argv.includes('--check');
let esbuild;
try { esbuild = await import(process.env.ESBUILD ? pathToFileURL(process.env.ESBUILD).href : 'esbuild'); } catch {
  console.error('esbuild is not installed here: run  npm install  in the build folder first.'); process.exit(2);
}

// the code asks for some files by their address on the website (/hub/...): those are files in this folder. The PDF
// reader's own library stays where it is (it is big, and only fetched when someone reads).
const hubPaths = {
  name: 'hub-paths',
  setup(b) {
    b.onResolve({ filter: /^\/hub\// }, (a) => a.path.startsWith('/hub/vendor/pdfjs/')
      ? { path: a.path, external: true }
      : { path: path.join(SITE, a.path.slice('/hub/'.length).replace(/[?#].*$/, '')) });
    // a relative address with ?v=N (markup.js: ../vendor/icons.js?v=3) is the same file as /hub/vendor/icons.js?v=3:
    // without this the joined code held the icons twice
    b.onResolve({ filter: /^\.\.?\/.*[?#]/ }, (a) => ({ path: path.join(a.resolveDir, a.path.replace(/[?#].*$/, '')) }));
  },
};

// 1. the scripts: one file per page (boot, view = a catalogue's page, hub = the front page), the parts both pages use
//    in shared files, and each part fetched only when needed (the reader, the menu, the helper...) in its own file
const js = await esbuild.build({
  absWorkingDir: SITE,
  entryPoints: { boot: 'js/boot.js', view: 'js/view.js', hub: 'js/hub.js' },
  bundle: true, splitting: true, format: 'esm', minify: true, legalComments: 'none',
  outdir: 'dist', entryNames: '[name]', chunkNames: 'c-[hash]',
  plugins: [hubPaths], metafile: true, write: false, logLevel: 'warning',
});

// what each page needs before it can be drawn (its file and everything that file imports, not the later parts)
const outs = js.metafile.outputs;
const needs = (file, seen = new Set()) => {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const i of outs[file]?.imports || []) if (i.kind === 'import-statement' && !i.external) needs(i.path, seen);
  return seen;
};
const web = (f) => '/hub/' + f.replace(/\\/g, '/');
const PRE = {
  view: [...new Set([...needs('dist/boot.js'), ...needs('dist/view.js')])].map(web),
  hub: [...new Set([...needs('dist/boot.js'), ...needs('dist/hub.js')])].map(web),
};

// 2. the styles: the UI kit's and the site's four files, in their order, as one
const css = await esbuild.build({
  stdin: { contents: '@import "../vendor/jinharsh-ui.css";\n@import "./app.css";\n@import "./view.css";\n@import "./hub.css";\n',
    resolveDir: path.join(SITE, 'css'), sourcefile: 'page.css', loader: 'css' },
  bundle: true, minify: true, legalComments: 'none', external: ['/hub/*', 'data:*'],
  outfile: path.join(OUT, 'page.css'), write: false, logLevel: 'warning',
});

// 3. the two small scripts that must run before the first paint, written into the page itself (no file to wait for)
const small = async (f) => (await esbuild.transform(readFileSync(path.join(SITE, f), 'utf8'), { loader: 'js', minify: true, legalComments: 'none' })).code.trim().replace(/<\/script/gi, '<\\/script');
const kit = `<script>${await small('js/theme-boot.js')}</script><script>${await small('vendor/jinharsh-ui.js')}</script>`;

// 4. index.html: the parts marked "bundle"
const between = (html, a, b, inner) => {
  const i = html.indexOf(a), j = html.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`index.html has lost its marker ${a}`);
  return html.slice(0, i + a.length) + inner + html.slice(j);
};
let html = readFileSync(path.join(SITE, 'index.html'), 'utf8');
html = between(html, '/*bundle:pre*/', '/*/bundle:pre*/', JSON.stringify(PRE));
html = between(html, '<!-- bundle:css -->', '<!-- /bundle:css -->', '<link rel="stylesheet" href="/hub/dist/page.css">');
html = between(html, '<!-- bundle:kit -->', '<!-- /bundle:kit -->', kit);
html = between(html, '<!-- bundle:entry -->', '<!-- /bundle:entry -->', '<script type="module" src="/hub/dist/boot.js"></script>');

const files = new Map([...js.outputFiles, ...css.outputFiles].map((f) => [path.relative(OUT, f.path).replace(/\\/g, '/'), f.text]));
files.set('README.md', '# Made by build/bundle.mjs: do not change these files by hand\n\nChange the files in js/, css/ or vendor/ and run `node build/bundle.mjs` (see build/README.md).\n');

if (CHECK) {
  const had = existsSync(OUT) ? readdirSync(OUT) : [];
  const stale = [...files].filter(([f, t]) => !existsSync(path.join(OUT, f)) || readFileSync(path.join(OUT, f), 'utf8') !== t).map(([f]) => f)
    .concat(had.filter((f) => !files.has(f)).map((f) => f + ' (left over)'))
    .concat(readFileSync(path.join(SITE, 'index.html'), 'utf8') === html ? [] : ['index.html']);
  if (stale.length) { console.log('Out of date, run  node build/bundle.mjs :\n  ' + stale.join('\n  ')); process.exit(1); }
  console.log('dist/ and index.html are up to date.');
  process.exit(0);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const [f, t] of files) writeFileSync(path.join(OUT, f), t);
writeFileSync(path.join(SITE, 'index.html'), html);
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const size = (list) => list.reduce((s, u) => s + files.get(u.replace('/hub/dist/', '')).length, 0);
console.log(`dist/: ${files.size - 1} files. A catalogue's page loads ${PRE.view.length} script files (${kb(size(PRE.view))}), the front page ${PRE.hub.length} (${kb(size(PRE.hub))}), styles ${kb(files.get('page.css').length)}.`);
