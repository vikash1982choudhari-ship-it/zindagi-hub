import {
  jsonResponse,
  readWebJsonBody,
  verifyWebSameOriginIfPresent,
} from '../../server/httpShared.ts';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'GET' || req.method === 'HEAD') {
    return jsonResponse({
      entries: [],
      cloudSignInRequired: true,
      storageMode: 'serverless-stateless',
      message:
        'Public leaderboard sync on Netlify requires signing in with Google (Cloud Firestore). Your guest Personal Bests and recent game history stay saved in this browser.',
      messageHi:
        'Netlify पर पब्लिक लीडरबोर्ड देखने और स्कोर सहेजने के लिए Google से साइन इन (Cloud Firestore) करें। अतिथि मोड में आपके पर्सनल बेस्ट इस ब्राउज़र में सुरक्षित रहते हैं।',
    });
  }

  if (req.method === 'POST') {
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

    return jsonResponse(
      {
        code: 'CLOUD_SIGNIN_REQUIRED',
        cloudSignInRequired: true,
        error:
          'Guest global leaderboard is unavailable on stateless serverless hosting. Sign in with Google in Settings to publish scores to Cloud Firestore; your local personal best stays saved.',
        errorHi:
          'सर्वरलेस होस्टिंग पर अतिथि ग्लोबल लीडरबोर्ड उपलब्ध नहीं है। Cloud Firestore लीडरबोर्ड पर स्कोर सहेजने के लिए Google से साइन इन करें; आपका स्थानीय स्कोर सुरक्षित है।',
      },
      503
    );
  }

  return jsonResponse({ code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' }, 405);
};
