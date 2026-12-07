import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANSWER_OPTIONS, DIMENSIONS, PACKAGES } from './questions.js';
import { RoomStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const DEFAULT_DATA_FILE = path.resolve(__dirname, '..', 'data', 'rooms.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Ukuran permintaan terlalu besar.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(Object.assign(new Error('Format JSON tidak valid.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

async function serveStaticFile(res, publicDir, requestPathname) {
  const safePath = requestPathname === '/' ? '/index.html' : requestPathname;
  const resolved = path.resolve(publicDir, `.${safePath}`);
  if (!resolved.startsWith(publicDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let targetPath = resolved;
  try {
    const stat = await fs.stat(targetPath);
    if (stat.isDirectory()) {
      targetPath = path.join(targetPath, 'index.html');
    }
  } catch {
    if (!path.extname(safePath)) {
      targetPath = path.join(publicDir, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  try {
    const content = await fs.readFile(targetPath);
    const ext = path.extname(targetPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=300'
    });
    res.end(content);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

export async function createAppServer({
  dataFilePath = DEFAULT_DATA_FILE,
  publicDir = DEFAULT_PUBLIC_DIR
} = {}) {
  const store = new RoomStore(dataFilePath);
  await store.init();

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = req.method || 'GET';

    try {
      if (pathname === '/api/health' && method === 'GET') {
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/meta' && method === 'GET') {
        const packages = Object.values(PACKAGES).map((p) => ({
          id: p.id,
          title: p.title,
          subtitle: p.subtitle,
          count: p.statementIds.length
        }));
        return sendJson(res, 200, {
          packages,
          answerOptions: ANSWER_OPTIONS,
          dimensions: Object.values(DIMENSIONS)
        });
      }

      if (pathname === '/api/rooms' && method === 'POST') {
        const body = await readJsonBody(req);
        const { room, playerId, role } = await store.createRoom({
          name: body.name,
          packageId: body.packageId
        });
        return sendJson(res, 201, {
          playerId,
          role,
          room: store.buildPublicRoomView(room, playerId)
        });
      }

      const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)$/);
      if (roomMatch && method === 'GET') {
        const code = decodeURIComponent(roomMatch[1]);
        const playerId = reqUrl.searchParams.get('playerId');
        const room = store.getRoom(code);
        if (!room) {
          return sendJson(res, 404, {
            error: 'Kode room tidak ditemukan. Periksa kembali kode dari pasanganmu.'
          });
        }
        return sendJson(res, 200, {
          room: store.buildPublicRoomView(room, playerId)
        });
      }

      const joinMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/join$/);
      if (joinMatch && method === 'POST') {
        const code = decodeURIComponent(joinMatch[1]);
        const body = await readJsonBody(req);
        const { room, playerId, role } = await store.joinRoom(code, { name: body.name });
        return sendJson(res, 200, {
          playerId,
          role,
          room: store.buildPublicRoomView(room, playerId)
        });
      }

      const answerMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/answer$/);
      if (answerMatch && method === 'POST') {
        const code = decodeURIComponent(answerMatch[1]);
        const body = await readJsonBody(req);
        const { room, role } = await store.submitAnswer(code, {
          playerId: body.playerId,
          statementId: body.statementId,
          answer: body.answer
        });
        return sendJson(res, 200, {
          role,
          room: store.buildPublicRoomView(room, body.playerId)
        });
      }

      const eventsMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/events$/);
      if (eventsMatch && method === 'GET') {
        const code = decodeURIComponent(eventsMatch[1]);
        const playerId = reqUrl.searchParams.get('playerId');
        const room = store.getRoom(code);
        if (!room) {
          return sendJson(res, 404, { error: 'Room tidak ditemukan.' });
        }

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive'
        });

        const initial = store.buildPublicRoomView(room, playerId);
        res.write(`event: room_update\ndata: ${JSON.stringify(initial)}\n\n`);

        const unsubscribe = store.subscribe(room.code, res, playerId);
        const heartbeat = setInterval(() => {
          try {
            res.write(': ping\n\n');
          } catch {
            clearInterval(heartbeat);
            unsubscribe();
          }
        }, 25000);

        req.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }

      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'Endpoint API tidak ditemukan.' });
      }

      if (method !== 'GET' && method !== 'HEAD') {
        res.writeHead(405);
        res.end('Method Not Allowed');
        return;
      }

      return await serveStaticFile(res, publicDir, pathname);
    } catch (err) {
      const status = err.statusCode || 500;
      return sendJson(res, status, {
        error: status === 500 ? 'Terjadi kesalahan pada server.' : err.message
      });
    }
  });

  return { server, store };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '0.0.0.0';
  const { server } = await createAppServer();
  server.listen(port, host, () => {
    console.log(`Selaras Match server berjalan di http://localhost:${port}`);
  });
}
