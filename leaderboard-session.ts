import {
  jsonResponse,
  readWebJsonBody,
  verifyWebSameOriginIfPresent,
} from '../../server/httpShared.ts';

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' }, 405);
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

  const parsedBody = await readWebJsonBody(req);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  return jsonResponse({
    sessionToken: null,
    cloudSignInRequired: true,
    storageMode: 'serverless-stateless',
    message:
      'Sign in with Google to save scores to the Cloud Firestore leaderboard. Guest scores stay saved locally.',
    messageHi:
      'Cloud Firestore लीडरबोर्ड पर स्कोर सहेजने के लिए Google से साइन इन करें। अतिथि स्कोर इस डिवाइस पर सुरक्षित रहते हैं।',
  });
};
