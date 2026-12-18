/**
 * Safe API JSON response parser that avoids "Unexpected token '<'" syntax errors
 * when the backend returns an HTML error/fallback page or non-JSON payload,
 * and standardizes structured errorCode handling (quota, missing key, invalid key, timeout).
 */

export interface ParsedApiResponse<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  errorCode?: string | null;
  rawText: string;
}

export function inferErrorCodeFromStatus(status: number, message?: string | null): string | null {
  const lower = (message || '').toLowerCase();
  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('الحصة')
  ) {
    return 'QUOTA_EXCEEDED';
  }
  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('invalid api key')
  ) {
    return 'INVALID_KEY';
  }
  if (lower.includes('gemini_api_key') && (lower.includes('missing') || lower.includes('غير مهيأ') || lower.includes('غير مضاف'))) {
    return 'MISSING_KEY';
  }
  if (status === 503) {
    return 'SERVICE_OVERLOADED';
  }
  if (status === 504 || status === 408 || lower.includes('timeout') || lower.includes('مهلة')) {
    return 'TIMEOUT';
  }
  if (status === 413) {
    return 'PAYLOAD_TOO_LARGE';
  }
  return status >= 400 ? 'MODEL_ERROR' : null;
}

export async function parseApiJsonResponse<T = any>(
  response: Response,
  language: 'ar' | 'en' = 'ar'
): Promise<ParsedApiResponse<T>> {
  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return {
      ok: false,
      status: response.status,
      data: null,
      errorCode: inferErrorCodeFromStatus(response.status),
      error:
        language === 'ar'
          ? 'تعذّر قراءة استجابة الخادم. يرجى المحاولة مرة أخرى.'
          : 'Failed to read server response. Please try again.',
      rawText: '',
    };
  }

  const trimmed = rawText.trim();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    /^<!doctype\s+html/i.test(trimmed) ||
    /^<html[\s>]/i.test(trimmed);

  if (looksLikeHtml) {
    return {
      ok: false,
      status: response.status,
      data: null,
      errorCode: response.status === 503 ? 'MISSING_KEY' : 'SERVICE_UNAVAILABLE',
      error:
        language === 'ar'
          ? response.status === 404 || response.status === 405
            ? 'تعذّر الوصول إلى نقطة خدمة الذكاء الاصطناعي على الخادم (404). يرجى التحقق من تشغيل خادم التطبيق ثم إعادة المحاولة.'
            : `أعاد الخادم صفحة HTML غير متوقعة بدلاً من بيانات JSON (الحالة ${response.status}). يرجى إعادة المحاولة.`
          : response.status === 404 || response.status === 405
          ? 'AI backend endpoint is unreachable (404). Ensure the backend server is running and retry.'
          : `Server returned HTML instead of JSON (HTTP ${response.status}). Please try again.`,
      rawText,
    };
  }

  let parsed: any = null;
  if (trimmed.length > 0) {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        status: response.status,
        data: null,
        errorCode: inferErrorCodeFromStatus(response.status, trimmed),
        error:
          language === 'ar'
            ? `استجابة الخادم ليست بصيغة JSON صالحة (HTTP ${response.status}): ${trimmed.slice(0, 140)}`
            : `Invalid JSON response from server (HTTP ${response.status}): ${trimmed.slice(0, 140)}`,
        rawText,
      };
    }
  }

  const resolvedErrorCode: string | null =
    (parsed && typeof parsed.errorCode === 'string' && parsed.errorCode) ||
    inferErrorCodeFromStatus(response.status, parsed?.error || parsed?.message);

  if (!response.ok || (parsed && parsed.success === false)) {
    const serverMessage =
      (parsed && (parsed.error || parsed.message)) ||
      (language === 'ar'
        ? `تعذّر إتمام العملية عبر الخادم (HTTP ${response.status}).`
        : `Server request failed (HTTP ${response.status}).`);

    return {
      ok: false,
      status: response.status,
      data: parsed,
      errorCode: resolvedErrorCode,
      error: String(serverMessage),
      rawText,
    };
  }

  if (!parsed) {
    return {
      ok: false,
      status: response.status,
      data: null,
      errorCode: 'EMPTY_RESPONSE',
      error:
        language === 'ar'
          ? 'أعاد الخادم استجابة فارغة بدون بيانات.'
          : 'Server returned an empty response.',
      rawText,
    };
  }

  return {
    ok: true,
    status: response.status,
    data: parsed as T,
    errorCode: null,
    error: null,
    rawText,
  };
}

/**
 * Formats an unknown error or rejected fetch response into a clear human-readable message.
 */
export function getFriendlyFetchError(err: any, language: 'ar' | 'en' = 'ar'): string {
  const raw = err?.message ? String(err.message) : '';
  if (raw.includes('Unexpected token') && raw.includes('<')) {
    return language === 'ar'
      ? 'تعذّر قراءة استجابة الخادم (أعاد صفحة ويب بدلاً من بيانات JSON). يرجى إعادة المحاولة.'
      : 'Server returned an unexpected web page instead of JSON. Please try again.';
  }
  if (
    raw.includes('Failed to fetch') ||
    raw.includes('NetworkError') ||
    raw.includes('Load failed') ||
    err?.name === 'TypeError'
  ) {
    return language === 'ar'
      ? 'تعذّر الاتصال بخادم الذكاء الاصطناعي. تحقق من اتصال الشبكة أو حالة الخادم ثم أعد المحاولة.'
      : 'Unable to connect to the AI server. Check your network connection and retry.';
  }
  return (
    raw ||
    (language === 'ar'
      ? 'حدث خطأ غير متوقع أثناء معالجة الطلب.'
      : 'An unexpected error occurred while processing the request.')
  );
}
