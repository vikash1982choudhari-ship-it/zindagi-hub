import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  hasGeminiApiKey,
  isPlainObject,
  MAX_API_BODY_BYTES,
  PRIMARY_MODEL,
  SlidingWindowRateLimiter,
  getWebClientIp,
  jsonResponse,
  readWebJsonBody,
  verifyWebSameOriginIfPresent,
} from './httpShared.ts';

export {
  hasGeminiApiKey,
  isPlainObject,
  MAX_API_BODY_BYTES,
  PRIMARY_MODEL,
  SlidingWindowRateLimiter,
  getWebClientIp,
  jsonResponse,
  readWebJsonBody,
  verifyWebSameOriginIfPresent,
};

export const FALLBACK_FREE_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_AI_TIMEOUT_MS = 14000;
export const NETLIFY_AI_TIMEOUT_MS = 8200;

export const VALID_MODES = new Set(['chat', 'writer', 'translator', 'study', 'planner']);
export const VALID_TONES = new Set(['professional', 'friendly', 'concise']);
export const VALID_TARGET_LANGS = new Set(['auto', 'hi', 'en']);

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`AI_TIMEOUT: ${label} exceeded ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function isRetryableOrFallbackError(err: unknown): boolean {
  const errStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 0;
  const rawMsg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    errStatus === 503 ||
    errStatus === 429 ||
    errStatus === 500 ||
    errStatus === 502 ||
    errStatus === 504 ||
    rawMsg.includes('ai_timeout') ||
    rawMsg.includes('503') ||
    rawMsg.includes('429') ||
    rawMsg.includes('unavailable') ||
    rawMsg.includes('high demand') ||
    rawMsg.includes('overloaded') ||
    rawMsg.includes('resource_exhausted') ||
    rawMsg.includes('quota') ||
    rawMsg.includes('rate limit') ||
    rawMsg.includes('econnreset') ||
    rawMsg.includes('etimedout') ||
    rawMsg.includes('fetch failed')
  );
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function classifyGeminiError(err: unknown): {
  status: number;
  code: 'QUOTA_EXHAUSTED' | 'KEY_ERROR' | 'SERVICE_BUSY' | 'MODEL_ERROR' | 'TIMEOUT_ERROR' | 'UPSTREAM_ERROR';
  message: string;
  messageHi: string;
} {
  const errStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 0;
  const rawMsg = err instanceof Error ? err.message : String(err);
  console.error('[Zindagi AI upstream error]', errStatus || 'ERR', rawMsg.slice(0, 200));
  const lower = rawMsg.toLowerCase();

  if (
    errStatus === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      message:
        'Free AI quota exhausted for now. Gemini free tier limits requests per minute and per day. Please wait a moment and try again later—your local tasks, notes, habits, expenses, and brain games remain 100% available offline.',
      messageHi:
        'निःशुल्क AI कोटा अभी समाप्त हो गया है। Gemini के फ्री टियर में प्रति मिनट और प्रति दिन अनुरोध की सीमा होती है। कृपया थोड़ी देर बाद फिर प्रयास करें—आपके टास्क, नोट्स, हैबिट्स, खर्च और ब्रेन गेम्स ऑफ़लाइन भी पूरी तरह काम करते रहेंगे।',
    };
  }

  if (lower.includes('ai_timeout') || lower.includes('timed out') || lower.includes('etimedout')) {
    return {
      status: 504,
      code: 'TIMEOUT_ERROR',
      message: 'Zindagi AI took too long to respond. Please tap Try Again in a few seconds.',
      messageHi:
        'ज़िन्दगी AI से उत्तर आने में अपेक्षा से अधिक समय लगा। कृपया कुछ सेकंड बाद "पुनः प्रयास करें" पर टैप करें।',
    };
  }

  if (
    errStatus === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return {
      status: 503,
      code: 'SERVICE_BUSY',
      message:
        'Free AI servers are experiencing temporary high demand right now. Please tap Try Again in a few seconds.',
      messageHi:
        'निःशुल्क AI सर्वर पर अभी अस्थायी रूप से अधिक लोड है। कृपया कुछ सेकंड बाद "पुनः प्रयास करें" पर टैप करें।',
    };
  }

  if (
    errStatus === 403 ||
    errStatus === 401 ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('unauthorized')
  ) {
    return {
      status: 403,
      code: 'KEY_ERROR',
      message:
        'AI service credentials are invalid or restricted on the server. Please verify the server AI configuration.',
      messageHi:
        'सर्वर पर AI सेवा की कुंजी अमान्य या प्रतिबंधित है। कृपया सर्वर AI कॉन्फ़िगरेशन जांचें।',
    };
  }

  if (errStatus === 404 || lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 502,
      code: 'MODEL_ERROR',
      message: 'The AI model is temporarily unavailable. Please try again shortly.',
      messageHi: 'AI मॉडल अभी अस्थायी रूप से उपलब्ध नहीं है। कृपया कुछ देर बाद पुनः प्रयास करें।',
    };
  }

  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Unable to reach Zindagi AI right now. Please check your connection and try again.',
    messageHi: 'अभी Zindagi AI से संपर्क नहीं हो पा रहा है। कृपया अपना इंटरनेट जांचें और फिर प्रयास करें।',
  };
}

export function buildSystemInstruction(
  mode: string,
  language: string,
  tone?: string,
  targetLang?: string
): string {
  const langLabel =
    language === 'hi' ? 'Hindi (Devanagari script, natural conversational tone)' : 'English';
  const base = `You are Zindagi AI, a thoughtful, practical, bilingual assistant inside Zindagi Hub for users in India and around the world. Respond primarily in ${langLabel} unless the user explicitly writes in another language or asks for translation. Keep answers clear, well-structured, concise, and immediately useful.`;

  switch (mode) {
    case 'writer':
      return `${base} You are acting as a Writing Assistant. Help draft, polish, or rewrite emails, letters, applications, social posts, and essays. Requested tone: ${tone || 'professional'}. Provide clean, ready-to-send text.`;
    case 'translator':
      return `${base} You are acting as a Bilingual Translator (English <-> Hindi). Target output language: ${targetLang === 'hi' ? 'Hindi (Devanagari) with helpful Romanized pronunciation in parentheses for key phrases' : targetLang === 'en' ? 'Natural English' : 'Auto-detect and translate accurately between Hindi and English'}. Preserve tone, idioms, and clarity.`;
    case 'study':
      return `${base} You are acting as a Study Helper & Tutor. Explain concepts clearly step-by-step using simple analogies, worked examples, and 2-3 quick self-check questions at the end when helpful.`;
    case 'planner':
      return `${base} You are acting as a Daily Planner. Turn the user's goals, errands, or messy thoughts into a realistic, time-blocked daily action plan with 3-7 concrete steps, realistic time estimates, and top priority highlighted.`;
    default:
      return base;
  }
}

export async function streamModelResponse(
  client: GoogleGenAI,
  model: string,
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  onChunk: (text: string) => void,
  isClientClosed: () => boolean,
  timeoutMs = DEFAULT_AI_TIMEOUT_MS
): Promise<number> {
  const deadline = Date.now() + timeoutMs;
  const config =
    model === FALLBACK_FREE_MODEL
      ? { systemInstruction, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
      : { systemInstruction };

  const stream = await withTimeout(
    client.models.generateContentStream({
      model,
      contents,
      config,
    }),
    timeoutMs,
    `generateContentStream(${model})`
  );

  let emitted = 0;
  const iterator = stream[Symbol.asyncIterator]();
  try {
    while (true) {
      if (isClientClosed()) break;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        if (emitted === 0) {
          throw new Error(`AI_TIMEOUT: stream(${model}) exceeded ${timeoutMs}ms`);
        }
        break;
      }
      const nextChunk = await withTimeout(
        iterator.next(),
        remaining,
        `streamChunk(${model})`
      );
      if (nextChunk.done) break;
      if (nextChunk.value?.text) {
        emitted += 1;
        onChunk(nextChunk.value.text);
      }
    }
  } finally {
    if (typeof iterator.return === 'function') {
      void iterator.return(undefined).catch(() => {});
    }
  }
  return emitted;
}

export async function runStreamWithResilience(
  client: GoogleGenAI,
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  onChunk: (text: string) => void,
  isClientClosed: () => boolean,
  timeoutMs = DEFAULT_AI_TIMEOUT_MS
): Promise<void> {
  let emitted = 0;
  const startedAt = Date.now();
  const wrappedOnChunk = (text: string) => {
    emitted += 1;
    onChunk(text);
  };

  try {
    await streamModelResponse(
      client,
      PRIMARY_MODEL,
      contents,
      systemInstruction,
      wrappedOnChunk,
      isClientClosed,
      timeoutMs
    );
    return;
  } catch (firstErr) {
    if (emitted > 0 || !isRetryableOrFallbackError(firstErr) || isClientClosed()) {
      throw firstErr;
    }
    const elapsed = Date.now() - startedAt;
    const remaining = timeoutMs - elapsed;
    if (timeoutMs <= NETLIFY_AI_TIMEOUT_MS && remaining < 2500) {
      throw firstErr;
    }
    await sleep(300);
    const nextTimeout = timeoutMs <= NETLIFY_AI_TIMEOUT_MS ? Math.max(2000, remaining - 300) : timeoutMs;
    try {
      await streamModelResponse(
        client,
        FALLBACK_FREE_MODEL,
        contents,
        systemInstruction,
        wrappedOnChunk,
        isClientClosed,
        nextTimeout
      );
      return;
    } catch (fallbackErr) {
      if (emitted > 0 || !isRetryableOrFallbackError(fallbackErr) || isClientClosed()) {
        throw fallbackErr;
      }
      if (timeoutMs <= NETLIFY_AI_TIMEOUT_MS) {
        throw fallbackErr;
      }
      await sleep(450);
      await streamModelResponse(
        client,
        PRIMARY_MODEL,
        contents,
        systemInstruction,
        wrappedOnChunk,
        isClientClosed,
        timeoutMs
      );
    }
  }
}

export interface ValidatedChatPayload {
  messages: Array<{ role: string; parts: Array<{ text: string }> }>;
  mode: string;
  language: 'en' | 'hi';
  tone?: string;
  targetLang?: string;
}

export function validateChatRequestBody(
  raw: unknown
):
  | { ok: true; data: ValidatedChatPayload }
  | { ok: false; status: number; code: string; message: string; messageHi: string } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Request body must be a JSON object.',
      messageHi: 'अनुरोध डेटा एक वैध JSON ऑब्जेक्ट होना चाहिए।',
    };
  }

  const body = raw as {
    messages?: unknown;
    mode?: unknown;
    language?: unknown;
    tone?: unknown;
    targetLang?: unknown;
  };

  if (body.mode !== undefined && (typeof body.mode !== 'string' || !VALID_MODES.has(body.mode))) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid AI assistant mode.',
      messageHi: 'अमान्य AI सहायक मोड।',
    };
  }
  if (body.tone !== undefined && (typeof body.tone !== 'string' || !VALID_TONES.has(body.tone))) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid writing tone.',
      messageHi: 'अमान्य लेखन लहज़ा।',
    };
  }
  if (
    body.targetLang !== undefined &&
    (typeof body.targetLang !== 'string' || !VALID_TARGET_LANGS.has(body.targetLang))
  ) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Invalid translation target language.',
      messageHi: 'अमान्य अनुवाद लक्ष्य भाषा।',
    };
  }

  const mode = typeof body.mode === 'string' ? body.mode : 'chat';
  const language: 'en' | 'hi' = body.language === 'hi' ? 'hi' : 'en';
  const tone = typeof body.tone === 'string' ? body.tone : undefined;
  const targetLang = typeof body.targetLang === 'string' ? body.targetLang : undefined;

  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 30) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Please provide between 1 and 30 conversation messages.',
      messageHi: 'कृपया 1 से 30 के बीच वार्तालाप संदेश भेजें।',
    };
  }

  const sanitizedMessages: Array<{ role: string; parts: Array<{ text: string }> }> = [];
  for (const item of body.messages.slice(-14)) {
    if (
      !isPlainObject(item) ||
      (item.role !== 'user' && item.role !== 'assistant') ||
      typeof item.text !== 'string'
    ) {
      return {
        ok: false,
        status: 400,
        code: 'BAD_REQUEST',
        message: 'Each message must have a valid role and text string.',
        messageHi: 'प्रत्येक संदेश में सही भूमिका और टेक्स्ट होना आवश्यक है।',
      };
    }
    const trimmed = item.text.trim();
    if (!trimmed) continue;
    if (trimmed.length > 2500) {
      return {
        ok: false,
        status: 400,
        code: 'BAD_REQUEST',
        message: 'Individual messages cannot exceed 2,500 characters.',
        messageHi: 'एक संदेश 2,500 अक्षरों से अधिक नहीं हो सकता।',
      };
    }
    sanitizedMessages.push({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: trimmed }],
    });
  }

  const totalChars = sanitizedMessages.reduce((sum, m) => sum + m.parts[0].text.length, 0);
  if (sanitizedMessages.length === 0 || totalChars > 12000) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message:
        sanitizedMessages.length === 0
          ? 'Please enter a message before sending.'
          : 'Conversation context is too long (max 12,000 characters). Please start a New Chat.',
      messageHi:
        sanitizedMessages.length === 0
          ? 'कृपया भेजने से पहले अपना संदेश लिखें।'
          : 'बातचीत बहुत लंबी हो गई है (अधिकतम 12,000 अक्षर)। कृपया "नई चैट" शुरू करें।',
    };
  }

  return {
    ok: true,
    data: {
      messages: sanitizedMessages,
      mode,
      language,
      tone,
      targetLang,
    },
  };
}

export function validatePlanTasksBody(
  raw: unknown
):
  | { ok: true; data: { planText: string; language: 'en' | 'hi' } }
  | { ok: false; status: number; code: string; message: string; messageHi: string } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Request body must be a JSON object.',
      messageHi: 'अनुरोध डेटा एक वैध JSON ऑब्जेक्ट होना चाहिए।',
    };
  }

  const body = raw as { planText?: unknown; language?: unknown };
  if (typeof body.planText !== 'string') {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: 'Plan text must be a valid string.',
      messageHi: 'प्लान टेक्स्ट एक वैध स्ट्रिंग होना चाहिए।',
    };
  }

  const rawTrimmed = body.planText.trim();
  if (!rawTrimmed || rawTrimmed.length > 4000) {
    return {
      ok: false,
      status: 400,
      code: 'BAD_REQUEST',
      message: !rawTrimmed ? 'Plan text is required.' : 'Plan text cannot exceed 4,000 characters.',
      messageHi: !rawTrimmed
        ? 'प्लान टेक्स्ट आवश्यक है।'
        : 'प्लान टेक्स्ट 4,000 अक्षरों से अधिक नहीं हो सकता।',
    };
  }

  return {
    ok: true,
    data: {
      planText: rawTrimmed,
      language: body.language === 'hi' ? 'hi' : 'en',
    },
  };
}

export async function generatePlanTasksWithResilience(
  client: GoogleGenAI,
  planText: string,
  language: 'en' | 'hi',
  timeoutMs = DEFAULT_AI_TIMEOUT_MS
): Promise<Array<{ title: string; category: string; priority: string }>> {
  const promptText = `Extract 3 to 6 concrete, actionable daily tasks from this plan. Keep task titles concise (under 70 characters) in ${language === 'hi' ? 'Hindi' : 'English'}:\n\n${planText}`;
  const schema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        category: { type: Type.STRING, enum: ['work', 'personal', 'health', 'study'] },
        priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
      },
      required: ['title', 'category', 'priority'],
    },
  };

  const startedAt = Date.now();
  let response;
  try {
    response = await withTimeout(
      client.models.generateContent({
        model: PRIMARY_MODEL,
        contents: promptText,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      }),
      timeoutMs,
      `generateContent(${PRIMARY_MODEL})`
    );
  } catch (firstErr) {
    if (!isRetryableOrFallbackError(firstErr)) throw firstErr;
    const remaining = timeoutMs - (Date.now() - startedAt);
    if (timeoutMs <= NETLIFY_AI_TIMEOUT_MS && remaining < 2500) {
      throw firstErr;
    }
    await sleep(300);
    const nextTimeout =
      timeoutMs <= NETLIFY_AI_TIMEOUT_MS ? Math.max(2000, remaining - 300) : timeoutMs;
    response = await withTimeout(
      client.models.generateContent({
        model: FALLBACK_FREE_MODEL,
        contents: promptText,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      }),
      nextTimeout,
      `generateContent(${FALLBACK_FREE_MODEL})`
    );
  }

  const rawText = (response.text ?? '[]')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/```$/, '')
    .trim();
  const parsed = JSON.parse(rawText);
  const validCategories = new Set(['work', 'personal', 'health', 'study']);
  const validPriorities = new Set(['high', 'medium', 'low']);
  return Array.isArray(parsed)
    ? parsed
        .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
        .slice(0, 6)
        .map((item) => ({
          title: String(item.title).trim().slice(0, 80),
          category: validCategories.has(item.category) ? item.category : 'personal',
          priority: validPriorities.has(item.priority) ? item.priority : 'medium',
        }))
    : [];
}
