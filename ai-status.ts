import {
  getWebClientIp,
  hasGeminiApiKey,
  jsonResponse,
  PRIMARY_MODEL,
  SlidingWindowRateLimiter,
} from '../../server/httpShared.ts';

const rateLimiter = new SlidingWindowRateLimiter();

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return jsonResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' }, 405);
  }

  const ip = getWebClientIp(req);
  const statusCheck = rateLimiter.check(`ai:status:${ip}`, 60, 60_000);
  if (!statusCheck.allowed) {
    return jsonResponse(
      {
        code: 'RATE_LIMITED',
        retryAfterSec: statusCheck.retryAfterSec,
        message: 'Too many status checks. Please try again shortly.',
      },
      429,
      { 'Retry-After': String(statusCheck.retryAfterSec) }
    );
  }

  return jsonResponse({
    available: hasGeminiApiKey(),
    model: PRIMARY_MODEL,
  });
};
