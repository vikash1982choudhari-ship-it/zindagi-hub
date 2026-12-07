export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
  } = {}
): Promise<{ ok: boolean; status: number; data?: T; error?: string; errorHi?: string }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'ZindagiHub',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(path, {
      method: options.method || 'GET',
      credentials: 'include',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const raw = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    } catch {
      // non-JSON response
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          (typeof parsed.error === 'string' && parsed.error) ||
          (typeof parsed.message === 'string' && parsed.message) ||
          `Request failed (${res.status})`,
        errorHi:
          (typeof parsed.errorHi === 'string' && parsed.errorHi) ||
          (typeof parsed.messageHi === 'string' && parsed.messageHi) ||
          undefined,
      };
    }
    return {
      ok: true,
      status: res.status,
      data: parsed as unknown as T,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Network connection error. Please try again.',
      errorHi: 'नेटवर्क कनेक्शन त्रुटि। कृपया पुनः प्रयास करें।',
    };
  }
}
