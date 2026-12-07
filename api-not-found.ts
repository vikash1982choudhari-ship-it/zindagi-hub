import { jsonResponse } from '../../server/httpShared.ts';

export default async (): Promise<Response> => {
  return jsonResponse(
    {
      code: 'NOT_FOUND',
      message: 'API endpoint not found.',
      messageHi: 'API एंडपॉइंट उपलब्ध नहीं है।',
    },
    404
  );
};
