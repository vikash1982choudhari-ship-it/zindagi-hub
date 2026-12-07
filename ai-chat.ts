import {
  buildSystemInstruction,
  classifyGeminiError,
  getGeminiClient,
  getWebClientIp,
  jsonResponse,
  NETLIFY_AI_TIMEOUT_MS,
  readWebJsonBody,
  runStreamWithResilience,
  SlidingWindowRateLimiter,
  validateChatRequestBody,
  verifyWebSameOriginIfPresent,
} from '../../server/aiShared.ts';

const rateLimiter = new SlidingWindowRateLimiter();

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse(
      { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' },
      405
    );
  }

  if (!verifyWebSameOriginIfPresent(req)) {
    return jsonResponse(
      {
        code: 'ORIGIN_FORBIDDEN',
        message: 'Cross-origin API requests are not permitted.',
        messageHi: 'क्रॉस-ओरिजिन API अनुरोध की अनुमति नहीं है।',
      },
      403
    );
  }

  const ip = getWebClientIp(req);
  const minCheck = rateLimiter.check(`ai:min:${ip}`, 8, 60_000);
  const hrCheck = rateLimiter.check(`ai:hr:${ip}`, 40, 60 * 60_000);
  const globalCheck = rateLimiter.check('ai:global:min', 36, 60_000);

  if (!minCheck.allowed || !hrCheck.allowed || !globalCheck.allowed) {
    const retryAfterSec = Math.max(
      minCheck.retryAfterSec,
      hrCheck.retryAfterSec,
      globalCheck.retryAfterSec
    );
    return jsonResponse(
      {
        code: 'RATE_LIMITED',
        retryAfterSec,
        message: `Too many AI requests. To protect the shared free AI quota, please wait ${retryAfterSec} seconds and try again.`,
        messageHi: `बहुत अधिक AI अनुरोध भेजे गए हैं। निःशुल्क AI कोटा सुरक्षित रखने के लिए कृपया ${retryAfterSec} सेकंड प्रतीक्षा करें और पुनः प्रयास करें।`,
      },
      429,
      {
        'Retry-After': String(retryAfterSec),
        'X-RateLimit-Limit': '8',
        'X-RateLimit-Remaining': '0',
      }
    );
  }

  const client = getGeminiClient();
  if (!client) {
    return jsonResponse(
      {
        code: 'MISSING_KEY',
        message:
          'Zindagi AI is temporarily unavailable because the server AI service is not configured yet. All offline Zindagi Daily and Zindagi Play features remain fully usable.',
        messageHi:
          'सर्वर पर AI सेवा अभी कॉन्फ़िगर न होने के कारण Zindagi AI अस्थायी रूप से अनुपलब्ध है। Zindagi Daily और Zindagi Play की सभी सुविधाएं पूरी तरह चालू हैं।',
      },
      503
    );
  }

  const parsedBody = await readWebJsonBody(req);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validateChatRequestBody(parsedBody.data);
  if (!validated.ok) {
    return jsonResponse(
      {
        code: validated.code,
        message: validated.message,
        messageHi: validated.messageHi,
      },
      validated.status
    );
  }

  const { messages, mode, language, tone, targetLang } = validated.data;
  const sysInstruction = buildSystemInstruction(mode, language, tone, targetLang);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const onAbort = () => {
        closed = true;
      };
      req.signal?.addEventListener('abort', onAbort, { once: true });

      const sendRaw = (line: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(line));
        } catch {
          closed = true;
        }
      };

      const sendEvent = (payload: Record<string, unknown>) => {
        sendRaw(`data: ${JSON.stringify(payload)}\n\n`);
      };

      sendRaw(': connected\n\n');

      try {
        await runStreamWithResilience(
          client,
          messages,
          sysInstruction,
          (text) => sendEvent({ type: 'chunk', text }),
          () => closed,
          NETLIFY_AI_TIMEOUT_MS
        );
        sendEvent({ type: 'done' });
      } catch (err) {
        const classified = classifyGeminiError(err);
        sendEvent({
          type: 'error',
          code: classified.code,
          status: classified.status,
          message: classified.message,
          messageHi: classified.messageHi,
        });
      } finally {
        req.signal?.removeEventListener('abort', onAbort);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
      'X-RateLimit-Limit': '8',
      'X-RateLimit-Remaining': String(minCheck.remaining),
    },
  });
};
