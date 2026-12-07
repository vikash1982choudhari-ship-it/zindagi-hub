import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {
  buildSystemInstruction,
  classifyGeminiError,
  DEFAULT_AI_TIMEOUT_MS,
  generatePlanTasksWithResilience,
  getGeminiClient,
  isPlainObject,
  PRIMARY_MODEL,
  runStreamWithResilience,
  SlidingWindowRateLimiter,
  validateChatRequestBody,
  validatePlanTasksBody,
} from './server/aiShared.ts';
import {
  closeDatabase,
  initDatabase,
  insertLeaderboardEntry,
  listLeaderboardEntries,
  runDatabaseBackup,
} from './server/db.ts';

function readFirebaseAuthDomain(): string {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { authDomain?: unknown };
    if (
      typeof parsed.authDomain === 'string' &&
      /^[a-z0-9.-]+\.(firebaseapp\.com|web\.app)$/i.test(parsed.authDomain.trim())
    ) {
      return parsed.authDomain.trim();
    }
  } catch {
    // Fallback below if config cannot be read
  }
  return '';
}

const FIREBASE_AUTH_DOMAIN = readFirebaseAuthDomain();

const PORT = Number(process.env.PORT) || 3000;

// Server-only HMAC key for single-use leaderboard game sessions (never exposed to client)
const LEADERBOARD_SIGNING_SECRET =
  process.env.LEADERBOARD_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface LeaderboardEntry {
  id: string;
  playerName: string;
  game: 'quiz' | 'daily' | 'memory' | 'math' | 'word' | 'pattern';
  score: number;
  accuracy: number;
  language: 'en' | 'hi';
  createdAt: string;
}

const VALID_GAMES = new Set(['quiz', 'daily', 'memory', 'math', 'word', 'pattern']);

const GAME_RULES: Record<
  LeaderboardEntry['game'],
  { maxScore: number; minDurationMs: number }
> = {
  quiz: { maxScore: 3500, minDurationMs: 4000 },
  daily: { maxScore: 600, minDurationMs: 3000 },
  memory: { maxScore: 5000, minDurationMs: 3000 },
  math: { maxScore: 3000, minDurationMs: 5000 },
  word: { maxScore: 300, minDurationMs: 2000 },
  pattern: { maxScore: 400, minDurationMs: 3000 },
};

const SESSION_TTL_MS = 30 * 60 * 1000;
const consumedSessionIds = new Map<string, number>();

const rateLimiter = new SlidingWindowRateLimiter();
const recentSubmissionCooldown = new Map<string, number>();

function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function signSessionToken(game: LeaderboardEntry['game']): string {
  const issuedAt = Date.now();
  const payload = {
    sid: crypto.randomBytes(16).toString('hex'),
    game,
    issuedAt,
    exp: issuedAt + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', LEADERBOARD_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAndConsumeSessionToken(
  token: string,
  expectedGame: LeaderboardEntry['game']
): { ok: true } | { ok: false; status: number; error: string } {
  if (typeof token !== 'string' || !token.includes('.') || token.length > 512) {
    return { ok: false, status: 400, error: 'Missing or invalid game session token.' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, status: 400, error: 'Malformed game session token.' };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', LEADERBOARD_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, status: 403, error: 'Invalid game session signature.' };
  }

  let parsed: { sid?: unknown; game?: unknown; issuedAt?: unknown; exp?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as typeof parsed;
  } catch {
    return { ok: false, status: 400, error: 'Corrupted game session payload.' };
  }

  if (
    typeof parsed.sid !== 'string' ||
    parsed.game !== expectedGame ||
    typeof parsed.issuedAt !== 'number' ||
    typeof parsed.exp !== 'number'
  ) {
    return { ok: false, status: 400, error: 'Session token does not match this game.' };
  }

  const now = Date.now();
  if (now > parsed.exp) {
    return { ok: false, status: 400, error: 'Game session expired. Please play a fresh round.' };
  }

  if (consumedSessionIds.has(parsed.sid)) {
    return { ok: false, status: 409, error: 'This round score has already been submitted.' };
  }

  const minDurationMs = GAME_RULES[expectedGame].minDurationMs;
  if (now - parsed.issuedAt < minDurationMs) {
    return {
      ok: false,
      status: 400,
      error: 'Round completed too quickly to submit to the public leaderboard.',
    };
  }

  consumedSessionIds.set(parsed.sid, parsed.exp);
  if (consumedSessionIds.size > 5000) {
    for (const [sid, exp] of consumedSessionIds.entries()) {
      if (exp < now) consumedSessionIds.delete(sid);
    }
  }
  return { ok: true };
}

// Gemini AI helpers, validation, and resilience logic live in ./server/aiShared.ts

function verifySameOriginIfPresent(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !origin.trim()) {
    return true;
  }
  const expectedHost = (
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host'].split(',')[0].trim()) ||
    req.headers.host ||
    ''
  ).toLowerCase();
  if (!expectedHost) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

async function createApp() {
  initDatabase();
  void runDatabaseBackup('startup');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers for public launch (microphone kept allowed for Web Speech API)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // First-party Firebase Auth & Firebase config reverse proxy (/__/auth/* & /__/firebase/*)
  // Enables popup & redirect sign-in on Android Chrome without third-party cookie/referrer failures.
  if (FIREBASE_AUTH_DOMAIN) {
    app.use(['/__/auth', '/__/firebase'], async (req, res) => {
      const isFirebaseConfigRoute = req.baseUrl === '/__/firebase';
      const allowedMethods = isFirebaseConfigRoute ? ['GET', 'HEAD'] : ['GET', 'HEAD', 'POST'];
      if (!allowedMethods.includes(req.method)) {
        res.status(405).send('Method Not Allowed');
        return;
      }

      const rawUrl = req.originalUrl || '';
      try {
        const parsed = new URL(rawUrl, 'https://localhost');
        const decodedPath = decodeURIComponent(parsed.pathname);
        if (
          (!decodedPath.startsWith('/__/auth') && !decodedPath.startsWith('/__/firebase')) ||
          decodedPath.includes('..') ||
          decodedPath.includes('\\')
        ) {
          res.status(400).send('Invalid auth handler path');
          return;
        }
      } catch {
        res.status(400).send('Invalid auth handler path');
        return;
      }

      try {
        let reqBody: Buffer | undefined;
        if (req.method === 'POST') {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          for await (const chunk of req) {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buf.length;
            if (totalBytes > 64 * 1024) {
              res.status(413).send('Payload Too Large');
              return;
            }
            chunks.push(buf);
          }
          reqBody = Buffer.concat(chunks);
        }

        const forwardHeaders: Record<string, string> = {};
        if (typeof req.headers['content-type'] === 'string') {
          forwardHeaders['content-type'] = req.headers['content-type'];
        }
        if (typeof req.headers.accept === 'string') {
          forwardHeaders.accept = req.headers.accept;
        }
        if (typeof req.headers['accept-language'] === 'string') {
          forwardHeaders['accept-language'] = req.headers['accept-language'];
        }
        if (typeof req.headers['user-agent'] === 'string') {
          forwardHeaders['user-agent'] = req.headers['user-agent'];
        }

        const upstreamUrl = `https://${FIREBASE_AUTH_DOMAIN}${rawUrl}`;
        const upstreamRes = await fetch(upstreamUrl, {
          method: req.method,
          headers: forwardHeaders,
          body: reqBody ? new Uint8Array(reqBody) : undefined,
          redirect: 'manual',
        });

        res.status(upstreamRes.status);
        upstreamRes.headers.forEach((value, key) => {
          const lower = key.toLowerCase();
          if (
            lower === 'content-encoding' ||
            lower === 'content-length' ||
            lower === 'transfer-encoding' ||
            lower === 'connection' ||
            lower === 'strict-transport-security'
          ) {
            return;
          }
          if (lower === 'location') {
            const prefix = `https://${FIREBASE_AUTH_DOMAIN}`;
            res.setHeader('location', value.startsWith(prefix) ? value.slice(prefix.length) || '/' : value);
            return;
          }
          res.setHeader(key, value);
        });

        const arrayBuf = await upstreamRes.arrayBuffer();
        res.send(Buffer.from(arrayBuf));
      } catch (err) {
        console.error('[Zindagi Hub] Firebase Auth proxy error:', err);
        res.status(502).send('Unable to reach Firebase Auth handler.');
      }
    });
  }

  // Strict uniform 64 KB JSON body limit across all backend endpoints
  app.use(express.json({ limit: '64kb' }));

  // Reject cross-origin state-changing API requests & non-JSON POST payloads
  app.use('/api', (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (!verifySameOriginIfPresent(req)) {
        res.status(403).json({
          code: 'ORIGIN_FORBIDDEN',
          message: 'Cross-origin API requests are not permitted.',
          messageHi: 'क्रॉस-ओरिजिन API अनुरोध की अनुमति नहीं है।',
        });
        return;
      }
      if (!req.is('application/json')) {
        res.status(415).json({
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Content-Type must be application/json.',
          messageHi: 'Content-Type application/json होना आवश्यक है।',
        });
        return;
      }
    }
    next();
  });

  app.use(
    (
      err: { type?: string; status?: number },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && err.type === 'entity.too.large') {
        res.status(413).json({
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request payload exceeds the size limit.',
          messageHi: 'अनुरोध डेटा अधिकतम आकार सीमा से अधिक है।',
        });
        return;
      }
      if (err && err.type === 'entity.parse.failed') {
        res.status(400).json({
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body.',
          messageHi: 'अमान्य JSON अनुरोध डेटा।',
        });
        return;
      }
      next(err);
    }
  );

  const periodicCleanup = setInterval(() => {
    rateLimiter.prune(60 * 60 * 1000);
    const now = Date.now();
    for (const [sid, exp] of consumedSessionIds.entries()) {
      if (exp < now) consumedSessionIds.delete(sid);
    }
    for (const [k, ts] of recentSubmissionCooldown.entries()) {
      if (now - ts > 60_000) recentSubmissionCooldown.delete(k);
    }
  }, 5 * 60 * 1000);
  periodicCleanup.unref();

  const periodicBackup = setInterval(() => {
    void runDatabaseBackup('scheduled');
  }, 6 * 60 * 60 * 1000);
  periodicBackup.unref();

  const enforceAiRateLimit = (req: express.Request, res: express.Response): boolean => {
    const ip = getClientIp(req);
    const minCheck = rateLimiter.check(`ai:min:${ip}`, 8, 60_000);
    const hrCheck = rateLimiter.check(`ai:hr:${ip}`, 40, 60 * 60_000);
    const globalCheck = rateLimiter.check('ai:global:min', 36, 60_000);

    res.setHeader('X-RateLimit-Limit', '8');
    res.setHeader('X-RateLimit-Remaining', String(minCheck.remaining));

    if (!minCheck.allowed || !hrCheck.allowed || !globalCheck.allowed) {
      const retryAfterSec = Math.max(
        minCheck.retryAfterSec,
        hrCheck.retryAfterSec,
        globalCheck.retryAfterSec
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        code: 'RATE_LIMITED',
        retryAfterSec,
        message: `Too many AI requests. To protect the shared free AI quota, please wait ${retryAfterSec} seconds and try again.`,
        messageHi: `बहुत अधिक AI अनुरोध भेजे गए हैं। निःशुल्क AI कोटा सुरक्षित रखने के लिए कृपया ${retryAfterSec} सेकंड प्रतीक्षा करें और पुनः प्रयास करें।`,
      });
      return false;
    }
    return true;
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'zindagi-hub',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/ai/status', (req, res) => {
    const ip = getClientIp(req);
    const statusCheck = rateLimiter.check(`ai:status:${ip}`, 60, 60_000);
    if (!statusCheck.allowed) {
      res.setHeader('Retry-After', String(statusCheck.retryAfterSec));
      res.status(429).json({
        code: 'RATE_LIMITED',
        retryAfterSec: statusCheck.retryAfterSec,
        message: 'Too many status checks. Please try again shortly.',
      });
      return;
    }
    const client = getGeminiClient();
    res.json({
      available: client !== null,
      model: PRIMARY_MODEL,
    });
  });

  app.post('/api/ai/chat', async (req, res) => {
    if (!enforceAiRateLimit(req, res)) return;

    const client = getGeminiClient();
    if (!client) {
      res.status(503).json({
        code: 'MISSING_KEY',
        message:
          'Zindagi AI is temporarily unavailable because the server AI service is not configured yet. All offline Zindagi Daily and Zindagi Play features remain fully usable.',
        messageHi:
          'सर्वर पर AI सेवा अभी कॉन्फ़िगर न होने के कारण Zindagi AI अस्थायी रूप से अनुपलब्ध है। Zindagi Daily और Zindagi Play की सभी सुविधाएं पूरी तरह चालू हैं।',
      });
      return;
    }

    const validated = validateChatRequestBody(req.body);
    if (!validated.ok) {
      res.status(validated.status).json({
        code: validated.code,
        message: validated.message,
        messageHi: validated.messageHi,
      });
      return;
    }

    const { messages: sanitizedMessages, mode, language, tone, targetLang } = validated.data;

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(': connected\n\n');

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableFinished) {
        clientClosed = true;
      }
    });

    const sendEvent = (payload: Record<string, unknown>) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const sysInstruction = buildSystemInstruction(mode, language, tone, targetLang);
      await runStreamWithResilience(
        client,
        sanitizedMessages,
        sysInstruction,
        (text) => sendEvent({ type: 'chunk', text }),
        () => clientClosed,
        DEFAULT_AI_TIMEOUT_MS
      );

      sendEvent({ type: 'done' });
      if (!res.writableEnded) res.end();
    } catch (err) {
      const classified = classifyGeminiError(err);
      sendEvent({
        type: 'error',
        code: classified.code,
        status: classified.status,
        message: classified.message,
        messageHi: classified.messageHi,
      });
      if (!res.writableEnded) res.end();
    }
  });

  app.post('/api/ai/plan-tasks', async (req, res) => {
    if (!enforceAiRateLimit(req, res)) return;

    const client = getGeminiClient();
    if (!client) {
      res.status(503).json({
        code: 'MISSING_KEY',
        message: 'Zindagi AI task planner is temporarily unavailable because the server AI service is not configured.',
        messageHi: 'सर्वर पर AI सेवा कॉन्फ़िगर न होने के कारण कार्य योजना अस्थायी रूप से अनुपलब्ध है।',
      });
      return;
    }

    const validated = validatePlanTasksBody(req.body);
    if (!validated.ok) {
      res.status(validated.status).json({
        code: validated.code,
        message: validated.message,
        messageHi: validated.messageHi,
      });
      return;
    }

    try {
      const safeTasks = await generatePlanTasksWithResilience(
        client,
        validated.data.planText,
        validated.data.language,
        DEFAULT_AI_TIMEOUT_MS
      );
      res.json({ tasks: safeTasks });
    } catch (err) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
        messageHi: classified.messageHi,
      });
    }
  });

  app.get('/api/leaderboard', (req, res) => {
    const ip = getClientIp(req);
    const readCheck = rateLimiter.check(`lb:read:${ip}`, 60, 60_000);
    if (!readCheck.allowed) {
      res.setHeader('Retry-After', String(readCheck.retryAfterSec));
      res.status(429).json({ error: 'Too many leaderboard requests. Please wait a moment.' });
      return;
    }

    const gameParam = typeof req.query.game === 'string' ? req.query.game : 'all';
    const entries = listLeaderboardEntries(gameParam);
    res.json({ entries });
  });

  app.post('/api/leaderboard/session', (req, res) => {
    const ip = getClientIp(req);
    const sessCheck = rateLimiter.check(`lb:session:${ip}`, 30, 60_000);
    if (!sessCheck.allowed) {
      res.setHeader('Retry-After', String(sessCheck.retryAfterSec));
      res.status(429).json({ error: 'Too many game sessions started. Please wait briefly.' });
      return;
    }

    if (!isPlainObject(req.body) || typeof req.body.game !== 'string' || !VALID_GAMES.has(req.body.game)) {
      res.status(400).json({ error: 'Invalid game type for leaderboard session.' });
      return;
    }

    const game = req.body.game as LeaderboardEntry['game'];
    const sessionToken = signSessionToken(game);
    res.json({ sessionToken, expiresInSec: Math.round(SESSION_TTL_MS / 1000) });
  });

  app.post('/api/leaderboard', (req, res) => {
    const ip = getClientIp(req);
    const minCheck = rateLimiter.check(`lb:sub:min:${ip}`, 6, 60_000);
    const hrCheck = rateLimiter.check(`lb:sub:hr:${ip}`, 25, 60 * 60_000);
    if (!minCheck.allowed || !hrCheck.allowed) {
      const retryAfterSec = Math.max(minCheck.retryAfterSec, hrCheck.retryAfterSec);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many score submissions. Please wait ${retryAfterSec} seconds before submitting again.`,
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid leaderboard submission payload.' });
      return;
    }

    const body = req.body as {
      playerName?: unknown;
      game?: unknown;
      score?: unknown;
      accuracy?: unknown;
      language?: unknown;
      sessionToken?: unknown;
    };

    const rawName = typeof body.playerName === 'string' ? body.playerName : '';
    const cleanName = rawName
      .replace(/[\u0000-\u001F\u007F<>&"']/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 24);
    const game =
      typeof body.game === 'string' && VALID_GAMES.has(body.game)
        ? (body.game as LeaderboardEntry['game'])
        : null;
    const score =
      typeof body.score === 'number' && Number.isFinite(body.score) ? Math.round(body.score) : -1;
    const accuracy =
      typeof body.accuracy === 'number' && Number.isFinite(body.accuracy)
        ? Math.round(body.accuracy)
        : -1;
    const language = body.language === 'hi' ? 'hi' : 'en';

    if (!game) {
      res.status(400).json({ error: 'Invalid game mode.' });
      return;
    }
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Player name must be between 2 and 24 valid characters.' });
      return;
    }
    const maxAllowedScore = GAME_RULES[game].maxScore;
    if (score <= 0 || score > maxAllowedScore) {
      res.status(400).json({ error: `Score must be between 1 and ${maxAllowedScore} for ${game}.` });
      return;
    }
    if (accuracy < 0 || accuracy > 100) {
      res.status(400).json({ error: 'Accuracy must be between 0 and 100.' });
      return;
    }

    const cooldownKey = `${ip}:${cleanName.toLowerCase()}:${game}`;
    const lastSubmitAt = recentSubmissionCooldown.get(cooldownKey) ?? 0;
    const now = Date.now();
    if (now - lastSubmitAt < 15_000) {
      res.status(429).json({
        error: 'Please wait a few seconds before submitting another score for this game.',
      });
      return;
    }

    const sessionResult = verifyAndConsumeSessionToken(
      typeof body.sessionToken === 'string' ? body.sessionToken : '',
      game
    );
    if (!sessionResult.ok) {
      res.status(sessionResult.status).json({ error: sessionResult.error });
      return;
    }

    recentSubmissionCooldown.set(cooldownKey, now);

    const entry = insertLeaderboardEntry({
      userId: null,
      playerName: cleanName,
      game,
      score,
      accuracy,
      language,
    });
    const entries = listLeaderboardEntries('all');
    res.status(201).json({ entry, entries });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
      messageHi: 'API एंडपॉइंट उपलब्ध नहीं है।',
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';

    if (disableHmr) {
      const noopViteClientModule = `
const sheetsMap = new Map();

export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id) || document.querySelector(\`style[data-vite-dev-id="\${CSS.escape(id)}"]\`);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url) {
  return url;
}

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};
export class ErrorOverlay extends BaseElement {}
`.trimStart();

      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noopViteClientModule);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: disableHmr
        ? { middlewareMode: true, hmr: false, ws: false }
        : { middlewareMode: true, hmr: { server: httpServer }, ws: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const server = httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Zindagi Hub server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`[Zindagi Hub] Received ${signal}, shutting down gracefully...`);
    clearInterval(periodicCleanup);
    clearInterval(periodicBackup);
    server.close(() => {
      closeDatabase();
      process.exit(0);
    });
    setTimeout(() => {
      closeDatabase();
      process.exit(0);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

createApp().catch((err) => {
  console.error('Failed to start Zindagi Hub server:', err);
  process.exit(1);
});
