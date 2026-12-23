/* ============================================================
   个人作品集 · 静态文件服务器
   目的：所有响应带 Cache-Control: no-cache，
   保证浏览器与 CDN 每次都拿到最新页面/脚本（不依赖用户强刷）。
   用法：node server.js（读取环境变量 PORT，绑定 0.0.0.0）
   ============================================================ */
var http = require('http');
var fs = require('fs');
var path = require('path');

var ROOT = __dirname;
var PORT = parseInt(process.env.PORT || '3000', 10);

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

var server = http.createServer(function (req, res) {
  var urlPath;
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch (e) {
    res.writeHead(400); res.end('Bad Request'); return;
  }
  if (urlPath === '/' || urlPath === '') urlPath = '/index.html';

  var filePath = path.normalize(path.join(ROOT, urlPath));
  // 防目录穿越
  if (filePath !== ROOT && filePath.indexOf(ROOT + path.sep) !== 0) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  function notFound() {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end('404 Not Found');
  }
  function sendFile(filePath, st) {
    var ext = path.extname(filePath).toLowerCase();
    var headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache, must-revalidate'
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') { res.end(); return; }
    var stream = fs.createReadStream(filePath);
    stream.on('error', function () { res.destroy(); });
    stream.pipe(res);
  }

  // 首页回退：地址被粘贴污染（如尾部带上中文说明）、随手输了多余路径时，
  // 只要不是静态资源请求，一律回到首页，避免收藏/分享的链接变成 404。
  // 同时注入 <base href="/">，保证深层路径下 CSS/JS/图片仍指向站点根。
  function sendHomeFallback() {
    var homePath = path.join(ROOT, 'index.html');
    fs.readFile(homePath, 'utf8', function (err, html) {
      if (err) { notFound(); return; }
      var out = html.replace(/<head([^>]*)>/i, '<head$1>\n  <base href="/">');
      var buf = Buffer.from(out, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'no-cache, must-revalidate'
      });
      if (req.method === 'HEAD') { res.end(); return; }
      res.end(buf);
    });
  }

  fs.stat(filePath, function (err, st) {
    if (err) {
      // 带扩展名的视为资源缺失（保持 404，避免裂图为 HTML），否则回退首页
      if (path.extname(urlPath) === '') { sendHomeFallback(); return; }
      notFound(); return;
    }
    if (st.isDirectory()) {
      // 目录请求 → 自动回退到该目录下的 index.html
      var indexPath = path.join(filePath, 'index.html');
      fs.stat(indexPath, function (err2, st2) {
        if (err2 || !st2.isFile()) { notFound(); return; }
        sendFile(indexPath, st2);
      });
      return;
    }
    if (!st.isFile()) { notFound(); return; }
    sendFile(filePath, st);
  });
});

server.listen(PORT, '0.0.0.0', function () {
  console.log('Portfolio server listening on port ' + PORT);
});
