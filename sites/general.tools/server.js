const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = 5500;
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf'
};

const COMPRESSIBLE = /\.(html|css|js|json|svg)$/;

const server = http.createServer((req, res) => {
  const [rawPath, queryStr] = req.url.split('?');
  let reqPath = decodeURI(rawPath);
  if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
  let filePath = path.join(__dirname, reqPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    const idx = path.join(filePath, 'index.html');
    if (fs.existsSync(idx)) filePath = idx;
  } else if (!fs.existsSync(filePath) && !path.extname(filePath)) {
    const htmlCandidate = filePath + '.html';
    if (fs.existsSync(htmlCandidate)) filePath = htmlCandidate;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const hasVersion = Boolean(queryStr && /v=/.test(queryStr));
  const cacheControl =
    ext === '.html' || reqPath === '/sw.js'
      ? 'public, max-age=0, must-revalidate'
      : /\.(webp|avif|jpg|jpeg|png|svg|woff2)$/.test(ext) || hasVersion
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=86400, stale-while-revalidate=3600';

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    Vary: 'Accept-Encoding'
  };

  const acceptEnc = req.headers['accept-encoding'] || '';
  const stream = fs.createReadStream(filePath);

  if (COMPRESSIBLE.test(ext) && /\bbr\b/.test(acceptEnc)) {
    headers['Content-Encoding'] = 'br';
    res.writeHead(200, headers);
    stream.pipe(zlib.createBrotliCompress()).pipe(res);
  } else if (COMPRESSIBLE.test(ext) && /\bgzip\b/.test(acceptEnc)) {
    headers['Content-Encoding'] = 'gzip';
    res.writeHead(200, headers);
    stream.pipe(zlib.createGzip()).pipe(res);
  } else {
    res.writeHead(200, headers);
    stream.pipe(res);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Server running at http://127.0.0.1:${PORT}/`);
});
