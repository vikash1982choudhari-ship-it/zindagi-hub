import { jsonResponse } from '../../server/httpShared.ts';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return jsonResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' }, 405);
  }
  return jsonResponse({
    ok: true,
    service: 'zindagi-hub',
    runtime: 'netlify-functions',
    timestamp: new Date().toISOString(),
  });
};
