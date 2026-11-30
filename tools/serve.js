#!/usr/bin/env node
/* 로컬 미리보기용 정적 서버:  node tools/serve.js [port]  → http://localhost:5173 */
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var ROOT = path.resolve(__dirname, '..');
var PORT = +process.argv[2] || 5173;
var TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.csv': 'text/csv', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

http.createServer(function (req, res) {
  var p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  var file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, function (err, buf) {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': (TYPES[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}).listen(PORT, function () { console.log('Daily 中文 미리보기: http://localhost:' + PORT); });
