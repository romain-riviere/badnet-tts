// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Romain Rivière
// Test harness for extension/piper-engine.js in a normal browser page.
//
//   node tests/piper-engine/server.js
//   then open http://localhost:8765/test.html in Chrome or Edge.
//
// /ext/*  -> extension folder, /* -> this folder.
// The page POSTs its results to /result; they are written to tests/piper-engine/out/.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8765;
const EXT = path.join(__dirname, '..', '..', 'extension');
const HERE = __dirname;
const OUT = path.join(HERE, 'out');
const types = {
  '.js': 'text/javascript', '.html': 'text/html', '.wasm': 'application/wasm',
  '.json': 'application/json', '.data': 'application/octet-stream',
};

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }

  if (req.method === 'POST' && url === '/result') {
    const body = [];
    req.on('data', (d) => body.push(d));
    req.on('end', () => {
      const buf = Buffer.concat(body);
      const name = path.basename(String(req.headers['x-name'] || 'result.json'));
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, name), buf);
      console.log('received', name, buf.length, 'bytes');
      if (name === 'result.json') console.log(buf.toString());
      res.end('ok');
    });
    return;
  }

  const base = url.startsWith('/ext/') ? EXT : HERE;
  const rel = url.startsWith('/ext/') ? url.slice(5) : url;
  const file = path.normalize(path.join(base, rel));
  if (!file.startsWith(base)) { res.statusCode = 403; return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
}).listen(PORT, () => console.log('Open http://localhost:' + PORT + '/test.html'));
