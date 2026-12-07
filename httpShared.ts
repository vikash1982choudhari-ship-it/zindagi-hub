export const PRIMARY_MODEL = 'gemini-3.1-flash-lite';
export const MAX_API_BODY_BYTES = 64 * 1024;

export function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function hasGeminiApiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, number[]>();
  private readonly maxKeys = 5000;

  check(
    key: string,
    limit: number,
    windowMs: number
  ): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = this.store.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= limit) {
      const oldest = recent[0];
      const retryAfterMs = Math.max(1000, oldest + windowMs - now);
      this.store.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.store.set(key, recent);

    if (this.store.size > this.maxKeys) {
      this.prune(windowMs);
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - recent.length),
      retryAfterSec: 0,
    };
  }

  prune(maxWindowMs: number): void {
    const cutoff = Date.now() - maxWindowMs;
    for (const [key, timestamps] of this.store.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.store.delete(key);
      } else {
        this.store.set(key, recent);
      }
    }
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export function getWebClientIp(req: Request): string {
  const nfIp = req.headers.get('x-nf-client-connection-ip')?.trim();
  if (nfIp) return nfIp;
  const xff = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (xff) return xff;
  return 'unknown';
}

export function verifyWebSameOriginIfPresent(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin || !origin.trim()) return true;
  const expectedHost = (
    req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    req.headers.get('host') ||
    new URL(req.url).host ||
    ''
  ).toLowerCase();
  if (!expectedHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

export async function readWebJsonBody(
  req: Request,
  maxBytes = MAX_API_BODY_BYTES
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      response: jsonResponse(
        {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Content-Type must be application/json.',
          messageHi: 'Content-Type application/json होना आवश्यक है।',
        },
        415
      ),
    };
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        response: jsonResponse(
          {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Request payload exceeds the size limit.',
            messageHi: 'अनुरोध डेटा अधिकतम आकार सीमा से अधिक है।',
          },
          413
        ),
      };
    }
  }

  try {
    const reader = req.body?.getReader();
    let rawText = '';
    if (reader) {
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            await reader.cancel().catch(() => {});
            return {
              ok: false,
              response: jsonResponse(
                {
                  code: 'PAYLOAD_TOO_LARGE',
                  message: 'Request payload exceeds the size limit.',
                  messageHi: 'अनुरोध डेटा अधिकतम आकार सीमा से अधिक है।',
                },
                413
              ),
            };
          }
          chunks.push(value);
        }
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      rawText = new TextDecoder().decode(merged);
    } else {
      rawText = await req.text();
      if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
        return {
          ok: false,
          response: jsonResponse(
            {
              code: 'PAYLOAD_TOO_LARGE',
              message: 'Request payload exceeds the size limit.',
              messageHi: 'अनुरोध डेटा अधिकतम आकार सीमा से अधिक है।',
            },
            413
          ),
        };
      }
    }

    if (!rawText.trim()) {
      return {
        ok: false,
        response: jsonResponse(
          {
            code: 'INVALID_JSON',
            message: 'Malformed JSON request body.',
            messageHi: 'अमान्य JSON अनुरोध डेटा।',
          },
          400
        ),
      };
    }

    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: jsonResponse(
        {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body.',
          messageHi: 'अमान्य JSON अनुरोध डेटा।',
        },
        400
      ),
    };
  }
}
