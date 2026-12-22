/**
 * Client AI Helper Utilities
 * - All Gemini API calls execute directly in the browser via `@google/genai`
 *   using `import.meta.env.VITE_GEMINI_API_KEY`.
 * - Unified error classification and field engineering note formatting helper.
 */

const LEGACY_GEMINI_KEY_STORAGE = 'sbc_user_gemini_api_key';
const LEGACY_GEMINI_PW_HASH_STORAGE = 'sbc_gemini_settings_pw_hash';

export type GeminiClientErrorCode =
  | 'missing_key'
  | 'invalid_key'
  | 'quota_exceeded'
  | 'service_overloaded'
  | 'timeout'
  | 'payload_too_large'
  | 'network'
  | 'model_error'
  | 'bad_response';

export class GeminiClientError extends Error {
  code: GeminiClientErrorCode;
  status?: number;

  constructor(message: string, code: GeminiClientErrorCode, status?: number) {
    super(message);
    this.name = 'GeminiClientError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Clean up any legacy browser-side key storage entries from earlier builds.
 */
export function clearLegacyLocalGeminiKeys(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LEGACY_GEMINI_KEY_STORAGE);
    window.localStorage.removeItem(LEGACY_GEMINI_PW_HASH_STORAGE);
  } catch {
    // ignore storage errors
  }
}

clearLegacyLocalGeminiKeys();

export function isBackendUnavailableResponse(
  status: number,
  rawText = '',
  contentType = ''
): boolean {
  const lowerCt = contentType.toLowerCase();
  const trimmed = rawText.trim();
  const isHtml =
    lowerCt.includes('text/html') ||
    /^<!doctype\s+html/i.test(trimmed) ||
    /^<html[\s>]/i.test(trimmed);
  return status === 404 || status === 405 || (status >= 200 && status < 300 && isHtml);
}

export function mapServerErrorCode(
  errorCode?: string | null,
  status?: number,
  rawMessage?: string | null
): GeminiClientErrorCode {
  const code = (errorCode || '').toUpperCase();
  const lower = (rawMessage || '').toLowerCase();

  if (code === 'QUOTA_EXCEEDED' || status === 429 || lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('الحصة')) {
    return 'quota_exceeded';
  }
  if (code === 'MISSING_KEY') {
    return 'missing_key';
  }
  if (
    code === 'SERVICE_OVERLOADED' ||
    status === 503 ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('ضغطاً مؤقتاً')
  ) {
    return 'service_overloaded';
  }
  if (code === 'INVALID_KEY' || status === 401 || status === 403 || lower.includes('api_key_invalid')) {
    return 'invalid_key';
  }
  if (code === 'TIMEOUT' || status === 504 || status === 408 || lower.includes('timeout') || lower.includes('مهلة')) {
    return 'timeout';
  }
  if (code === 'PAYLOAD_TOO_LARGE' || status === 413) {
    return 'payload_too_large';
  }
  if (
    code === 'BACKEND_UNAVAILABLE' ||
    code === 'BACKEND_UNREACHABLE' ||
    code === 'NETWORK' ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network')
  ) {
    return 'network';
  }
  return 'model_error';
}

export function getFriendlyServerAiErrorMessage(
  params: {
    errorCode?: string | null;
    status?: number;
    serverMessage?: string | null;
    language?: 'ar' | 'en';
  }
): string {
  const lang = params.language || 'ar';
  const mapped = mapServerErrorCode(params.errorCode, params.status, params.serverMessage);
  const detail = params.serverMessage?.trim();

  switch (mapped) {
    case 'quota_exceeded':
      return lang === 'ar'
        ? detail || 'حصة استخدام Gemini API الحالية مستنفدة مؤقتاً. يرجى التحقق من الحصة أو الفوترة لمفتاح VITE_GEMINI_API_KEY أو المحاولة لاحقاً.'
        : detail || 'Your current Gemini API quota is temporarily exhausted. Please check your quota or billing for VITE_GEMINI_API_KEY, or try again later.';
    case 'service_overloaded':
      return lang === 'ar'
        ? detail || 'خدمة Gemini تشهد ضغطاً مؤقتاً حالياً. يرجى الانتظار بضع ثوانٍ ثم الضغط على إعادة المحاولة.'
        : detail || 'Gemini service is temporarily experiencing high demand. Please wait a few seconds and click Retry.';
    case 'missing_key':
      return lang === 'ar'
        ? detail || 'مفتاح VITE_GEMINI_API_KEY غير مضاف في بيئة البناء (.env أو GitHub Actions Secrets).'
        : detail || 'VITE_GEMINI_API_KEY is not configured in the build environment (.env or GitHub Actions Secrets).';
    case 'invalid_key':
      return lang === 'ar'
        ? detail || 'مفتاح VITE_GEMINI_API_KEY غير صالح أو مقيّد الصلاحيات.'
        : detail || 'The configured VITE_GEMINI_API_KEY is invalid or restricted.';
    case 'timeout':
      return lang === 'ar'
        ? detail || 'انتهت مهلة معالجة الطلب عبر Gemini API. يرجى تقليل حجم الصورة أو إعادة المحاولة.'
        : detail || 'The Gemini AI request timed out. Please try again with a clearer/lighter image.';
    case 'payload_too_large':
      return lang === 'ar'
        ? detail || 'حجم الملف أو الصورة المرفقة كبير جداً. يرجى اختيار صورة أوضح بحجم أصغر ثم إعادة المحاولة.'
        : detail || 'Uploaded image or document is too large. Please try a smaller file.';
    case 'network':
      return lang === 'ar'
        ? detail || 'تعذّر الاتصال مباشرة بخدمة Gemini API من المتصفح. تحقق من اتصال الإنترنت ثم أعد المحاولة.'
        : detail || 'Unable to reach Gemini API from your browser. Check your internet connection and retry.';
    default:
      return (
        detail ||
        (lang === 'ar'
          ? 'تعذّر إتمام التحليل عبر Gemini API. يرجى إعادة المحاولة.'
          : 'Gemini AI request failed. Please try again.')
      );
  }
}

export interface FormattedEngineeringNoteResponse {
  success: boolean;
  originalSpoken?: string;
  formalSummary: string;
  detectedElement: string;
  sbcClauseReference: string;
  severity: 'critical' | 'medium' | 'minor';
  rectificationAction: string;
  reportReadyText: string;
  providerUsed?: string;
  modelUsed?: string;
}

let activeFormatNotesPromise: Promise<FormattedEngineeringNoteResponse> | null = null;

/**
 * Formats and structures field inspector notes directly via browser Gemini API.
 */
export async function formatEngineeringNotesViaServer(params: {
  rawTranscription: string;
  projectContext?: {
    projectName?: string;
    element?: string;
  };
  language?: 'ar' | 'en';
}): Promise<FormattedEngineeringNoteResponse> {
  const language = params.language || 'ar';
  const trimmed = (params.rawTranscription || '').trim();
  if (!trimmed) {
    throw new GeminiClientError(
      language === 'ar'
        ? 'يرجى كتابة نص الملاحظة الميدانية أولاً قبل طلب التنسيق الذكي.'
        : 'Please enter field observation notes first.',
      'bad_response'
    );
  }

  if (activeFormatNotesPromise) {
    return activeFormatNotesPromise;
  }

  activeFormatNotesPromise = (async () => {
    const { formatVoiceNotesDirect } = await import('./geminiBrowserEngine');
    return formatVoiceNotesDirect({
      rawTranscription: trimmed,
      projectContext: params.projectContext || {},
      language,
    });
  })();

  try {
    return await activeFormatNotesPromise;
  } finally {
    activeFormatNotesPromise = null;
  }
}
