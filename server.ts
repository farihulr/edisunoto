import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const HASH_FORMAT_REGEX = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const match = HASH_FORMAT_REGEX.exec(storedHash);
  if (!match) return false;
  const [, salt, expectedHex] = match;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signSessionToken(payload: { username: string; nama: string; role: string }): string {
  const data = Buffer.from(
    JSON.stringify({
      ...payload,
      iat: Date.now(),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/operators/hash-password', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const password = body?.password;

    if (typeof password !== 'string' || password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'Password harus berupa teks 4–100 karakter.' });
      return;
    }

    const passwordHash = hashPasswordScrypt(password);
    res.json({ passwordHash });
  });

  app.post('/api/operators/verify-password', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const username = body?.username;
    const password = body?.password;
    const passwordHash = body?.passwordHash;
    const role = body?.role;
    const nama = body?.nama;

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      typeof passwordHash !== 'string' ||
      typeof role !== 'string' ||
      typeof nama !== 'string' ||
      (role !== 'admin' && role !== 'kasir')
    ) {
      res.status(400).json({ ok: false, error: 'Payload login tidak valid.' });
      return;
    }

    const valid = verifyPasswordScrypt(password, passwordHash);
    if (!valid) {
      res.status(401).json({ ok: false, error: 'Username atau password salah.' });
      return;
    }

    const token = signSessionToken({ username, nama, role });
    res.json({
      ok: true,
      token,
      operator: { username, nama, role },
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
