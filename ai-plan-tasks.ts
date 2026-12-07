import {
  classifyGeminiError,
  generatePlanTasksWithResilience,
  getGeminiClient,
  getWebClientIp,
  jsonResponse,
  NETLIFY_AI_TIMEOUT_MS,
  readWebJsonBody,
  SlidingWindowRateLimiter,
  validatePlanTasksBody,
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
      { 'Retry-After': String(retryAfterSec) }
    );
  }

  const client = getGeminiClient();
  if (!client) {
    return jsonResponse(
      {
        code: 'MISSING_KEY',
        message:
          'Zindagi AI task planner is temporarily unavailable because the server AI service is not configured.',
        messageHi:
          'सर्वर पर AI सेवा कॉन्फ़िगर न होने के कारण कार्य योजना अस्थायी रूप से अनुपलब्ध है।',
      },
      503
    );
  }

  const parsedBody = await readWebJsonBody(req);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validated = validatePlanTasksBody(parsedBody.data);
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

  try {
    const tasks = await generatePlanTasksWithResilience(
      client,
      validated.data.planText,
      validated.data.language,
      NETLIFY_AI_TIMEOUT_MS
    );
    return jsonResponse({ tasks });
  } catch (err) {
    const classified = classifyGeminiError(err);
    return jsonResponse(
      {
        code: classified.code,
        message: classified.message,
        messageHi: classified.messageHi,
      },
      classified.status
    );
  }
};
