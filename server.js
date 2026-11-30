// Local test server: node server.js  ->  http://localhost:3000
// Reads keys from a .env file in this folder. No Vercel CLI needed.
const http = require('http'), fs = require('fs'), path = require('path');

for(const f of ['.env', '.env.local']){
  const p = path.join(__dirname, f);
  if(!fs.existsSync(p)) continue;
  for(const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)){
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/);
    if(m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if(url === '/api/chat' || url === '/api/tts'){
    let raw = '';
    req.on('data', c => raw += c);
    req.on('end', async () => {
      try{ req.body = raw ? JSON.parse(raw) : {}; }catch(e){ req.body = {}; }
      res.status = c => { res.statusCode = c; return res; };
      res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
      try{ await require('./api/' + url.slice(5) + '.js')(req, res); }
      catch(e){ console.error(e); res.status(500).json({error: 'Server error: ' + e.message}); }
    });
    return;
  }
  if(url === '/favicon.ico'){ res.statusCode = 204; return res.end(); }
  if(url === '/' || url === '/index.html'){
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  }
  res.statusCode = 404; res.end('Not found');
}).listen(3000, () => {
  console.log('Running at http://localhost:3000');
  console.log('Groq key:', process.env.GROQ_API_KEY ? 'found' : 'MISSING', '| Gemini key:', process.env.GEMINI_API_KEY ? 'found' : 'missing');
});
