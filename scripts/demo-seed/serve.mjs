// AA-133: a tiny static server for the built demo (play.mjs and tests/demo-personas.test.mjs).
// Serves `dir` at the site root, so a demo built into <dir>/demo/ is at http://127.0.0.1:<port>/demo/,
// as on Firebase Hosting: a folder serves its index.html, anything missing is a 404.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain', '.xml': 'application/xml', '.glb': 'model/gltf-binary' };

export async function serve(dir) {
    const root = normalize(dir + sep);
    const srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(root, p));
            if (!file.startsWith(root)) throw new Error('outside');
            let body;
            try { body = await readFile(file); } catch (e) {
                if (!extname(p)) { body = await readFile(join(file, 'index.html')); p += '/index.html'; } else throw e;
            }
            res.writeHead(200, { 'content-type': TYPES[extname(p).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
            res.end(body);
        } catch (e) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    return { base: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => srv.close(r)) };
}
