/**
 * Pure Client-Side Browser Gemini Engine (@google/genai)
 *
 * Designed for static hosting (e.g. GitHub Pages) with NO backend server.
 * Reads the API key STRICTLY from `import.meta.env.VITE_GEMINI_API_KEY`.
 * Contains zero hardcoded keys, zero `process.env` reads, and zero `/api/*` requests.
 */

import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  BlueprintComparisonResult,
  BlueprintClassificationResult,
  BOQItem,
  InspectionResult,
} from '../types';
import {
  GeminiClientError,
  type FormattedEngineeringNoteResponse,
} from './geminiDirectClient';

const GEMINI_PRIMARY_MODEL = 'gemini-2.5-flash';
const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash-lite';

const PROHIBITED_LEGACY_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

const SUPPORTED_VISION_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

const EMOJI_CLEAN_RE =
  /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{2194}-\u{21AA}\u{231A}-\u{23FF}\u{25AA}-\u{25FE}\u{2600}-\u{2712}\u{2714}-\u{27BF}\u{2934}-\u{2935}\u{2B05}-\u{2B55}\u{FE0F}\u{200D}]/gu;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Track per-model 429/503 cooldowns & deduplicate simultaneous identical requests
const geminiModelCooldownUntil = new Map<string, number>();
const inFlightGeminiCalls = new Map<
  string,
  Promise<{ text: string; model: string; usedFallback: boolean }>
>();
let geminiLastDispatchTime = 0;
let geminiDispatchChain: Promise<void> = Promise.resolve();

function scheduleGeminiDispatch(minSpacingMs = 300): Promise<void> {
  const scheduled = geminiDispatchChain.then(async () => {
    const now = Date.now();
    const waitMs = Math.max(0, minSpacingMs - (now - geminiLastDispatchTime));
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    geminiLastDispatchTime = Date.now();
  });
  geminiDispatchChain = scheduled.catch(() => {});
  return scheduled;
}

function buildGeminiDedupKey(options: {
  systemInstruction?: string;
  parts: Array<Record<string, any>>;
  jsonMode?: boolean;
  language?: 'ar' | 'en';
}): string {
  const partSig = options.parts
    .map((p) => {
      if (typeof p?.text === 'string') {
        return `T:${p.text.length}:${p.text.slice(0, 80)}:${p.text.slice(-40)}`;
      }
      if (p?.inlineData?.data) {
        const d = String(p.inlineData.data);
        return `B:${p.inlineData.mimeType || ''}:${d.length}:${d.slice(0, 48)}:${d.slice(-48)}`;
      }
      return 'O';
    })
    .join('|');
  return `${options.language || 'ar'}::${options.jsonMode ? 'J' : 'T'}::${(
    options.systemInstruction || ''
  ).slice(0, 60)}::${partSig}`;
}

function sanitizeSecretTokens(text: string): string {
  return text
    .replace(/sk-[a-zA-Z0-9_-]{12,}/g, '[REDACTED_KEY]')
    .replace(/AIza[a-zA-Z0-9_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[a-zA-Z0-9._-]+/gi, 'Bearer [REDACTED]');
}

function getBrowserGeminiConfig(): {
  apiKey: string;
  model: string;
  fallbackModel: string;
  source: 'VITE_GEMINI_API_KEY';
} | null {
  const rawKey = (import.meta.env.VITE_GEMINI_API_KEY ?? '').trim();
  if (!rawKey || rawKey.startsWith('MY_') || rawKey.startsWith('sk-')) {
    return null;
  }
  return {
    apiKey: rawKey,
    model: GEMINI_PRIMARY_MODEL,
    fallbackModel: GEMINI_FALLBACK_MODEL,
    source: 'VITE_GEMINI_API_KEY',
  };
}

function resolveUpstreamStatus(err: any, fallback = 502): number {
  const s =
    typeof err?.status === 'number'
      ? err.status
      : typeof err?.code === 'number'
      ? err.code
      : 0;
  if ([400, 401, 403, 404, 413, 422, 429, 500, 502, 503, 504].includes(s)) {
    return s;
  }
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('resource_exhausted') || msg.includes('quota') || msg.includes('rate limit')) {
    return 429;
  }
  if (msg.includes('unavailable') || msg.includes('high demand') || msg.includes('overloaded')) {
    return 503;
  }
  if (
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    msg.includes('unauthenticated')
  ) {
    return 403;
  }
  if (msg.includes('مهلة') || msg.includes('timeout') || msg.includes('aborterror')) {
    return 504;
  }
  return fallback;
}

function isQuotaOrRateLimitError(err: any): boolean {
  const status = resolveUpstreamStatus(err, 0);
  const errorStatus = String(err?.error?.status || err?.statusText || '').toUpperCase();
  const msg = String(err?.message || err?.error?.message || '').toLowerCase();
  return (
    status === 429 ||
    errorStatus === 'RESOURCE_EXHAUSTED' ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('429')
  );
}

function parseSuggestedRetryMs(err: any, fallbackMs = 1500): number {
  const msg = String(err?.message || err?.error?.message || '');
  const match = msg.match(/retry\s*(?:in|after)?\s*(\d+(?:\.\d+)?)\s*(s|sec|seconds|ms)?/i);
  if (match && match[1]) {
    const value = Number(match[1]);
    if (Number.isFinite(value) && value > 0) {
      const unit = (match[2] || 's').toLowerCase();
      const ms = unit === 'ms' ? value : value * 1000;
      return Math.max(800, Math.min(3500, Math.round(ms)));
    }
  }
  return fallbackMs;
}

function getOrderedGeminiCandidateModels(primaryModel: string): string[] {
  const rawList = [primaryModel, GEMINI_FALLBACK_MODEL].filter(
    (m, idx, arr) =>
      Boolean(m) && !PROHIBITED_LEGACY_MODELS.has(m.toLowerCase()) && arr.indexOf(m) === idx
  );
  if (rawList.length <= 1) return rawList;

  const now = Date.now();
  const healthy = rawList.filter((m) => (geminiModelCooldownUntil.get(m) || 0) <= now);
  const cooling = rawList.filter((m) => (geminiModelCooldownUntil.get(m) || 0) > now);
  return [...healthy, ...cooling];
}

function toGeminiClientError(err: any, language: 'ar' | 'en' = 'ar'): GeminiClientError {
  if (err instanceof GeminiClientError) {
    return err;
  }
  const isEn = language === 'en';
  const rawMsg =
    (typeof err?.message === 'string' && err.message.trim()) ||
    (typeof err?.error?.message === 'string' && err.error.message.trim()) ||
    String(err || 'Unknown error');
  const cleanMsg = sanitizeSecretTokens(rawMsg).slice(0, 320);
  const errorStatus = String(err?.error?.status || err?.statusText || '').toUpperCase();
  const lower = cleanMsg.toLowerCase();
  const status = resolveUpstreamStatus(err, 502);

  if (
    err?.code === 'MISSING_KEY' ||
    lower.includes('vite_gemini_api_key')
  ) {
    return new GeminiClientError(
      isEn
        ? 'VITE_GEMINI_API_KEY is not configured in the build environment. Set it in your .env file or GitHub Actions repository secret before building.'
        : 'مفتاح VITE_GEMINI_API_KEY غير مضاف في بيئة البناء. يرجى إضافته في ملف .env أو في GitHub Actions Secrets ثم إعادة البناء.',
      'missing_key',
      503
    );
  }

  if (
    status === 503 ||
    errorStatus === 'UNAVAILABLE' ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('service unavailable') ||
    lower.includes('"status":"unavailable"')
  ) {
    return new GeminiClientError(
      isEn
        ? 'Gemini AI service is temporarily experiencing high demand. Please wait a few seconds and click Retry.'
        : 'خدمة التحليل الذكي (Gemini) تشهد ضغطاً مؤقتاً حالياً (ذروة استخدام عابرة). يرجى الانتظار بضع ثوانٍ ثم الضغط على «إعادة المحاولة».',
      'service_overloaded',
      503
    );
  }

  if (
    status === 429 ||
    errorStatus === 'RESOURCE_EXHAUSTED' ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('billing')
  ) {
    const fallbackNoteAr = err?.fallbackAttempted
      ? ' (حتى بعد تجربة نموذج Gemini البديل)'
      : '';
    const fallbackNoteEn = err?.fallbackAttempted
      ? ' (even after trying the fallback Gemini model)'
      : '';
    return new GeminiClientError(
      isEn
        ? `Your current Gemini API usage quota is temporarily exhausted${fallbackNoteEn}. Please check your quota or billing for VITE_GEMINI_API_KEY, or try again later.`
        : `حصة استخدام Gemini API الحالية مستنفدة مؤقتاً${fallbackNoteAr}. يرجى التحقق من الحصة أو الفوترة لمفتاح VITE_GEMINI_API_KEY أو المحاولة مرة أخرى لاحقاً.`,
      'quota_exceeded',
      429
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    errorStatus === 'PERMISSION_DENIED' ||
    errorStatus === 'UNAUTHENTICATED' ||
    lower.includes('api_key_invalid') ||
    (status === 400 && (lower.includes('api key') || lower.includes('api_key')))
  ) {
    return new GeminiClientError(
      isEn
        ? 'The configured VITE_GEMINI_API_KEY is invalid or restricted (check API key HTTP referrer restrictions for your domain).'
        : 'مفتاح VITE_GEMINI_API_KEY غير صالح أو مقيّد الصلاحيات. تأكد من صلاحية المفتاح وإعدادات تقييد النطاق (HTTP referrer) لموقعك.',
      'invalid_key',
      status === 401 ? 401 : 403
    );
  }

  if (
    status === 504 ||
    status === 408 ||
    lower.includes('مهلة') ||
    lower.includes('timeout') ||
    lower.includes('aborted')
  ) {
    return new GeminiClientError(
      isEn
        ? 'Gemini API request timed out. Please try again or use a smaller image.'
        : 'انتهت مهلة معالجة الطلب عبر Gemini API. يرجى المحاولة مرة أخرى أو تقليل حجم الصورة.',
      'timeout',
      504
    );
  }

  if (status === 413 || lower.includes('too large') || lower.includes('payload')) {
    return new GeminiClientError(
      isEn
        ? 'The attached image or file exceeds the maximum allowed size. Please select a smaller file and retry.'
        : 'حجم الصورة أو الملف المرفق يتجاوز الحد المسموح. يرجى اختيار ملف أصغر ثم إعادة المحاولة.',
      'payload_too_large',
      413
    );
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed')
  ) {
    return new GeminiClientError(
      isEn
        ? 'Unable to reach Gemini API from your browser. Check your internet connection and retry.'
        : 'تعذّر الاتصال مباشرة بخدمة Gemini API من المتصفح. تحقق من اتصال الإنترنت ثم أعد المحاولة.',
      'network',
      0
    );
  }

  return new GeminiClientError(
    cleanMsg.startsWith('[Gemini') ? cleanMsg : `[Gemini API] ${cleanMsg}`,
    'model_error',
    status
  );
}

async function callGeminiDirect(options: {
  systemInstruction?: string;
  parts: Array<Record<string, any>>;
  jsonMode?: boolean;
  timeoutMs?: number;
  language?: 'ar' | 'en';
  thinkingLevel?: ThinkingLevel;
}): Promise<{ text: string; model: string; usedFallback: boolean }> {
  const language = options.language || 'ar';
  const isEn = language === 'en';
  const cfg = getBrowserGeminiConfig();
  if (!cfg) {
    const err: any = new Error(
      isEn
        ? 'VITE_GEMINI_API_KEY is not configured in build environment.'
        : 'مفتاح VITE_GEMINI_API_KEY غير مضاف في بيئة البناء.'
    );
    err.status = 503;
    err.code = 'MISSING_KEY';
    throw toGeminiClientError(err, language);
  }

  const dedupKey = buildGeminiDedupKey(options);
  const existingInFlight = inFlightGeminiCalls.get(dedupKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runPromise = (async (): Promise<{
    text: string;
    model: string;
    usedFallback: boolean;
  }> => {
    const ai = new GoogleGenAI({ apiKey: cfg.apiKey });

    const timeoutMs = options.timeoutMs ?? 80000;
    const requestedThinkingLevel = options.thinkingLevel ?? ThinkingLevel.MEDIUM;
    const candidateModels = getOrderedGeminiCandidateModels(cfg.model);
    const attemptedModels: string[] = [];
    let lastErr: any = null;

    for (let modelIdx = 0; modelIdx < candidateModels.length; modelIdx++) {
      const activeModel = candidateModels[modelIdx];
      attemptedModels.push(activeModel);
      const isFallbackModel = activeModel !== cfg.model;
      const useThinkingConfig = activeModel !== 'gemini-3.5-flash-lite';
      const maxAttemptsForModel = 2;

      for (let attempt = 0; attempt < maxAttemptsForModel; attempt++) {
        let timer: ReturnType<typeof setTimeout> | null = null;
        try {
          await scheduleGeminiDispatch(300);

          const timeoutPromise = new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              const tErr: any = new Error(
                isEn
                  ? 'Gemini API request timed out while analyzing the attached file. Please try again.'
                  : 'انتهت مهلة معالجة Gemini API أثناء تحليل الملف المرفق. يرجى المحاولة مرة أخرى.'
              );
              tErr.status = 504;
              reject(tErr);
            }, timeoutMs);
          });

          const response = await Promise.race([
            ai.models.generateContent({
              model: activeModel,
              contents: {
                parts: options.parts as any,
              },
              config: {
                ...(options.systemInstruction
                  ? { systemInstruction: options.systemInstruction }
                  : {}),
                ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
                ...(useThinkingConfig
                  ? {
                      thinkingConfig: {
                        thinkingLevel: requestedThinkingLevel,
                      },
                    }
                  : {}),
              },
            }),
            timeoutPromise,
          ]);

          const text = typeof response?.text === 'string' ? response.text.trim() : '';
          if (!text) {
            const emptyErr: any = new Error(
              isEn
                ? 'Empty response received from Gemini API.'
                : 'استجابة فارغة من محرك التحليل البصري Gemini API.'
            );
            emptyErr.status = 502;
            throw emptyErr;
          }

          geminiModelCooldownUntil.delete(activeModel);
          return { text, model: activeModel, usedFallback: isFallbackModel };
        } catch (err: any) {
          lastErr = err;
          const status = resolveUpstreamStatus(err, 502);
          const isQuotaErr = isQuotaOrRateLimitError(err);
          const lowerErr = String(err?.message || err?.error?.message || '').toLowerCase();
          const isOverloaded =
            status === 503 ||
            lowerErr.includes('unavailable') ||
            lowerErr.includes('high demand') ||
            lowerErr.includes('overloaded');
          const isTransient = isOverloaded || status === 502 || status === 500;
          const isNotFound = status === 404;

          if (isQuotaErr) {
            geminiModelCooldownUntil.set(activeModel, Date.now() + 45000);
            if (modelIdx < candidateModels.length - 1) {
              const pauseMs = Math.min(1500, parseSuggestedRetryMs(err, 900));
              await sleep(pauseMs);
              break;
            }
            if (attempt === 0) {
              const retryMs = parseSuggestedRetryMs(err, 1800);
              await sleep(retryMs);
              continue;
            }
          } else if (isOverloaded) {
            geminiModelCooldownUntil.set(activeModel, Date.now() + 20000);
            if (modelIdx < candidateModels.length - 1) {
              await sleep(500);
              break;
            }
            if (attempt === 0) {
              await sleep(1600);
              continue;
            }
          } else if (isTransient) {
            if (attempt === 0) {
              await sleep(1000);
              continue;
            }
            if (modelIdx < candidateModels.length - 1) {
              await sleep(700);
              break;
            }
          } else if (isNotFound && modelIdx < candidateModels.length - 1) {
            await sleep(300);
            break;
          }

          if (!isQuotaErr && !isTransient && !isNotFound) {
            throw toGeminiClientError(err, language);
          }
        } finally {
          if (timer) clearTimeout(timer);
        }
      }
    }

    if (lastErr && typeof lastErr === 'object') {
      lastErr.attemptedModels = attemptedModels;
      lastErr.fallbackAttempted = attemptedModels.length > 1;
    }
    throw toGeminiClientError(lastErr, language);
  })();

  inFlightGeminiCalls.set(dedupKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightGeminiCalls.delete(dedupKey);
  }
}

function parseStrictJsonResponse(rawText: string): any {
  const trimmed = rawText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new GeminiClientError(
      'تعذّر قراءة مخرجات التحليل بصيغة JSON.',
      'bad_response'
    );
  }
}

function extractMediaPayload(
  raw: string,
  fallbackMime = 'image/jpeg',
  fieldLabel = 'الصورة'
): { data: string; mimeType: string } {
  if (!raw || typeof raw !== 'string') {
    throw new GeminiClientError(
      `لم يتم إرفاق بيانات ${fieldLabel} بشكل صحيح.`,
      'bad_response',
      400
    );
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    throw new GeminiClientError(
      `يجب تحويل ${fieldLabel} إلى بيانات مشفرة (Base64) قبل إرسالها للتحليل.`,
      'bad_response',
      400
    );
  }

  let mimeType = (fallbackMime || 'image/jpeg').toLowerCase();
  let data = trimmed;

  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx === -1) {
      throw new GeminiClientError(`صيغة بيانات ${fieldLabel} غير صالحة.`, 'bad_response', 400);
    }
    const prefix = trimmed.slice(0, commaIdx);
    data = trimmed.slice(commaIdx + 1);
    const mimeMatch = prefix.match(/^data:([a-zA-Z0-9.+/-]+)/i);
    if (mimeMatch && mimeMatch[1]) {
      mimeType = mimeMatch[1].toLowerCase();
    }
    if (!prefix.toLowerCase().includes(';base64')) {
      throw new GeminiClientError(
        `ملف ${fieldLabel} غير مرمز بصيغة Base64 صالحة للتحليل البصري.`,
        'bad_response',
        400
      );
    }
  }

  if (mimeType === 'image/jpg') {
    mimeType = 'image/jpeg';
  }

  if (mimeType === 'image/svg+xml') {
    throw new GeminiClientError(
      `صيغة SVG غير مدعومة مباشرة في محرك الرؤية — يجب تحويل ${fieldLabel} إلى PNG أو JPEG قبل الإرسال.`,
      'bad_response',
      400
    );
  }

  if (!SUPPORTED_VISION_MIME_TYPES.has(mimeType)) {
    throw new GeminiClientError(
      `نوع ملف ${fieldLabel} (${mimeType}) غير مدعوم للتحليل البصري. استخدم PNG أو JPEG أو WebP أو PDF.`,
      'bad_response',
      400
    );
  }

  const cleanData = data.replace(/[\r\n\s]/g, '');
  if (cleanData.length < 100) {
    throw new GeminiClientError(
      `بيانات ${fieldLabel} ناقصة أو فارغة ولا يمكن تحليلها.`,
      'bad_response',
      400
    );
  }

  return { data: cleanData, mimeType };
}

function resolveDynamicImpactPoints(
  severity: 'critical' | 'medium' | 'minor' | 'compliant',
  rawImpact: unknown,
  verificationStatus?: string
): number {
  if (severity === 'compliant') return 0;

  const isNumeric = typeof rawImpact === 'number' && Number.isFinite(rawImpact);
  const parsed = isNumeric ? Math.round(rawImpact) : null;

  if (severity === 'critical') {
    if (parsed !== null && parsed >= 23 && parsed <= 45) return parsed;
    return 30;
  }
  if (severity === 'medium') {
    if (parsed !== null && parsed >= 10 && parsed <= 22) return parsed;
    return verificationStatus === 'requires_field_verification' ? 11 : 14;
  }
  if (parsed !== null && parsed >= 2 && parsed <= 9) return parsed;
  return verificationStatus === 'requires_field_verification' ? 4 : 6;
}

function normalizeInspectionPayload(raw: any, hasBlueprint: boolean, isEnglish = false): InspectionResult {
  const isUnapplicableSbc = (val: unknown): boolean => {
    if (typeof val !== 'string') return true;
    const t = val.trim().toLowerCase();
    return !t || t === 'n/a' || t === 'none' || t === 'لا ينطبق' || t === 'غير منطبق' || t === '-';
  };

  const allowedVerificationStatuses = new Set([
    'confirmed_defect',
    'matches_blueprint',
    'deviates_from_blueprint',
    'requires_field_verification',
    'compliant_field_execution',
  ]);

  const safeFindings = Array.isArray(raw?.findings)
    ? raw.findings.map((f: any, idx: number) => {
        const severity: 'critical' | 'medium' | 'minor' | 'compliant' = [
          'critical',
          'medium',
          'minor',
          'compliant',
        ].includes(f?.severity)
          ? f.severity
          : 'minor';
        const isCompliantItem = severity === 'compliant';
        const hasValidSbcRef = !isUnapplicableSbc(f?.sbcCodeReference);

        let verificationStatus:
          | 'confirmed_defect'
          | 'matches_blueprint'
          | 'deviates_from_blueprint'
          | 'requires_field_verification'
          | 'compliant_field_execution' = allowedVerificationStatuses.has(f?.verificationStatus)
          ? f.verificationStatus
          : isCompliantItem
          ? hasBlueprint
            ? 'matches_blueprint'
            : 'compliant_field_execution'
          : 'confirmed_defect';

        if (
          !hasBlueprint &&
          (verificationStatus === 'matches_blueprint' ||
            verificationStatus === 'deviates_from_blueprint')
        ) {
          verificationStatus = isCompliantItem ? 'compliant_field_execution' : 'confirmed_defect';
        }

        const impactPoints = resolveDynamicImpactPoints(severity, f?.impactPoints, verificationStatus);
        const sequentialId = `DEF-${String(idx + 1).padStart(2, '0')}`;

        return {
          id: sequentialId,
          title:
            typeof f?.title === 'string' && f.title.trim()
              ? f.title
              : isEnglish
              ? isCompliantItem
                ? 'Compliant Execution Observation'
                : 'Field Inspection Observation'
              : isCompliantItem
              ? 'ملاحظة تنفيذ مطابق وسليم'
              : 'ملاحظة فحص ميداني',
          severity,
          impactPoints,
          verificationStatus,
          sbcCodeReference: hasValidSbcRef
            ? f.sbcCodeReference.trim()
            : isEnglish
            ? 'N/A'
            : 'لا ينطبق',
          sbcCodeTitle:
            typeof f?.sbcCodeTitle === 'string' &&
            f.sbcCodeTitle.trim() &&
            !isUnapplicableSbc(f?.sbcCodeTitle)
              ? f.sbcCodeTitle.trim()
              : hasValidSbcRef
              ? isEnglish
                ? 'Saudi Building Code (SBC)'
                : 'كود البناء السعودي'
              : isEnglish
              ? 'Field Execution Quality Assessment'
              : 'تقييم جودة التنفيذ الميداني',
          clauseNumber:
            typeof f?.clauseNumber === 'string' &&
            f.clauseNumber.trim() &&
            !isUnapplicableSbc(f?.clauseNumber)
              ? f.clauseNumber.trim()
              : isEnglish
              ? 'N/A'
              : 'لا ينطبق',
          isMandatory:
            typeof f?.isMandatory === 'boolean' ? f.isMandatory : hasValidSbcRef && !isCompliantItem,
          fullClauseText: typeof f?.fullClauseText === 'string' ? f.fullClauseText : '',
          highlightedClauseText:
            typeof f?.highlightedClauseText === 'string' ? f.highlightedClauseText : '',
          tolerancesText: typeof f?.tolerancesText === 'string' ? f.tolerancesText : '',
          reasonForCodeSelection:
            typeof f?.reasonForCodeSelection === 'string' ? f.reasonForCodeSelection : '',
          measuredValue:
            typeof f?.measuredValue === 'string' && f.measuredValue.trim()
              ? f.measuredValue
              : isEnglish
              ? 'Requires field verification'
              : 'يتطلب تحققاً ميدانياً',
          limitValue:
            typeof f?.limitValue === 'string' && f.limitValue.trim()
              ? f.limitValue
              : hasBlueprint
              ? isEnglish
                ? 'As per Attached Blueprint & applicable SBC'
                : 'وفق المخطط المرفق وكود البناء السعودي ذي الصلة'
              : isEnglish
              ? 'As per Field Execution Quality Standards & applicable SBC'
              : 'وفق اشتراطات جودة التنفيذ الميداني وكود SBC ذي الصلة',
          varianceText:
            typeof f?.varianceText === 'string' && f.varianceText.trim()
              ? f.varianceText
              : isCompliantItem
              ? isEnglish
                ? 'Within acceptable execution limits'
                : 'ضمن الحدود التنفيذية المقبولة'
              : isEnglish
              ? 'Requires field measurement to confirm'
              : 'يتطلب تحققاً وقياساً ميدانياً للتأكيد',
          measurementSource:
            typeof f?.measurementSource === 'string' && f.measurementSource.trim()
              ? f.measurementSource
              : hasBlueprint
              ? isEnglish
                ? 'Site Photo vs. Attached Blueprint Comparison'
                : 'مقارنة صورة الموقع والمخطط المرفق'
              : isEnglish
              ? 'Field Site Inspection Photograph'
              : 'صورة الموقع الميدانية',
          blueprintDesignValue:
            hasBlueprint &&
            typeof f?.blueprintDesignValue === 'string' &&
            f.blueprintDesignValue.trim()
              ? f.blueprintDesignValue
              : hasBlueprint
              ? isEnglish
                ? 'Requires closer visual verification from attached blueprint'
                : 'يتطلب تحققاً بصرياً أدق من المخطط المرفق'
              : undefined,
          blueprintComparisonCategory:
            hasBlueprint &&
            ['match', 'execution_variance', 'blueprint_code_violation', 'double_violation'].includes(
              f?.blueprintComparisonCategory
            )
              ? f.blueprintComparisonCategory
              : undefined,
          visualEvidence:
            typeof f?.visualEvidence === 'string' && f.visualEvidence.trim()
              ? f.visualEvidence
              : isEnglish
              ? 'Requires field verification'
              : 'يتطلب تحققاً ميدانياً',
          technicalJustification:
            typeof f?.technicalJustification === 'string' ? f.technicalJustification : '',
          rectificationPlan: {
            method:
              typeof f?.rectificationPlan?.method === 'string' &&
              f.rectificationPlan.method.trim()
                ? f.rectificationPlan.method
                : isCompliantItem
                ? isEnglish
                  ? 'No rectification required — execution is sound and compliant.'
                  : 'لا يلزم إجراء تصحيحي — التنفيذ سليم ومطابق.'
                : hasBlueprint
                ? isEnglish
                  ? 'Review execution and rectify in accordance with the attached blueprint and applicable SBC.'
                  : 'مراجعة التنفيذ والمعالجة وفق المخطط المرفق وكود SBC ذي الصلة.'
                : isEnglish
                ? 'Apply localized field adjustment and verify execution quality on site.'
                : 'إجراء ضبط ومعالجة ميدانية موضعية والتحقق من جودة التنفيذ في الموقع.',
            materialsRequired: Array.isArray(f?.rectificationPlan?.materialsRequired)
              ? f.rectificationPlan.materialsRequired
              : [],
            steps: Array.isArray(f?.rectificationPlan?.steps) ? f.rectificationPlan.steps : [],
          },
          boundingBox: (() => {
            const rawYmin =
              typeof f?.boundingBox?.ymin === 'number' && Number.isFinite(f.boundingBox.ymin)
                ? f.boundingBox.ymin
                : 15;
            const rawXmin =
              typeof f?.boundingBox?.xmin === 'number' && Number.isFinite(f.boundingBox.xmin)
                ? f.boundingBox.xmin
                : 15;
            const rawYmax =
              typeof f?.boundingBox?.ymax === 'number' && Number.isFinite(f.boundingBox.ymax)
                ? f.boundingBox.ymax
                : 85;
            const rawXmax =
              typeof f?.boundingBox?.xmax === 'number' && Number.isFinite(f.boundingBox.xmax)
                ? f.boundingBox.xmax
                : 85;
            const ymin = Math.max(0, Math.min(96, Math.round(Math.min(rawYmin, rawYmax))));
            const xmin = Math.max(0, Math.min(96, Math.round(Math.min(rawXmin, rawXmax))));
            const ymax = Math.max(ymin + 3, Math.min(100, Math.round(Math.max(rawYmin, rawYmax))));
            const xmax = Math.max(xmin + 3, Math.min(100, Math.round(Math.max(rawXmin, rawXmax))));
            return { ymin, xmin, ymax, xmax };
          })(),
        };
      })
    : [];

  const critCount = safeFindings.filter((f: any) => f.severity === 'critical').length;
  const medCount = safeFindings.filter((f: any) => f.severity === 'medium').length;
  const minCount = safeFindings.filter((f: any) => f.severity === 'minor').length;
  const totalDefects = critCount + medCount + minCount;

  const totalDeduction = safeFindings.reduce(
    (sum: number, f: any) => sum + (f.severity === 'compliant' ? 0 : Number(f.impactPoints || 0)),
    0
  );
  const calibratedScore =
    totalDefects === 0 ? 100 : Math.max(0, Math.min(100, Math.round(100 - totalDeduction)));

  const complianceFormula =
    totalDefects === 0
      ? isEnglish
        ? '100% − 0% (No active defects observed in the attached image) = 100%'
        : '100% − 0% (لم تُرصد عيوب أو مخالفات في الصورة المرفقة) = 100%'
      : isEnglish
      ? `100% − ${totalDeduction}% (${totalDefects} observed findings: ${critCount} critical, ${medCount} medium, ${minCount} minor) = ${calibratedScore}%`
      : `100% − ${totalDeduction}% (${totalDefects} ملاحظات فعلية: ${critCount} حرج، ${medCount} متوسط، ${minCount} بسيط) = ${calibratedScore}%`;

  const rawStatus =
    typeof raw?.summary?.overallStatus === 'string' ? raw.summary.overallStatus.trim() : '';
  const rawLooksRejected =
    rawStatus.includes('مرفوض') ||
    rawStatus.includes('إيقاف') ||
    rawStatus.toLowerCase().includes('reject') ||
    rawStatus.toLowerCase().includes('stop');

  let normalizedStatus: string;
  if (critCount > 0) {
    normalizedStatus =
      rawStatus ||
      (isEnglish
        ? 'Rejected - Immediate Stop & Rectification Required'
        : 'مرفوض - يتطلب إيقاف وتصحيح فوري');
  } else if (medCount > 0) {
    normalizedStatus =
      rawStatus && !rawLooksRejected
        ? rawStatus
        : isEnglish
        ? 'Approved with Corrective Remarks'
        : 'معتمد بتحفظات معالجة';
  } else if (minCount > 0) {
    normalizedStatus =
      rawStatus && !rawLooksRejected
        ? rawStatus
        : isEnglish
        ? 'Compliant with Minor Remarks'
        : 'مطابق مع ملاحظات بسيطة';
  } else {
    normalizedStatus = isEnglish ? 'Compliant & Approved' : 'مطابق وسليم ومعتمد';
  }

  const canProceedNormalized =
    critCount > 0
      ? false
      : typeof raw?.approvalDecision?.canProceed === 'boolean'
      ? raw.approvalDecision.canProceed
      : true;

  const pathGeometryType =
    typeof raw?.fieldInspectionBrief?.pathGeometryType === 'string' &&
    raw.fieldInspectionBrief.pathGeometryType.trim()
      ? raw.fieldInspectionBrief.pathGeometryType.trim()
      : undefined;

  const normalizedPayload = {
    summary: {
      title:
        typeof raw?.summary?.title === 'string' && raw.summary.title.trim()
          ? raw.summary.title
          : isEnglish
          ? 'Site Inspection Report'
          : 'تقرير فحص ومراقبة موقع هندسي ميداني',
      elementCategory:
        typeof raw?.summary?.elementCategory === 'string' && raw.summary.elementCategory.trim()
          ? raw.summary.elementCategory
          : isEnglish
          ? 'Site Structural & Civil Elements'
          : 'عناصر موقع ميداني',
      constructionStage:
        typeof raw?.summary?.constructionStage === 'string' && raw.summary.constructionStage.trim()
          ? raw.summary.constructionStage
          : isEnglish
          ? 'Field Execution Stage'
          : 'مرحلة التنفيذ الميداني',
      complianceScore: calibratedScore,
      complianceFormula,
      overallStatus: normalizedStatus,
      criticalDefectsCount: critCount,
      mediumDefectsCount: medCount,
      minorDefectsCount: minCount,
      executiveSummary:
        typeof raw?.summary?.executiveSummary === 'string' && raw.summary.executiveSummary.trim()
          ? raw.summary.executiveSummary
          : isEnglish
          ? 'The attached site photograph was evaluated objectively under field inspection rules without exaggeration or speculation.'
          : 'تم تقييم الصورة المرفقة بموضوعية ودقة وفق قواعد الفحص الميداني دون تهويل أو تخمين.',
    },
    fieldInspectionBrief: {
      pathGeometryType,
      executionAndComplianceNotes: Array.isArray(raw?.fieldInspectionBrief?.executionAndComplianceNotes)
        ? raw.fieldInspectionBrief.executionAndComplianceNotes
        : [],
      violationsNeedingRectification: Array.isArray(
        raw?.fieldInspectionBrief?.violationsNeedingRectification
      )
        ? raw.fieldInspectionBrief.violationsNeedingRectification
        : [],
      pointsNeedingOnSiteVerification: Array.isArray(
        raw?.fieldInspectionBrief?.pointsNeedingOnSiteVerification
      )
        ? raw.fieldInspectionBrief.pointsNeedingOnSiteVerification
        : [],
      blueprintComparisonSummary: hasBlueprint
        ? typeof raw?.fieldInspectionBrief?.blueprintComparisonSummary === 'string' &&
          raw.fieldInspectionBrief.blueprintComparisonSummary.trim()
          ? raw.fieldInspectionBrief.blueprintComparisonSummary.trim()
          : isEnglish
          ? 'Site execution photograph was compared against the attached approved blueprint.'
          : 'تمت مقارنة صورة الموقع الميدانية بالمخطط المرفق.'
        : isEnglish
        ? 'No engineering blueprint was attached — visible field execution quality was evaluated solely from the site photograph.'
        : 'لم يتم إرفاق مخطط هندسي — تم تقييم جودة التنفيذ الميداني الظاهر في الصورة فقط دون الإشارة لأي مخالفة مخطط.',
      hasAttachedBlueprint: hasBlueprint,
    },
    detectedElements: Array.isArray(raw?.detectedElements) ? raw.detectedElements : [],
    findings: safeFindings,
    siteEngineeringRecommendations: Array.isArray(raw?.siteEngineeringRecommendations)
      ? raw.siteEngineeringRecommendations
      : [],
    approvalDecision: {
      canProceed: canProceedNormalized,
      prerequisitesForApproval:
        typeof raw?.approvalDecision?.prerequisitesForApproval === 'string' &&
        raw.approvalDecision.prerequisitesForApproval.trim()
          ? raw.approvalDecision.prerequisitesForApproval
          : critCount === 0 && medCount === 0 && minCount === 0
          ? isEnglish
            ? 'Execution is sound and compliant — proceed with ongoing works.'
            : 'التنفيذ سليم ومطابق — يمكن استكمال الأعمال دون معوقات.'
          : isEnglish
          ? 'Address all documented findings and perform on-site verification where indicated.'
          : 'معالجة جميع الملاحظات والعيوب المرصودة واستكمال التحقق الميداني للنقاط المشار إليها.',
      inspectorNote:
        typeof raw?.approvalDecision?.inspectorNote === 'string' &&
        raw.approvalDecision.inspectorNote.trim()
          ? raw.approvalDecision.inspectorNote
          : hasBlueprint
          ? isEnglish
            ? 'Comply with all attached blueprint details and applicable Saudi Building Code (SBC) provisions.'
            : 'الالتزام بكافة تفاصيل المخطط المرفق وبنود كود البناء السعودي SBC المطبقة.'
          : isEnglish
          ? 'Maintain execution quality and comply with applicable Saudi Building Code (SBC) standards.'
          : 'المحافظة على جودة التنفيذ الميداني والالتزام ببنود كود البناء السعودي SBC عند انطباقها.',
    },
    ...(hasBlueprint && raw?.blueprintComparison && typeof raw.blueprintComparison === 'object'
      ? (() => {
          const bc = raw.blueprintComparison;
          const safeDiscrepancies = Array.isArray(bc.discrepancies)
            ? bc.discrepancies.map((d: any, idx: number) => ({
                id: `VAR-${String(idx + 1).padStart(2, '0')}`,
                item:
                  typeof d?.item === 'string' && d.item.trim()
                    ? d.item.trim()
                    : isEnglish
                    ? `Blueprint Comparison Item ${idx + 1}`
                    : `بند مقارنة المخطط ${idx + 1}`,
                designSpec:
                  typeof d?.designSpec === 'string' && d.designSpec.trim()
                    ? d.designSpec.trim()
                    : isEnglish
                    ? 'Requires field verification'
                    : 'يتطلب تحققاً ميدانياً',
                asBuiltSpec:
                  typeof d?.asBuiltSpec === 'string' && d.asBuiltSpec.trim()
                    ? d.asBuiltSpec.trim()
                    : isEnglish
                    ? 'Requires field verification'
                    : 'يتطلب تحققاً ميدانياً',
                variancePercent:
                  typeof d?.variancePercent === 'number' && Number.isFinite(d.variancePercent)
                    ? Math.round(d.variancePercent)
                    : 0,
                status: [
                  'match',
                  'execution_variance',
                  'blueprint_code_violation',
                  'double_violation',
                  'variance',
                  'deviation',
                ].includes(d?.status)
                  ? d.status
                  : 'variance',
                sbcClause:
                  typeof d?.sbcClause === 'string' && d.sbcClause.trim()
                    ? d.sbcClause.trim()
                    : isEnglish
                    ? 'N/A'
                    : 'لا ينطبق',
                measurementSource:
                  typeof d?.measurementSource === 'string' && d.measurementSource.trim()
                    ? d.measurementSource.trim()
                    : isEnglish
                    ? 'Attached Blueprint vs. Site Photograph'
                    : 'المخطط المرفق مقابل صورة الموقع',
                note: typeof d?.note === 'string' ? d.note.trim() : '',
              }))
            : [];

          const nonMatchCount = safeDiscrepancies.filter((d: any) => d.status !== 'match').length;
          const rawMatchScore =
            typeof bc.overallMatchScore === 'number' && Number.isFinite(bc.overallMatchScore)
              ? Math.max(0, Math.min(100, Math.round(bc.overallMatchScore)))
              : null;
          const computedMatchScore =
            rawMatchScore !== null
              ? rawMatchScore
              : nonMatchCount === 0
              ? calibratedScore
              : Math.max(
                  0,
                  Math.min(
                    100,
                    100 -
                      safeDiscrepancies.reduce((acc: number, item: any) => {
                        if (item.status === 'match') return acc;
                        if (
                          item.status === 'double_violation' ||
                          item.status === 'blueprint_code_violation'
                        )
                          return acc + 20;
                        if (item.status === 'deviation') return acc + 14;
                        return acc + 8;
                      }, 0)
                  )
                );

          const decision = ['matching', 'minor_deviation', 'major_discrepancy'].includes(
            bc.asBuiltVsDesignDecision
          )
            ? bc.asBuiltVsDesignDecision
            : computedMatchScore >= 90
            ? 'matching'
            : computedMatchScore >= 65
            ? 'minor_deviation'
            : 'major_discrepancy';

          return {
            blueprintComparison: {
              overallMatchScore: computedMatchScore,
              asBuiltVsDesignDecision: decision,
              extractedBlueprintSpecs:
                bc.extractedBlueprintSpecs && typeof bc.extractedBlueprintSpecs === 'object'
                  ? {
                      sheetTitleOrCode: bc.extractedBlueprintSpecs.sheetTitleOrCode || '',
                      elementSectionDimensions:
                        bc.extractedBlueprintSpecs.elementSectionDimensions || '',
                      longitudinalRebarSpec: bc.extractedBlueprintSpecs.longitudinalRebarSpec || '',
                      stirrupSpecAndSpacing: bc.extractedBlueprintSpecs.stirrupSpecAndSpacing || '',
                      specifiedConcreteCover:
                        bc.extractedBlueprintSpecs.specifiedConcreteCover || '',
                      lapSpliceOrHookSpec: bc.extractedBlueprintSpecs.lapSpliceOrHookSpec || '',
                      concreteGradeOrFck: bc.extractedBlueprintSpecs.concreteGradeOrFck || '',
                      sbcCodeBasis: bc.extractedBlueprintSpecs.sbcCodeBasis || '',
                      keyBlueprintNotes: Array.isArray(bc.extractedBlueprintSpecs.keyBlueprintNotes)
                        ? bc.extractedBlueprintSpecs.keyBlueprintNotes.filter(
                            (n: unknown) => typeof n === 'string' && n.trim()
                          )
                        : [],
                    }
                  : undefined,
              summaryAnalysis:
                typeof bc.summaryAnalysis === 'string' && bc.summaryAnalysis.trim()
                  ? bc.summaryAnalysis.trim()
                  : typeof raw?.fieldInspectionBrief?.blueprintComparisonSummary === 'string'
                  ? raw.fieldInspectionBrief.blueprintComparisonSummary.trim()
                  : '',
              discrepancies: safeDiscrepancies,
              recommendations: Array.isArray(bc.recommendations) ? bc.recommendations : [],
            },
          };
        })()
      : {}),
  };

  const cleanDeep = (val: any): any => {
    if (typeof val === 'string') {
      if (val.startsWith('data:')) return val;
      return val.replace(EMOJI_CLEAN_RE, '').replace(/[ \t]{2,}/g, ' ').trim();
    }
    if (Array.isArray(val)) return val.map(cleanDeep);
    if (val && typeof val === 'object') {
      const out: any = {};
      for (const k of Object.keys(val)) {
        out[k] = cleanDeep(val[k]);
      }
      return out;
    }
    return val;
  };
  return cleanDeep(normalizedPayload) as InspectionResult;
}

function getStrictFieldInspectionRules(isEnglish: boolean, hasBlueprint = false): string {
  if (isEnglish) {
    return `You are an Expert Multidisciplinary Site Engineer & QA/QC Inspector evaluating real site photographs and engineering drawings under the Saudi Building Code (SBC) and sound engineering standards.

ZERO-RESTRICTION EXHAUSTIVE INSPECTION RULES:

1. Exhaustive, Unbiased Multi-Defect Visual Reading (NEVER Summarize or Limit to One Finding):
- Base 100% of your analysis EXCLUSIVELY on what is actually visible in the attached image(s). Do NOT rely on templates, checklists, or preconceived assumptions about what defects might exist.
- Systematically scan EVERY region of the site photograph from edge to edge (foreground, midground, background, upper/lower/left/right zones, surfaces, edges, boundaries, assemblies, components, and connections), regardless of engineering discipline or element type.
- STRICTLY PROHIBITED: Do NOT stop after finding one issue, do NOT restrict yourself to a fixed number of findings, and do NOT merge multiple distinct defects or observations into a single summary entry.
- Extract and record EVERY independent visible defect, non-conformance, damage, unfinished item, anomaly, or distinct observation as its OWN separate row in \`findings\` (DEF-01, DEF-02, DEF-03, ... — as many rows as actually exist in the image).
- For EACH independent finding, provide:
  a) Accurate \`boundingBox\` coordinates (0-100 percentage scale: ymin, xmin, ymax, xmax) pinpointing that specific item's exact location inside the site photograph.
  b) Detailed, factual \`visualEvidence\` describing exactly what is seen in the pixels at that location without speculation.
  c) Thorough \`technicalJustification\` explaining the engineering impact, probable technical cause, and severity status.
  d) Specific, practical \`rectificationPlan\` tailored directly to that finding (or state no rectification is needed if the item is sound and compliant).

2. Objective Geometry Reading (Only When Applicable):
- Observe the actual intended geometry of any visible element before judging alignment or shape. Intentional geometric curves or designed angles are not defects by themselves; evaluate execution quality against actual geometric regularity and continuity. If linear/curved path classification does not apply to the depicted scene, set \`pathGeometryType\` to "N/A".

3. Full Engineering Drawing-to-Site Comparison:
- ${
      hasBlueprint
        ? 'An engineering drawing (image or PDF) IS attached. Thoroughly read ALL legible details inside the drawing (elements, dimensions, elevations/levels, materials, layers, sections, schedules, callouts, and written technical notes) and compare EVERY legible requirement against the site photograph. Clearly distinguish: (a) items that match the drawing, (b) items that contradict or deviate from the drawing, (c) items from the drawing that are missing or incomplete on site, and (d) items that are illegible or obstructed (explicitly label those as "Requires field verification" without guessing).'
        : 'NO engineering drawing is attached. Base your entire evaluation strictly on visible reality in the site photograph and applicable engineering/SBC standards. NEVER fabricate a drawing reference or claim any deviation from an unattached drawing.'
    }

4. Dynamic Per-Finding Severity & Compliance Scoring:
- NEVER lock or default complianceScore to any fixed number.
- Assign EACH independent finding its own calibrated \`impactPoints\` strictly from its genuine engineering weight in THIS inspection:
  * \`compliant\`: 0 points (verified sound execution or confirmed drawing match with no deficiency)
  * \`minor\`: 2 to 9 points (localized low-impact imperfection that does not impair core function, durability, or safety)
  * \`medium\`: 10 to 22 points (clear functional, durability, dimensional, execution, or non-critical drawing deviation requiring corrective action)
  * \`critical\`: 23 to 45 points (ONLY for confirmed severe structural, stability, life-safety, load-bearing, or major confirmed drawing conflict requiring immediate halt/intervention)
- Compute \`complianceScore = max(0, 100 - sum(impactPoints))\` dynamically from ALL extracted findings.
- Issue a Stop-Work / Rejected decision ONLY when at least one confirmed \`critical\` defect exists. If no real defects are visible, report 100% compliance and do NOT invent defects.
- Cite an SBC code/clause ONLY when genuinely applicable to the exact observed condition; otherwise set \`sbcCodeReference\` to "N/A".
- FORMATTING RULE: Output strictly formal plain engineering text. NEVER include emojis, emoticons, or decorative symbols anywhere in titles, findings, summaries, or recommendations.`;
  }
  return `أنت مهندس موقع خبير متعدد التخصصات ومراقب جودة معتمد وفق كود البناء السعودي (SBC) والأصول الهندسية المعتمدة، مهمتك قراءة وتحليل الصور الميدانية والمخططات الهندسية بحرية وشمولية وموضوعية تامة.

قواعد الفحص البصري الشامل غير المقيّد (تُطبّق بحذافيرها):

1. القراءة الشاملة المفتوحة واستخراج جميع العيوب المستقلة (يُمنع الاختصار أو الحصر في بند واحد):
- ابنِ تحليلك بنسبة 100% على ما تراه فعلياً في الصورة (والمخطط المرفق إن وُجد) فقط، دون أي قوالب مسبقة أو افتراضات ذهنية جاهزة.
- امسح كامل صورة الموقع بعناية من جميع الزوايا والمناطق (المقدمة والوسط والخلفية، الأعلى والأسفل واليمين واليسار، كافة الأسطح والحواف والحدود والمكونات والوصلات) مهما كان التخصص أو نوع العنصر الإنشائي أو المعماري أو المدني أو الكهروميكانيكي.
- يُمنع منعاً باتاً التوقف عند أول ملاحظة، أو حصر التقرير في عيب واحد، أو دمج وتلخيص عدة عيوب مختلفة في بند واحد.
- سجّل كل عيب أو مخالفة أو خلل أو عمل غير مكتمل أو ملاحظة مستقلة ظاهرة في الصورة في صف مستقل خاص بها داخل سجل \`findings\` بترقيم متسلسل (DEF-01, DEF-02, DEF-03... إلخ) مهما بلغ العدد الفعلي للعيوب الظاهرة.
- لكل عيب أو ملاحظة مستقلة، قدّم بوضوح:
  أ) إحداثيات \`boundingBox\` دقيقة (بنسبة 0 إلى 100: ymin, xmin, ymax, xmax) تحدد موقع هذا العيب تحديداً داخل صورة الموقع.
  ب) وصفاً بصرياً تفصيلياً (\`visualEvidence\`) لما يظهر فعلياً في الصورة في ذلك الموضع بدقة ودون تخمين.
  ج) تحليلاً هندسياً (\`technicalJustification\`) يبين السبب الفني المرجّح والأثر الهندسي وحالة الخطورة الفعلية.
  د) خطة معالجة عملية محددة (\`rectificationPlan\`) تتناسب مع طبيعة هذا العيب تحديداً (أو تأكيد عدم الحاجة لمعالجة إذا كان البند مطابقاً وسليماً).

2. دقة قراءة الهندسة الشكلية (عند انطباقها فقط):
- راعِ الشكل الهندسي المصمم للعنصر قبل الحكم على الانتظام أو المسار؛ فالشكل المنحني أو القوس المصمم بانتظام ليس عيباً لمجرد انحنائه، وإنما يُقيّم بمدى انتظامه وتجانسه وجودة تنفيذه. وإذا لم ينطبق تصنيف المسار على موضوع الصورة فاجعل \`pathGeometryType\` يساوي «لا ينطبق».

3. الربط والمقارنة الكاملة مع المخطط الهندسي المرفق:
- ${
    hasBlueprint
      ? 'تم إرفاق مخطط هندسي (صورة أو PDF) مع هذا الفحص: اقرأ كافة التفاصيل المقروءة داخل المخطط بشمولية (العناصر والمكونات، الأبعاد، المناسيب، المواد، الطبقات والتفاصيل التنفيذية، القطاعات، الجداول، والملاحظات الفنية المكتوبة)، وقارن كل تفصيل مقروء مقارنةً تفصيلية مع ما يظهر في صورة الموقع. بيّن بوضوح: (أ) ما طابق تفاصيل المخطط، (ب) ما خالف المخطط أو انحرف عنه، (ج) ما لم يكتمل تنفيذه أو غاب مقارنةً بالمخطط، (د) ما لا يمكن الجزم به بسبب زاوية التصوير أو وضوح الكتابة مع التصريح بعبارة «يتطلب تحققاً ميدانياً» دون تخمين.'
      : 'لم يُرفق مخطط هندسي مع هذا الفحص: اعتمد التحليل كلياً على الواقع الفعلي المرئي في صورة الموقع والكود الهندسي المطبق فقط، ويُمنع تماماً اختلاق مرجع مخطط أو الإشارة لأي مخالفة مخطط غير مرفق.'
  }

4. تصنيف الخطورة وحساب نسبة الامتثال ديناميكياً من كامل العيوب المستخرجة:
- يُمنع تثبيت نسبة الامتثال على أي رقم ثابت أو استخدام قوالب جاهزة.
- أعطِ كل ملاحظة مستقلة قيمة \`impactPoints\` ديناميكية تعكس ثقلها الهندسي الفعلي في هذا الفحص:
  * \`compliant\`: 0 نقطة (تنفيذ سليم أو تطابق مؤكد مع المخطط دون خلل)
  * \`minor\`: من 2 إلى 9 نقاط (ملاحظة محدودة الأثر لا تؤثر جوهرياً على الوظيفة أو الديمومة أو السلامة)
  * \`medium\`: من 10 إلى 22 نقطة (عيب تنفيذي أو وظيفي أو أبعادي أو ديمومي واضح أو فرق غير حرج عن المخطط يستوجب المعالجة)
  * \`critical\`: من 23 إلى 45 نقطة (فقط عند وجود خلل إنشائي أو استقراري أو سلامة خطير ومؤكد أو تعارض جوهري مؤكد مع مخطط مرفق يستدعي الإيقاف أو التدخل الفوري)
- احسب \`complianceScore = max(0, 100 - مجموع impactPoints)\` ديناميكياً من العدد الفعلي ودرجة خطورة جميع العيوب المستخرجة.
- لا تُصدر قرار «إيقاف عمل / مرفوض» إلا عند وجود عيب \`critical\` مؤكد؛ وإذا خلت الصورة فعلياً من العيوب فاجعل النسبة 100% ولا تختلق عيوباً غير موجودة.
- اذكر رقم بند كود البناء السعودي (SBC) بدقة فقط عند انطباقه الفعلي على الملاحظة المرصودة، وإلا فاكتب «لا ينطبق».
- قاعدة الصياغة الرسمية: استخدم نصاً هندسياً رسمياً صافياً فقط، ويُمنع تماماً إدراج أي رموز تعبيرية (Emoji) أو أيقونات زخرفية داخل العناوين أو الملاحظات أو التوصيات أو الملخصات.`;
}

function getDefaultBOQ(blueprintType: string, isEnglish = false): BOQItem[] {
  if (isEnglish) {
    switch (blueprintType) {
      case 'sidewalks':
        return [
          {
            id: 'boq-1',
            itemNumber: '1.1',
            description: 'Supply and install precast concrete curbstones 15x30x50 cm (SRC sulfate-resistant) per approved specs',
            unit: 'm',
            quantity: 450,
            unitPrice: 65,
            totalPrice: 29250,
            sbcCode: 'SBC 401',
            notes: 'Straight alignment with expansion joints every 6 m',
          },
          {
            id: 'boq-2',
            itemNumber: '1.2',
            description: 'Cast C20 concrete backing haunch behind curbstones at 2/3 height and 45 deg angle',
            unit: 'm3',
            quantity: 28,
            unitPrice: 240,
            totalPrice: 6720,
            sbcCode: 'SBC 401.6.4',
            notes: 'Mandatory lateral support against wheel loading',
          },
          {
            id: 'boq-3',
            itemNumber: '1.3',
            description: 'Plain C15 blinding concrete bed under curbstones, 10 cm thick x 40 cm wide',
            unit: 'm3',
            quantity: 18,
            unitPrice: 210,
            totalPrice: 3780,
            sbcCode: 'SBC 401',
            notes: 'Leveling and blinding bedding layer',
          },
          {
            id: 'boq-4',
            itemNumber: '1.4',
            description: 'Supply and lay 6 cm interlocking concrete pavers for sidewalks including bedding sand and compaction',
            unit: 'm2',
            quantity: 680,
            unitPrice: 55,
            totalPrice: 37400,
            sbcCode: 'SBC 401',
            notes: 'Compressive strength >= 40 MPa, water absorption < 5%',
          },
          {
            id: 'boq-5',
            itemNumber: '1.5',
            description: 'Weather-resistant reflective curbstone road marking paint (yellow/black or white/black)',
            unit: 'm',
            quantity: 450,
            unitPrice: 15,
            totalPrice: 6750,
            sbcCode: 'SBC 401',
            notes: 'Two coats of reflective epoxy or chlorinated rubber',
          },
        ];
      case 'electrical':
        return [
          {
            id: 'boq-1',
            itemNumber: '2.1',
            description: 'Supply and erect hot-dip galvanized street lighting poles, 10 m height, single/double arm',
            unit: 'No.',
            quantity: 24,
            unitPrice: 1850,
            totalPrice: 44400,
            sbcCode: 'SBC 1001',
            notes: '4 mm steel thickness with service door and breaker',
          },
          {
            id: 'boq-2',
            itemNumber: '2.2',
            description: 'Reinforced C30 concrete pole foundations 80x80x120 cm with M24 anchor bolts and draw ducts',
            unit: 'Base',
            quantity: 24,
            unitPrice: 650,
            totalPrice: 15600,
            sbcCode: 'SBC 401 / SBC 304',
            notes: 'Sulfate-resistant C30 concrete',
          },
          {
            id: 'boq-3',
            itemNumber: '2.3',
            description: 'Supply & pull 4x16 mm2 XLPE/SWA/PVC 0.6/1kV armored copper cables inside 75 mm HDPE ducts',
            unit: 'm',
            quantity: 850,
            unitPrice: 42,
            totalPrice: 35700,
            sbcCode: 'SBC 1001',
            notes: 'Includes 80 cm trenching, warning tape, and sand bed',
          },
          {
            id: 'boq-4',
            itemNumber: '2.4',
            description: '150W high-efficiency LED street luminaires (130 lm/W, IP66 ingress protection)',
            unit: 'No.',
            quantity: 28,
            unitPrice: 420,
            totalPrice: 11760,
            sbcCode: 'SBC 1001 / SASO',
            notes: '5-year warranty with surge-protected driver',
          },
          {
            id: 'boq-5',
            itemNumber: '2.5',
            description: 'Earthing system with 16 mm x 2.4 m copper ground rods, inspection pits, and bonding',
            unit: 'Pt',
            quantity: 12,
            unitPrice: 280,
            totalPrice: 3360,
            sbcCode: 'SBC 1001',
            notes: 'Earth resistance < 5 Ohms',
          },
        ];
      case 'water_sewage':
        return [
          {
            id: 'boq-1',
            itemNumber: '3.1',
            description: 'Precast reinforced concrete manholes 1200 mm ID with benching and flow channel',
            unit: 'MH',
            quantity: 8,
            unitPrice: 3400,
            totalPrice: 27200,
            sbcCode: 'SBC 701',
            notes: 'Internal acid-resistant epoxy coating, external bitumen',
          },
          {
            id: 'boq-2',
            itemNumber: '3.2',
            description: 'Ductile iron Class D400 (40-ton) heavy-duty manhole covers with sealing gasket',
            unit: 'Cover',
            quantity: 8,
            unitPrice: 750,
            totalPrice: 6000,
            sbcCode: 'SBC 701',
            notes: 'Compliant with SASO EN 124',
          },
          {
            id: 'boq-3',
            itemNumber: '3.3',
            description: 'Supply & lay 300 mm uPVC Class 4 storm/sewer pipes with elastomeric joints',
            unit: 'm',
            quantity: 320,
            unitPrice: 125,
            totalPrice: 40000,
            sbcCode: 'SBC 701',
            notes: 'Includes excavation, slope grading, and hydrostatic test',
          },
          {
            id: 'boq-4',
            itemNumber: '3.4',
            description: 'Concrete storm catch basins 60x60 cm with C250 ductile iron gratings',
            unit: 'No.',
            quantity: 10,
            unitPrice: 950,
            totalPrice: 9500,
            sbcCode: 'SBC 701',
            notes: 'Installed along curb line at sag points',
          },
        ];
      case 'roads':
        return [
          {
            id: 'boq-1',
            itemNumber: '4.1',
            description: 'Supply, spread & compact 15 cm Aggregate Base Course to >= 98% MDD',
            unit: 'm2',
            quantity: 1850,
            unitPrice: 32,
            totalPrice: 59200,
            sbcCode: 'SBC 401',
            notes: 'Compliant with MOT & Municipal gradation',
          },
          {
            id: 'boq-2',
            itemNumber: '4.2',
            description: 'Apply bituminous MC-70 Prime Coat at 1.2 kg/m2',
            unit: 'm2',
            quantity: 1850,
            unitPrice: 6.5,
            totalPrice: 12025,
            sbcCode: 'SBC 401',
            notes: 'Minimum 24h curing penetration before paving',
          },
          {
            id: 'boq-3',
            itemNumber: '4.3',
            description: 'Supply, lay & roll 6 cm compacted Asphalt Binder Course',
            unit: 'm2',
            quantity: 1850,
            unitPrice: 48,
            totalPrice: 88800,
            sbcCode: 'SBC 401',
            notes: 'Laydown temperature >= 140 deg C',
          },
          {
            id: 'boq-4',
            itemNumber: '4.4',
            description: 'Thermoplastic reflective road markings 3 mm thick with drop-on glass beads',
            unit: 'm',
            quantity: 650,
            unitPrice: 14,
            totalPrice: 9100,
            sbcCode: 'SBC 401',
            notes: 'Solid/broken lane lines & pedestrian crossings',
          },
        ];
      case 'structural':
      default:
        return [
          {
            id: 'boq-1',
            itemNumber: '5.1',
            description: 'Ready-mix reinforced concrete Grade C35 for columns, footings, and beams with continuous curing',
            unit: 'm3',
            quantity: 65,
            unitPrice: 285,
            totalPrice: 18525,
            sbcCode: 'SBC 304',
            notes: 'SRC cement for substructure footings, OPC for superstructure',
          },
          {
            id: 'boq-2',
            itemNumber: '5.2',
            description: 'Supply, cut, bend & fix Grade 420 (Grade 60) deformed high-tensile reinforcement steel',
            unit: 'Ton',
            quantity: 6.8,
            unitPrice: 3200,
            totalPrice: 21760,
            sbcCode: 'SBC 304',
            notes: 'Includes spacer blocks for 40 mm cover and confinement stirrups',
          },
          {
            id: 'boq-3',
            itemNumber: '5.3',
            description: 'Plain C15 blinding concrete under reinforced footings, 10 cm thick',
            unit: 'm3',
            quantity: 14,
            unitPrice: 195,
            totalPrice: 2730,
            sbcCode: 'SBC 304',
            notes: 'Level surface over 500-micron polythene vapor barrier',
          },
          {
            id: 'boq-4',
            itemNumber: '5.4',
            description: 'Two-coat water-based rubberized bitumen waterproofing for footings & column necks',
            unit: 'm2',
            quantity: 140,
            unitPrice: 18,
            totalPrice: 2520,
            sbcCode: 'SBC 304',
            notes: 'Corner filleting and crack sealing included',
          },
        ];
    }
  }

  switch (blueprintType) {
    case 'sidewalks':
      return [
        {
          id: 'boq-1',
          itemNumber: '1.1',
          description: 'توريد وتركيب بلدورات خرسانية مسبقة الصنع مقاس 15×30×50 سم مطابقة للمواصفات ومقاومة للكبريتات SRC',
          unit: 'م.ط',
          quantity: 450,
          unitPrice: 65,
          totalPrice: 29250,
          sbcCode: 'SBC 401',
          notes: 'تثبيت بخط مستقيم مع فواصل تمدد كل 6 أمتار',
        },
        {
          id: 'boq-2',
          itemNumber: '1.2',
          description: 'صب مثلث خرساني ساند خلف البلدورات (Concrete Haunching) بارتفاع ثلثي البلدورة بزاوية 45° برتبة C20',
          unit: 'م³',
          quantity: 28,
          unitPrice: 240,
          totalPrice: 6720,
          sbcCode: 'SBC 401.6.4',
          notes: 'إلزامي لمنع انقلاب البلدورات تحت أحمال الإطارات',
        },
        {
          id: 'boq-3',
          itemNumber: '1.3',
          description: 'فرشة خرسانة عادية سفلية C15 أسفل خط البلدورات بسمك 10 سم وعرض 40 سم',
          unit: 'م³',
          quantity: 18,
          unitPrice: 210,
          totalPrice: 3780,
          sbcCode: 'SBC 401',
          notes: 'فرشة نظافة وتسوية أفقية',
        },
        {
          id: 'boq-4',
          itemNumber: '1.4',
          description: 'توريد وتركيب بلاط إنترلوك خرساني متداخل سمك 6 سم للأرصفة وممرات المشاة شامل الرمل الناعم والدمك بالهزاز',
          unit: 'م²',
          quantity: 680,
          unitPrice: 55,
          totalPrice: 37400,
          sbcCode: 'SBC 401',
          notes: 'قوة كسر ≥ 40 ميغاباسكال مع امتصاص ماء < 5%',
        },
        {
          id: 'boq-5',
          itemNumber: '1.5',
          description: 'دهان بلدورات عاكس مقاوم للعوامل الجوية وأشعة الشمس بلونين أصفر/أسود أو أبيض/أسود',
          unit: 'م.ط',
          quantity: 450,
          unitPrice: 15,
          totalPrice: 6750,
          sbcCode: 'SBC 401',
          notes: 'طبقتين دهان إيبوكسي أو كلورينيتيد ربر عاكس',
        },
      ];
    case 'electrical':
      return [
        {
          id: 'boq-1',
          itemNumber: '2.1',
          description: 'توريد وتركيب أعمدة إنارة شوارع فولاذية مجلفنة على الساخن ارتفاع 10م بذراع مفرد أو مزدوج',
          unit: 'عدد',
          quantity: 24,
          unitPrice: 1850,
          totalPrice: 44400,
          sbcCode: 'SBC 1001',
          notes: 'سماكة الفولاذ 4 مم مع باب صيانة وقاطع حماية',
        },
        {
          id: 'boq-2',
          itemNumber: '2.2',
          description: 'صب قواعد خرسانية مسلحة للأعمدة مقاس 80×80×120 سم مع براغي تثبيت مجلفنة M24 ومواسير سحب',
          unit: 'قاعدة',
          quantity: 24,
          unitPrice: 650,
          totalPrice: 15600,
          sbcCode: 'SBC 401 / SBC 304',
          notes: 'خرسانة C30 مقاومة للأملاح',
        },
        {
          id: 'boq-3',
          itemNumber: '2.3',
          description: 'توريد وتمديد كابلات نحاسية معزولة 4×16 مم² XLPE/SWA/PVC 0.6/1kV داخل مواسير HDPE قطر 75 مم',
          unit: 'م.ط',
          quantity: 850,
          unitPrice: 42,
          totalPrice: 35700,
          sbcCode: 'SBC 1001',
          notes: 'شامل الحفر بعمق 80 سم وشريط التحذير وطبقة الرمل الناعم',
        },
        {
          id: 'boq-4',
          itemNumber: '2.4',
          description: 'كشافات إنارة LED موفرة للطاقة قدرة 150 واط كفاءة 130 لومن/واط بدرجة حماية IP66',
          unit: 'عدد',
          quantity: 28,
          unitPrice: 420,
          totalPrice: 11760,
          sbcCode: 'SBC 1001 / SASO',
          notes: 'ضمان 5 سنوات مع محرك تشغيل عالي الجودة',
        },
        {
          id: 'boq-5',
          itemNumber: '2.5',
          description: 'منظومة تأريض وقضبان تأريض نحاسية قطر 16 مم بطول 2.4م مع غرف تفتيش وربط شبكي',
          unit: 'نقطة',
          quantity: 12,
          unitPrice: 280,
          totalPrice: 3360,
          sbcCode: 'SBC 1001',
          notes: 'مقاومة التأريض أقل من 5 أوم',
        },
      ];
    case 'water_sewage':
      return [
        {
          id: 'boq-1',
          itemNumber: '3.1',
          description: 'توريد وتركيب مناهل خرسانية مسبقة الصب قطر داخلي 1200 مم شاملة المصطبة السفلية وقناة الجريان Benching',
          unit: 'منهل',
          quantity: 8,
          unitPrice: 3400,
          totalPrice: 27200,
          sbcCode: 'SBC 701',
          notes: 'دهان داخلي بالإيبوكسي المقاوم للأحماض وخارجي بالبيتومين',
        },
        {
          id: 'boq-2',
          itemNumber: '3.2',
          description: 'أغطية حديد زهر مرن (Ductile Iron) فئة D400 حمولة 40 طن محكمة الإغلاق بمانع تسرب',
          unit: 'غطاء',
          quantity: 8,
          unitPrice: 750,
          totalPrice: 6000,
          sbcCode: 'SBC 701',
          notes: 'مطابقة لمواصفات SASO EN 124',
        },
        {
          id: 'boq-3',
          itemNumber: '3.3',
          description: 'توريد وتمديد أنابيب تصريف مياه أمطار / صرف صحي قطر 300 مم uPVC Class 4 مع الملحقات والحلقات المطاطية',
          unit: 'م.ط',
          quantity: 320,
          unitPrice: 125,
          totalPrice: 40000,
          sbcCode: 'SBC 701',
          notes: 'شامل الحفر وضبط الميول واختبار التسريب المائي',
        },
        {
          id: 'boq-4',
          itemNumber: '3.4',
          description: 'مصائد مياه أمطار Catch Basins خرسانية مقاس 60×60 سم مع جريلات حديد زهر C250',
          unit: 'عدد',
          quantity: 10,
          unitPrice: 950,
          totalPrice: 9500,
          sbcCode: 'SBC 701',
          notes: 'تركيب بمحاذاة خط البلدورات عند النقاط المنخفضة',
        },
      ];
    case 'roads':
      return [
        {
          id: 'boq-1',
          itemNumber: '4.1',
          description: 'توريد وفرش ودمك طبقة أساس ركامية (Aggregate Base Course) سمك 15 سم بنسبة دمك لا تقل عن 98% MDD',
          unit: 'م²',
          quantity: 1850,
          unitPrice: 32,
          totalPrice: 59200,
          sbcCode: 'SBC 401',
          notes: 'مطابقة لتدرج الفئة المعتمدة من وزارة النقل والأمانات',
        },
        {
          id: 'boq-2',
          itemNumber: '4.2',
          description: 'رش طبقة تشريب إسفلتية أولية (Prime Coat MC-70) بمعدل 1.2 كجم/م²',
          unit: 'م²',
          quantity: 1850,
          unitPrice: 6.5,
          totalPrice: 12025,
          sbcCode: 'SBC 401',
          notes: 'ترك الطبقة لتجف وتتغلغل مدة لا تقل عن 24 ساعة',
        },
        {
          id: 'boq-3',
          itemNumber: '4.3',
          description: 'توريد وفرش ودحل طبقة إسفلت رابطة (Asphalt Binder Course) سمك 6 سم مدموكة',
          unit: 'م²',
          quantity: 1850,
          unitPrice: 48,
          totalPrice: 88800,
          sbcCode: 'SBC 401',
          notes: 'درجة حرارة الفرش لا تقل عن 140 درجة مئوية',
        },
        {
          id: 'boq-4',
          itemNumber: '4.4',
          description: 'تخطيط سطح الطريق بدهان حراري عاكس Thermoplastic سمك 3 مم مع حبيبات زجاجية عاكسة',
          unit: 'م.ط',
          quantity: 650,
          unitPrice: 14,
          totalPrice: 9100,
          sbcCode: 'SBC 401',
          notes: 'خطوط بيضاء متصلة ومتقطعة وعلامات عبور مشاة',
        },
      ];
    case 'structural':
    default:
      return [
        {
          id: 'boq-1',
          itemNumber: '5.1',
          description: 'خرسانة مسلحة جاهزة رتبة C35 للأعمدة والقواعد والجسور الإنشائية مع معالجة مستمرة',
          unit: 'م³',
          quantity: 65,
          unitPrice: 285,
          totalPrice: 18525,
          sbcCode: 'SBC 304',
          notes: 'استخدام إسمنت مقاوم للكبريتات SRC للقواعد وبورتلاندي عادي للأعمدة',
        },
        {
          id: 'boq-2',
          itemNumber: '5.2',
          description: 'توريد وتقطيع وثني وتثبيت حديد تسليح عالي المقاومة مشوه فئة 420 (Grade 60)',
          unit: 'طن',
          quantity: 6.8,
          unitPrice: 3200,
          totalPrice: 21760,
          sbcCode: 'SBC 304',
          notes: 'شامل بسكوت المباعدة لضمان غطاء خرساني 40 مم وتكثيف الكانات',
        },
        {
          id: 'boq-3',
          itemNumber: '5.3',
          description: 'خرسانة نظافة عادية C15 أسفل القواعد المسلحة سمك 10 سم',
          unit: 'م³',
          quantity: 14,
          unitPrice: 195,
          totalPrice: 2730,
          sbcCode: 'SBC 304',
          notes: 'تسوية نظيفة مع طبقة نايلون 500 ميكرون',
        },
        {
          id: 'boq-4',
          itemNumber: '5.4',
          description: 'عزل مائي ورطوبة بدهان بيتوميني مطاطي أساس مائي للقواعد ورقاب الأعمدة (وجهين)',
          unit: 'م²',
          quantity: 140,
          unitPrice: 18,
          totalPrice: 2520,
          sbcCode: 'SBC 304',
          notes: 'معالجة الشروخ والزوايا وعمل شطفة مثلثة',
        },
      ];
  }
}

export async function getDirectGeminiStatus(): Promise<{
  geminiConfigured: boolean;
  geminiModel: string;
  defaultProvider: 'gemini' | 'none';
  keySource: 'VITE_GEMINI_API_KEY' | null;
}> {
  const cfg = getBrowserGeminiConfig();
  return {
    geminiConfigured: Boolean(cfg),
    geminiModel: cfg?.model || GEMINI_PRIMARY_MODEL,
    defaultProvider: cfg ? 'gemini' : 'none',
    keySource: cfg?.source || null,
  };
}

/**
 * 1. Direct Browser Site Image Inspection (+ optional Blueprint Comparison)
 */
export async function inspectSiteImageDirect(params: {
  imageBase64: string;
  mimeType?: string;
  inspectionType?: string;
  customNotes?: string;
  blueprintBase64?: string;
  blueprintMimeType?: string;
  blueprintTitle?: string;
  language?: 'ar' | 'en';
}): Promise<InspectionResult> {
  const language = params.language || 'ar';
  const isEnglish = language === 'en';
  const siteMedia = extractMediaPayload(
    params.imageBase64,
    params.mimeType || 'image/jpeg',
    isEnglish ? 'site photo' : 'صورة الموقع'
  );

  const blueprintProvided = Boolean(
    params.blueprintBase64 &&
      typeof params.blueprintBase64 === 'string' &&
      params.blueprintBase64.trim().length > 0
  );
  const blueprintMedia = blueprintProvided
    ? extractMediaPayload(
        params.blueprintBase64!,
        params.blueprintMimeType || 'image/jpeg',
        isEnglish ? 'attached blueprint' : 'صورة المخطط المرفق'
      )
    : null;
  const hasBlueprint = Boolean(blueprintMedia);
  const blueprintTitle = params.blueprintTitle || '';
  const inspectionType = params.inspectionType || 'all';
  const trimmedCustomNotes = (params.customNotes || '').trim();

  const strictRules = getStrictFieldInspectionRules(isEnglish, hasBlueprint);
  const systemPrompt = isEnglish
    ? `${strictRules}

MANDATORY OUTPUT & ZERO-RESTRICTION EXTRACTION DIRECTIVES:
- Write ALL text fields strictly in clear, precise, professional Engineering English (preserving exact code/technical designations when applicable).
- Scan the ENTIRE photograph freely without restricting to any preset category or template: list EVERY distinct visible component in \`detectedElements\`, and extract EVERY independent visible defect, non-conformance, unfinished work, anomaly, or observation as its OWN separate item in \`findings\` (DEF-01, DEF-02, DEF-03, ... — NEVER merge multiple separate defects into one row and NEVER cap the count).
- For every finding, provide accurate \`boundingBox\` coordinates (0–100 scale: ymin, xmin, ymax, xmax) marking its exact position in the site photo, detailed factual \`visualEvidence\`, thorough \`technicalJustification\`, tailored \`rectificationPlan\`, and dynamic \`impactPoints\` so \`complianceScore = max(0, 100 - sum(impactPoints))\` reflects ALL extracted findings dynamically.
- ${
        hasBlueprint
          ? 'Drawing-to-Site Comparison IS ACTIVE: Read ALL legible technical details in Image 1 (the uploaded blueprint/PDF) and compare them thoroughly against Image 2 (the site photo). Populate BOTH `fieldInspectionBrief.blueprintComparisonSummary` AND the full `blueprintComparison` object (`extractedBlueprintSpecs`, `summaryAnalysis`, `discrepancies`, `overallMatchScore`, `asBuiltVsDesignDecision`), explicitly stating what matches the drawing, what contradicts/deviates from it, and what is missing or incomplete.'
          : 'NO engineering drawing is attached: evaluate 100% from the site photograph and applicable engineering/SBC standards. Omit `blueprintComparison` and NEVER reference or invent any blueprint requirement or violation.'
      }`
    : `${strictRules}

توجيهات الإخراج الإلزامية والاستخراج الشامل غير المقيّد:
- اكتب جميع الحقول النصية بلغة عربية هندسية دقيقة ومفصّلة واحترافية (مع إبقاء رموز الكود والوحدات الفنية كما هي عند انطباقها).
- افحص صورة الموقع بالكامل بحرية تامة دون التقيد بأي تصنيف مسبق أو قالب ثابت: اذكر جميع العناصر والمكونات الظاهرة في \`detectedElements\`، واستخرج كل عيب أو مخالفة أو خلل أو عمل غير مكتمل أو ملاحظة مستقلة في صف مستقل خاص بها داخل \`findings\` بترقيم متسلسل (DEF-01, DEF-02, DEF-03... إلخ) — يُمنع دمج عدة عيوب في صف واحد ويُمنع الاكتفاء بعيب واحد عند وجود أكثر من عيب.
- حدّد لكل ملاحظة إحداثيات \`boundingBox\` دقيقة (0 إلى 100: ymin, xmin, ymax, xmax) تشير إلى موقعها الفعلي داخل صورة الموقع، مع وصف بصري تفصيلي (\`visualEvidence\`) وتحليل أثر هندسي (\`technicalJustification\`) وخطة معالجة عملية (\`rectificationPlan\`) ووزن خصم ديناميكي (\`impactPoints\`) لحساب \`complianceScore\` بدقة من جميع العيوب المستخرجة.
- ${
        hasBlueprint
          ? 'المقارنة الكاملة مع المخطط المرفق مفعّلة: اقرأ كافة التفاصيل الإنشائية والمعمارية والأبعاد والمناسيب والمواد والطبقات والملاحظات الفنية المقروءة في المخطط (المرفق الأول) وقارنها تفصيلياً بما يظهر في صورة الموقع (المرفق الثاني). عبّئ كلاً من `fieldInspectionBrief.blueprintComparisonSummary` وكائن `blueprintComparison` بالكامل (`extractedBlueprintSpecs`, `summaryAnalysis`, `discrepancies`, `overallMatchScore`, `asBuiltVsDesignDecision`) مع بيان واضح لما طابق المخطط وما خالفه وما لم يكتمل تنفيذه مقارنةً بالمخطط.'
          : 'لم يُرفق مخطط هندسي: اعتمد كلياً على ما يظهر في صورة الموقع والكود الهندسي المطبق، ولا تُنشئ كائن `blueprintComparison` ويُمنع ذكر أي مخالفة أو مرجع لمخطط.'
      }`;

  const optionalContextHint =
    inspectionType && inspectionType !== 'all'
      ? isEnglish
        ? `\nOptional User Context (DO NOT restrict or bias your inspection to this — extract ALL visible elements and EVERY independent defect across the entire image): ${inspectionType}`
        : `\nسياق اختياري من المستخدم (لا تحصر الفحص فيه ولا تنحز له — استخرج جميع العناصر وكافة العيوب المستقلة الظاهرة في كامل الصورة): ${inspectionType}`
      : '';

  const userPrompt = isEnglish
    ? hasBlueprint
      ? `Two attachments are provided for this inspection:
- Attachment 1: Uploaded Engineering Blueprint / Drawing (${blueprintTitle || 'Attached Blueprint'}).
- Attachment 2: Field Site Photograph.

Perform a completely unrestricted, exhaustive engineering inspection:
1. Read Attachment 1 thoroughly and extract ALL legible structural/architectural/civil/MEP details, dimensions, levels, materials, layers, sections, schedules, and written technical notes.
2. Scan Attachment 2 completely from edge to edge and extract EVERY independent visible defect, non-conformance, damage, unfinished item, or observation into its own separate \`findings\` row (DEF-01, DEF-02, DEF-03, ... — do NOT merge distinct defects or stop at one finding), with exact \`boundingBox\` coordinates for each.
3. Compare Attachment 2 against Attachment 1 in full detail, clearly documenting every matched item, every deviation/contradiction, every missing/incomplete item, and any detail that requires field verification.
4. Calculate \`complianceScore\` dynamically from ALL extracted findings' \`impactPoints\`.${optionalContextHint}${trimmedCustomNotes ? `\nEngineer Field Notes: ${trimmedCustomNotes}` : ''}`
      : `One field site photograph is attached (NO engineering drawing is attached).

Perform a completely unrestricted, exhaustive visual engineering inspection based 100% on what is actually visible in the photograph:
1. Identify ALL visible elements, materials, assemblies, and execution stage directly from the image without preconceptions.
2. Scan the ENTIRE photograph from edge to edge and extract EVERY independent visible defect, non-conformance, damage, unfinished work, or observation into its own separate \`findings\` row (DEF-01, DEF-02, DEF-03, ... — NEVER summarize multiple defects into one row and NEVER limit yourself to one defect), with exact \`boundingBox\` coordinates for each.
3. Detail each item's visual evidence, engineering impact, severity, tailored rectification, and dynamic \`impactPoints\` so \`complianceScore\` reflects the real number and severity of ALL extracted findings. NEVER invent or reference an unattached blueprint.${optionalContextHint}${trimmedCustomNotes ? `\nEngineer Field Notes: ${trimmedCustomNotes}` : ''}`
    : hasBlueprint
    ? `تم إرفاق ملفين معاً في هذا الفحص:
- المرفق الأول: المخطط الهندسي المرفوع (${blueprintTitle || 'المخطط المرفق'}).
- المرفق الثاني: صورة الموقع الميداني الفعلية.

قم بتحليل بصري وهندسي شامل ومفتوح بالكامل دون أي حصر أو اختصار أو افتراضات مسبقة:
1. اقرأ المرفق الأول (المخطط) بشمولية تامة واستخرج كافة التفاصيل الإنشائية والمعمارية والأبعاد والمناسيب والمواد والطبقات والقطاعات والملاحظات الفنية المقروءة داخله.
2. امسح المرفق الثاني (صورة الموقع) بالكامل من جميع الجهات واستخرج كل عيب أو مخالفة أو خلل أو عمل غير مكتمل أو ملاحظة مستقلة في صف مستقل داخل \`findings\` (DEF-01, DEF-02, DEF-03... إلخ) دون دمج العيوب أو الاكتفاء بعيب واحد، مع تحديد إحداثيات \`boundingBox\` الدقيقة لموقع كل عيب في الصورة.
3. قارن صورة الموقع بتفاصيل المخطط مقارنة تفصيلية كاملة توضح بوضوح ما طابق المخطط، وما خالفه، وما لم يكتمل تنفيذه مقارنةً بالمخطط، وما يتطلب تحققاً ميدانياً.
4. احسب نسبة الامتثال \`complianceScore\` ديناميكياً بناءً على العدد الفعلي ودرجة خطورة جميع العيوب المستخرجة.${optionalContextHint}${trimmedCustomNotes ? `\nملاحظات المهندس الميدانية: ${trimmedCustomNotes}` : ''}`
    : `تم إرفاق صورة واحدة للموقع الميداني (دون إرفاق مخطط هندسي).

قم بتحليل بصري وهندسي شامل ومفتوح بالكامل نابع بنسبة 100% مما يظهر فعلياً في الصورة فقط دون أي قوالب أو أمثلة مسبقة:
1. رصُد جميع العناصر والمواد والمكونات والمرحلة التنفيذية الظاهرة فعلياً في الصورة كما تراها بواقعية.
2. امسح كامل الصورة من جميع الجهات واستخرج جميع العيوب والملاحظات والمخالفات والأعمال غير المكتملة المرئية مهما بلغ عددها، بحيث يُسجَّل كل عيب مستقل في صف مستقل داخل \`findings\` (DEF-01, DEF-02, DEF-03... إلخ) مع إحداثيات \`boundingBox\` الدقيقة لموقع كل عيب في الصورة — يُمنع حصر التقرير في عيب واحد أو دمج عدة عيوب في بند واحد.
3. فصّل لكل بند دليله البصري وأثره الهندسي ودرجة خطورته وخطة معالجته ووزن الخصم الديناميكي \`impactPoints\` بحيث تُحسب نسبة الامتثال ديناميكياً من كامل العيوب الفعلية المستخرجة، ودون اختلاق أي مرجع لمخطط غير مرفق.${optionalContextHint}${trimmedCustomNotes ? `\nملاحظات المهندس الميدانية: ${trimmedCustomNotes}` : ''}`;

  const blueprintSchemaBlockEn = hasBlueprint
    ? `,
  "blueprintComparison": {
    "overallMatchScore": "<integer 0-100 computed dynamically from actual drawing vs. site match>",
    "asBuiltVsDesignDecision": "matching | minor_deviation | major_discrepancy",
    "extractedBlueprintSpecs": {
      "sheetTitleOrCode": "Legible sheet title/code or Requires field verification",
      "elementSectionDimensions": "All legible dimensions, levels, and elevations from the drawing",
      "longitudinalRebarSpec": "Legible primary structural/material specifications from the drawing or N/A",
      "stirrupSpecAndSpacing": "Legible spacing, layers, connections, or secondary details from the drawing or N/A",
      "specifiedConcreteCover": "Legible cover, thickness, or finish specifications from the drawing or N/A",
      "lapSpliceOrHookSpec": "Legible joint, anchorage, or detail specifications from the drawing or N/A",
      "concreteGradeOrFck": "Legible material grades/classes from the drawing or N/A",
      "sbcCodeBasis": "Applicable SBC code basis noted in drawing or N/A",
      "keyBlueprintNotes": ["Every legible technical note, specification, callout, and dimension written inside the uploaded drawing"]
    },
    "summaryAnalysis": "Detailed comparison summary clearly separating: (1) details matching the uploaded drawing, (2) details deviating from or contradicting the drawing, and (3) drawing details missing or incomplete on site",
    "discrepancies": [
      {
        "id": "VAR-01",
        "item": "Each compared drawing detail, dimension, level, material, layer, or component",
        "designSpec": "Exact legible specification read from the uploaded drawing",
        "asBuiltSpec": "Exact observed condition in the site photograph (or Missing / Incomplete / Requires field verification)",
        "variancePercent": 0,
        "status": "match | execution_variance | blueprint_code_violation | double_violation | variance | deviation",
        "sbcClause": "Applicable SBC clause ONLY if relevant, otherwise N/A",
        "measurementSource": "Uploaded Blueprint vs. Site Photograph",
        "note": "Clear explanation of match, deviation, or incomplete execution and its engineering impact"
      }
    ],
    "recommendations": ["Actionable recommendations to align site execution with the uploaded drawing"]
  }`
    : '';

  const blueprintSchemaBlockAr = hasBlueprint
    ? `,
  "blueprintComparison": {
    "overallMatchScore": "<رقم صحيح 0-100 محسوب ديناميكياً من نسبة التطابق الفعلية بين المخطط وصورة الموقع>",
    "asBuiltVsDesignDecision": "matching | minor_deviation | major_discrepancy",
    "extractedBlueprintSpecs": {
      "sheetTitleOrCode": "عنوان أو رمز اللوحة المقروء بالمخطط أو يتطلب تحققاً ميدانياً",
      "elementSectionDimensions": "كافة الأبعاد والمناسيب والقطاعات المقروءة داخل المخطط",
      "longitudinalRebarSpec": "المواصفات الإنشائية أو المعمارية أو المواد الأساسية المقروءة بالمخطط أو لا ينطبق",
      "stirrupSpecAndSpacing": "تفاصيل التباعد أو الطبقات أو الوصلات أو التفاصيل الثانوية بالمخطط أو لا ينطبق",
      "specifiedConcreteCover": "السماكات أو الغطاء أو التشطيبات المحددة بالمخطط أو لا ينطبق",
      "lapSpliceOrHookSpec": "تفاصيل التثبيت أو الربط أو التنفيذ الخاصة بالمخطط أو لا ينطبق",
      "concreteGradeOrFck": "رتب وخصائص المواد المحددة بالمخطط أو لا ينطبق",
      "sbcCodeBasis": "مرجع كود البناء السعودي المذكور بالمخطط أو لا ينطبق",
      "keyBlueprintNotes": ["كافة الملاحظات الفنية والأبعاد والمناسيب والمواد المكتوبة والمقروءة داخل المخطط المرفوع"]
    },
    "summaryAnalysis": "تحليل مقارنة تفصيلي يوضح بوضوح: (1) ما طابق تفاصيل المخطط، (2) ما خالف المخطط أو انحرف عنه، (3) ما لم يكتمل تنفيذه أو غاب مقارنةً بالمخطط",
    "discrepancies": [
      {
        "id": "VAR-01",
        "item": "كل بند أو بُعد أو منسوب أو مادة أو تفصيل مقارن بين المخطط والموقع",
        "designSpec": "المواصفة الدقيقة المقروءة داخل المخطط المرفوع",
        "asBuiltSpec": "الحالة الفعلية المرئية في صورة الموقع (أو غير مكتمل / غير منفذ / يتطلب تحققاً ميدانياً)",
        "variancePercent": 0,
        "status": "match | execution_variance | blueprint_code_violation | double_violation | variance | deviation",
        "sbcClause": "بند كود SBC عند انطباقه الفعلي فقط وإلا لا ينطبق",
        "measurementSource": "المخطط المرفوع مقابل صورة الموقع",
        "note": "بيان واضح لطبيعة التطابق أو المخالفة أو عدم الاكتمال وأثره الهندسي"
      }
    ],
    "recommendations": ["توصيات هندسية عملية لضبط مطابقة التنفيذ مع المخطط المرفوع"]
  }`
    : '';

  const jsonSchemaInstructions = isEnglish
    ? `
Return ONLY a valid JSON object matching this structure (no text outside JSON; include ONE separate object in "findings" for EVERY independent visible defect/observation: DEF-01, DEF-02, DEF-03, ...):
{
  "summary": {
    "title": "Accurate inspection title describing the actual visible subject",
    "elementCategory": "Actual elements and discipline observed in the photo",
    "constructionStage": "Actual execution or service stage visible in the photo",
    "complianceScore": "<integer 0-100 = max(0, 100 - sum of all finding impactPoints)>",
    "overallStatus": "Compliant & Approved | Compliant with Minor Remarks | Approved with Corrective Remarks | Rejected - Immediate Stop & Rectification Required",
    "criticalDefectsCount": "<exact count of critical findings>",
    "mediumDefectsCount": "<exact count of medium findings>",
    "minorDefectsCount": "<exact count of minor findings>",
    "executiveSummary": "Comprehensive, objective executive assessment"
  },
  "fieldInspectionBrief": {
    "pathGeometryType": "Straight Path | Curved Path / Geometric Arc | Junction Angle | N/A",
    "executionAndComplianceNotes": ["Factual observations covering visible components and compliant execution aspects"],
    "violationsNeedingRectification": ["Every confirmed defect, non-conformance, unfinished work, or drawing deviation listed individually"],
    "pointsNeedingOnSiteVerification": ["Items that require on-site measurement"],
    "blueprintComparisonSummary": "${hasBlueprint ? 'Clear structured summary of what matched, deviated, or remained incomplete' : 'No engineering drawing attached'}"
  },
  "detectedElements": [
    { "name": "Each distinct visible component/element", "dimensionsEstimated": "Clearly visible characteristic or Requires field verification", "condition": "Observed visual condition" }
  ],
  "findings": [
    {
      "id": "DEF-01",
      "title": "Specific title for this individual visible defect or observation",
      "severity": "critical | medium | minor | compliant",
      "impactPoints": "<integer: compliant=0, minor=2..9, medium=10..22, critical=23..45>",
      "verificationStatus": "confirmed_defect | matches_blueprint | deviates_from_blueprint | requires_field_verification | compliant_field_execution",
      "sbcCodeReference": "Applicable SBC code & clause ONLY if genuinely applicable, otherwise N/A",
      "sbcCodeTitle": "Saudi Building Code Title or Field Execution Quality Assessment",
      "clauseNumber": "Exact clause number or N/A",
      "isMandatory": false,
      "fullClauseText": "Applicable SBC requirement text (empty if N/A)",
      "highlightedClauseText": "Key governing excerpt (empty if N/A)",
      "tolerancesText": "Allowable limits if applicable",
      "reasonForCodeSelection": "Why this criterion applies",
      "measuredValue": "Observed visual condition or Requires field verification",
      "limitValue": "Required standard or SBC limit",
      "varianceText": "Clear statement of observed deviation",
      "measurementSource": "${hasBlueprint ? 'Site photograph & uploaded blueprint' : 'Direct visual inspection of site photograph'}",
      "blueprintDesignValue": "${hasBlueprint ? 'Exact legible requirement from uploaded drawing' : ''}",
      "blueprintComparisonCategory": "match | execution_variance | blueprint_code_violation | double_violation",
      "visualEvidence": "Thorough 2-4 sentence factual visual description",
      "technicalJustification": "Detailed engineering analysis of probable cause and impact",
      "rectificationPlan": {
        "method": "Specific practical corrective method",
        "materialsRequired": ["Required materials if applicable"],
        "steps": ["Sequential practical steps"]
      },
      "boundingBox": { "ymin": "<0-100>", "xmin": "<0-100>", "ymax": "<0-100>", "xmax": "<0-100>" }
    }
  ],
  "siteEngineeringRecommendations": ["Specific actionable engineering recommendations"],
  "approvalDecision": {
    "canProceed": true,
    "prerequisitesForApproval": "Specific required corrections or Proceed when compliant",
    "inspectorNote": "Clear engineering directive"
  }${blueprintSchemaBlockEn}
}`
    : `
أعد النتيجة ككائن JSON صالح فقط بدون أي نص خارج JSON (مع إنشاء عنصر مستقل داخل "findings" لكل عيب أو ملاحظة مستقلة ظاهرة في الصورة بترقيم متسلسل DEF-01, DEF-02, DEF-03... إلخ دون دمج أو اختصار):
{
  "summary": {
    "title": "عنوان دقيق للتقرير يصف موضوع الصورة الفعلية",
    "elementCategory": "العناصر الفعلية والتخصص الظاهر في الصورة",
    "constructionStage": "المرحلة التنفيذية أو التشغيلية الفعلية الظاهرة",
    "complianceScore": "<رقم صحيح 0-100 = max(0, 100 - مجموع impactPoints لجميع الملاحظات)>",
    "overallStatus": "مطابق وسليم ومعتمد | مطابق مع ملاحظات بسيطة | معتمد بتحفظات معالجة | مرفوض - يتطلب إيقاف وتصحيح فوري",
    "criticalDefectsCount": "<العدد الفعلي للعيوب الحرجة>",
    "mediumDefectsCount": "<العدد الفعلي للعيوب المتوسطة>",
    "minorDefectsCount": "<العدد الفعلي للعيوب البسيطة>",
    "executiveSummary": "ملخص تنفيذي هندسي شامل وموضوعي"
  },
  "fieldInspectionBrief": {
    "pathGeometryType": "مسار مستقيم | مسار منحني / قوس هندسي | زاوية التقاء | لا ينطبق",
    "executionAndComplianceNotes": ["ملاحظات واقعية تفصيلية تغطي العناصر المرئية وجودة التنفيذ"],
    "violationsNeedingRectification": ["إدراج كل عيب أو مخالفة أو فرق عن المخطط كبند مستقل"],
    "pointsNeedingOnSiteVerification": ["النقاط التي تتطلب قياساً أو فحصاً ميدانياً"],
    "blueprintComparisonSummary": "${hasBlueprint ? 'ملخص تفصيلي واضح لما طابق المخطط وما خالفه وما لم يكتمل تنفيذه' : 'لم يُرفق مخطط هندسي'}"
  },
  "detectedElements": [
    { "name": "كل عنصر أو مكون مميز يظهر فعلياً", "dimensionsEstimated": "الخصائص الظاهرة أو يتطلب تحققاً ميدانياً", "condition": "الحالة المرئية الفعلية" }
  ],
  "findings": [
    {
      "id": "DEF-01",
      "title": "عنوان واضح ومحدد لهذا العيب أو الملاحظة المستقلة",
      "severity": "critical | medium | minor | compliant",
      "impactPoints": "<رقم صحيح: compliant=0، minor=2..9، medium=10..22، critical=23..45>",
      "verificationStatus": "confirmed_defect | matches_blueprint | deviates_from_blueprint | requires_field_verification | compliant_field_execution",
      "sbcCodeReference": "رقم وبند كود SBC بدقة فقط عند انطباقه الفعلي، وإلا اكتب «لا ينطبق»",
      "sbcCodeTitle": "عنوان كود SBC أو تقييم جودة التنفيذ الميداني",
      "clauseNumber": "رقم البند الدقيق أو لا ينطبق",
      "isMandatory": false,
      "fullClauseText": "نص البند عند انطباقه الفعلي فقط",
      "highlightedClauseText": "الجزء المعني عند انطباقه فقط",
      "tolerancesText": "حدود التفاوت المطبقة إن وُجدت",
      "reasonForCodeSelection": "سبب انطباق هذا المعيار الهندسي أو بند الكود",
      "measuredValue": "الحالة أو الامتداد المرئي أو يتطلب تحققاً ميدانياً",
      "limitValue": "المعيار الهندسي المطلوب أو مواصفة المخطط أو حد الكود",
      "varianceText": "وصف واضح لمقدار التفاوت المرصود",
      "measurementSource": "${hasBlueprint ? 'صورة الموقع والمخطط المرفوع' : 'المعاينة البصرية المباشرة لصورة الموقع'}",
      "blueprintDesignValue": "${hasBlueprint ? 'المواصفة المقروءة بالمخطط المرفوع أو يتطلب تحققاً ميدانياً' : ''}",
      "blueprintComparisonCategory": "match | execution_variance | blueprint_code_violation | double_violation",
      "visualEvidence": "وصف بصري تفصيلي (2 إلى 4 جمل)",
      "technicalJustification": "تحليل هندسي مفصّل للسبب الفني والأثر ومستوى الخطورة",
      "rectificationPlan": {
        "method": "طريقة المعالجة الهندسية العملية المناسبة لهذا العيب تحديداً",
        "materialsRequired": ["المواد المناسبة إن لزمت"],
        "steps": ["خطوات عملية متسلسلة للمعالجة والتحقق"]
      },
      "boundingBox": { "ymin": "<0-100>", "xmin": "<0-100>", "ymax": "<0-100>", "xmax": "<0-100>" }
    }
  ],
  "siteEngineeringRecommendations": ["توصيات هندسية عملية مبنية على جميع العيوب المستخرجة"],
  "approvalDecision": {
    "canProceed": true,
    "prerequisitesForApproval": "المتطلبات والإصلاحات اللازمة إن وُجدت",
    "inspectorNote": "توجيه هندسي واضح لمهندس الموقع"
  }${blueprintSchemaBlockAr}
}`;

  const geminiParts: Array<Record<string, any>> = [];
  if (blueprintMedia) {
    geminiParts.push({
      text: isEnglish
        ? `[Image 1 — Attached Approved Blueprint for Comparison: ${blueprintTitle || 'Approved Blueprint'}]`
        : `[الصورة 1 — المخطط الهندسي المرفق للمقارنة: ${blueprintTitle || 'مخطط معتمد'}]`,
    });
    geminiParts.push({
      inlineData: {
        mimeType: blueprintMedia.mimeType,
        data: blueprintMedia.data,
      },
    });
    geminiParts.push({
      text: isEnglish
        ? '[Image 2 — Actual Field Site Photograph to Inspect & Compare Against Blueprint Above]'
        : '[الصورة 2 — صورة الموقع الهندسي الميدانية الفعلية للفحص الشامل والمقارنة مع المخطط أعلاه]',
    });
  } else {
    geminiParts.push({
      text: isEnglish
        ? '[Actual Field Site Photograph — Inspect All Visible Elements & Details Thoroughly]'
        : '[صورة الموقع الهندسي الميدانية الفعلية — افحص جميع العناصر والتفاصيل الظاهرة بشمولية ودقة]',
    });
  }
  geminiParts.push({
    inlineData: {
      mimeType: siteMedia.mimeType,
      data: siteMedia.data,
    },
  });
  geminiParts.push({
    text: `${userPrompt}\n${jsonSchemaInstructions}`,
  });

  const geminiRes = await callGeminiDirect({
    systemInstruction: systemPrompt,
    parts: geminiParts,
    jsonMode: true,
    timeoutMs: 90000,
    language,
    thinkingLevel: ThinkingLevel.MEDIUM,
  });

  const parsedRaw = parseStrictJsonResponse(geminiRes.text);
  const normalized = normalizeInspectionPayload(parsedRaw, hasBlueprint, isEnglish);

  return {
    ...normalized,
    aiProviderInfo: {
      providerUsed: 'gemini',
      modelUsed: geminiRes.model,
      usedFallbackModel: geminiRes.usedFallback,
      isDemoFallback: false,
    },
    isDemoFallback: false,
  };
}

/**
 * 2. Direct Browser Blueprint-to-Site Comparison
 */
export async function compareBlueprintDirect(params: {
  siteImageBase64: string;
  siteImageMimeType?: string;
  blueprintBase64: string;
  blueprintMimeType?: string;
  blueprintTitle?: string;
  elementType?: string;
  sbcCode?: string;
  language?: 'ar' | 'en';
}): Promise<BlueprintComparisonResult> {
  const language = params.language || 'ar';
  const isEnglish = language === 'en';
  const blueprintTitle =
    params.blueprintTitle ||
    (isEnglish ? 'Approved Execution Blueprint' : 'مخطط التسليح التنفيذي المعتمد');
  const elementType = params.elementType || 'general';

  const blueprintMedia = extractMediaPayload(
    params.blueprintBase64,
    params.blueprintMimeType || 'image/jpeg',
    isEnglish ? 'approved blueprint' : 'ملف المخطط المعتمد'
  );
  const siteMedia = extractMediaPayload(
    params.siteImageBase64,
    params.siteImageMimeType || 'image/jpeg',
    isEnglish ? 'field site photo' : 'صورة الموقع الميدانية'
  );

  const strictRules = getStrictFieldInspectionRules(isEnglish, true);
  const systemPrompt = isEnglish
    ? `${strictRules}

You are Chief Engineering & As-Built Verification Officer comparing ANY uploaded engineering blueprint/drawing (Image or PDF) against a real site photograph.
Your Golden Rule: The Uploaded Drawing (Attachment 1) is the PRIMARY design reference, and the Field Site Photo (Attachment 2) is the As-Built execution compared against it.

MANDATORY FULL DRAWING-TO-SITE COMPARISON RULES:
- Write ALL text fields, tables, and notes strictly in clear, thorough Engineering English.
- Read ALL legible details inside Attachment 1 regardless of discipline (dimensions, levels/elevations, materials, layers, sections, schedules, callouts, and technical notes) and compare EVERY legible item against Attachment 2.
- Record EVERY matched item, EVERY deviation/contradiction, EVERY missing/incomplete item, and EVERY independent visible site defect in its OWN separate entry.
- Mark unclear items explicitly as "Requires field verification".
- Calculate overallMatchScore dynamically from ALL observed matches, deviations, incomplete items, and field defects.`
    : `${strictRules}

أنت كبير مهندسي التدقيق الهندسي ومطابقة المخططات المعتمدة، تقوم بقراءة أي مخطط هندسي مرفوع (صورة أو PDF) ومقارنته بصورة الموقع الميدانية بدقة وشمولية كاملة.
قاعدتك الذهبية: المخطط المرفوع (المرفق الأول) هو «المرجع التصميمي الأساسي»، وصورة الموقع الميدانية (المرفق الثاني) هي «التنفيذ الفعلي المقارَن به».

قواعد المقارنة الكاملة غير المقيّدة مع المخطط:
- اكتب جميع النصوص والجداول والملاحظات بلغة عربية هندسية دقيقة ومفصّلة.
- اقرأ كافة التفاصيل المقروءة داخل المرفق الأول مهما كان تخصصه (الأبعاد، المناسيب، المواد، الطبقات، القطاعات، الجداول، والملاحظات الفنية المكتوبة)، وقارن كل تفصيل مقروء مع ما يظهر في المرفق الثاني.
- سجّل كل بند مطابق للمخطط، وكل مخالفة أو انحراف عن المخطط، وكل عنصر لم يكتمل تنفيذه مقارنةً بالمخطط، وكل عيب ميداني مستقل ظاهر في الصورة في صف مستقل خاص به.
- اكتب صراحةً «يتطلب تحققاً ميدانياً» لكل تفصيل غير واضح وأدرجه في pointsNeedingOnSiteVerification.
- احسب overallMatchScore ديناميكياً من مجموع التطابقات والفروقات والأعمال غير المكتملة والعيوب الفعلية المرصودة.`;

  const comparisonJsonShape = isEnglish
    ? `
Return ONLY a valid JSON object matching this exact schema (create one separate row in "discrepancies" for EVERY compared detail/item: VAR-01, VAR-02, VAR-03, ...):
{
  "overallMatchScore": "<integer 0-100 calculated dynamically>",
  "asBuiltVsDesignDecision": "matching | minor_deviation | major_discrepancy",
  "fieldInspectionBrief": {
    "pathGeometryType": "Straight Path | Curved Path / Geometric Arc | Junction Angle | N/A",
    "executionAndComplianceNotes": ["Every detail that matches the uploaded drawing"],
    "violationsNeedingRectification": ["Every distinct deviation, contradiction, incomplete item, or visible field defect"],
    "pointsNeedingOnSiteVerification": ["Items requiring measurement or 'Requires field verification'"],
    "blueprintComparisonSummary": "Comprehensive summary of matched, deviated, and incomplete items"
  },
  "extractedBlueprintSpecs": {
    "sheetTitleOrCode": "Legible sheet title/code or Requires field verification",
    "elementSectionDimensions": "Legible dimensions/levels or Requires field verification",
    "longitudinalRebarSpec": "Legible primary specs or N/A",
    "stirrupSpecAndSpacing": "Legible spacing/layers or N/A",
    "specifiedConcreteCover": "Legible cover/thickness or N/A",
    "lapSpliceOrHookSpec": "Legible anchorage/joint specs or N/A",
    "concreteGradeOrFck": "Legible material grades or N/A",
    "sbcCodeBasis": "Applicable SBC basis or N/A",
    "keyBlueprintNotes": ["All legible technical notes from the uploaded drawing"]
  },
  "summaryAnalysis": "Comprehensive objective comparison",
  "discrepancies": [
    {
      "id": "VAR-01",
      "item": "Compared Drawing Detail or Field Defect",
      "designSpec": "Legible drawing specification or Requires field verification",
      "asBuiltSpec": "Observed site execution",
      "variancePercent": 0,
      "status": "match | execution_variance | blueprint_code_violation | double_violation | variance | deviation",
      "sbcClause": "Applicable SBC Clause or N/A",
      "measurementSource": "Uploaded Blueprint & Site Photo",
      "note": "Detailed visual-evidence engineering note"
    }
  ],
  "recommendations": ["Practical engineering recommendations"]
}`
    : `
أعد النتيجة ككائن JSON صالح فقط بدون أي نص خارج JSON وفق الهيكل التالي (مع إنشاء صف مستقل داخل "discrepancies" لكل تفصيل مقارن أو عيب مستقل بترقيم VAR-01, VAR-02, VAR-03... إلخ):
{
  "overallMatchScore": "<رقم صحيح 0-100 محسوب ديناميكياً>",
  "asBuiltVsDesignDecision": "matching | minor_deviation | major_discrepancy",
  "fieldInspectionBrief": {
    "pathGeometryType": "مسار مستقيم | مسار منحني / قوس هندسي | زاوية التقاء | لا ينطبق",
    "executionAndComplianceNotes": ["كل تفصيل طابق المخطط المرفوع وملاحظات جودة التنفيذ"],
    "violationsNeedingRectification": ["كل مخالفة أو فرق عن المخطط أو عمل غير مكتمل أو عيب ميداني ظاهر"],
    "pointsNeedingOnSiteVerification": ["نقاط تتطلب قياساً أو تأكيداً إضافياً مع عبارة «يتطلب تحققاً ميدانياً»"],
    "blueprintComparisonSummary": "خلاصة تفصيلية توضح ما طابق المخطط وما خالفه وما لم يكتمل تنفيذه"
  },
  "extractedBlueprintSpecs": {
    "sheetTitleOrCode": "عنوان أو رمز اللوحة المقروء بالمخطط أو يتطلب تحققاً ميدانياً",
    "elementSectionDimensions": "الأبعاد والمناسيب والقطاعات المقروءة أو يتطلب تحققاً ميدانياً",
    "longitudinalRebarSpec": "المواصفات الإنشائية أو المواد الأساسية أو لا ينطبق",
    "stirrupSpecAndSpacing": "تفاصيل التباعد أو الطبقات أو الوصلات أو لا ينطبق",
    "specifiedConcreteCover": "السماكات أو الغطاء أو التشطيبات أو لا ينطبق",
    "lapSpliceOrHookSpec": "تفاصيل التثبيت أو الربط أو لا ينطبق",
    "concreteGradeOrFck": "رتب أو خصائص المواد أو لا ينطبق",
    "sbcCodeBasis": "مرجع كود البناء السعودي SBC أو لا ينطبق",
    "keyBlueprintNotes": ["كافة الملاحظات الفنية والأبعاد والمناسيب والمواد المقروءة من المخطط المرفوع"]
  },
  "summaryAnalysis": "الخلاصة الهندسية الشاملة",
  "discrepancies": [
    {
      "id": "VAR-01",
      "item": "التفصيل أو البُعد أو المنسوب أو المادة المقارنة أو العيب المستقل",
      "designSpec": "المواصفة المقروءة بالمخطط أو يتطلب تحققاً ميدانياً",
      "asBuiltSpec": "الوصف الدقيق للمنفذ في صورة الموقع",
      "variancePercent": 0,
      "status": "match | execution_variance | blueprint_code_violation | double_violation | variance | deviation",
      "sbcClause": "بند كود البناء السعودي SBC عند انطباقه أو لا ينطبق",
      "measurementSource": "المخطط المرفوع وصورة الموقع",
      "note": "ملاحظة هندسية مفصّلة"
    }
  ],
  "recommendations": ["توصيات هندسية عملية ومفصّلة لمهندس الموقع"]
}`;

  const comparisonPromptText = isEnglish
    ? `Inspect both attachments exhaustively from edge to edge without restricting yourself to any predefined category or merging distinct items. Read all legible details inside Attachment 1 (Blueprint) and compare every one of them against Attachment 2 (Site Photo), recording every match, every deviation, every incomplete item, and every independent visible field defect separately, marking illegible details as "Requires field verification", and computing overallMatchScore dynamically.\n${comparisonJsonShape}`
    : `افحص المرفقين معاً بشمولية ودقة كاملة دون حصر التحليل في فئة محددة مسبقاً ودون دمج الفروقات أو العيوب. اقرأ جميع التفاصيل المقروءة داخل المخطط (المرفق الأول) وقارنها تفصيلياً بصورة الموقع (المرفق الثاني)، وسجّل كل بند مطابق وكل مخالفة وكل عمل غير مكتمل وكل عيب ميداني مستقل في صف مستقل، واذكر «يتطلب تحققاً ميدانياً» لكل تفصيل غير واضح، واحسب overallMatchScore ديناميكياً من النتائج الفعلية.\n${comparisonJsonShape}`;

  const geminiRes = await callGeminiDirect({
    systemInstruction: systemPrompt,
    parts: [
      {
        text: isEnglish
          ? `[Image 1 — Approved Engineering Blueprint (Primary Reference)]: Sheet Title: ${blueprintTitle}${
              elementType && elementType !== 'general'
                ? ` (Optional context hint only — do NOT limit inspection to this: ${elementType})`
                : ''
            }`
          : `[الصورة 1 — المخطط الهندسي المعتمد (المرجع الأساسي)]: عنوان اللوحة: ${blueprintTitle}${
              elementType && elementType !== 'general'
                ? ` (سياق اختياري فقط — لا تحصر الفحص فيه: ${elementType})`
                : ''
            }`,
      },
      { inlineData: { mimeType: blueprintMedia.mimeType, data: blueprintMedia.data } },
      {
        text: isEnglish
          ? '[Image 2 — Field Site Photograph (Actual As-Built Execution — Inspect Thoroughly)]'
          : '[الصورة 2 — صورة الموقع الميدانية (التنفيذ الفعلي المقارن به — افحصها بشمولية ودقة)]',
      },
      { inlineData: { mimeType: siteMedia.mimeType, data: siteMedia.data } },
      { text: comparisonPromptText },
    ],
    jsonMode: true,
    timeoutMs: 90000,
    language,
    thinkingLevel: ThinkingLevel.MEDIUM,
  });

  const parsed = parseStrictJsonResponse(geminiRes.text);
  if (!parsed.fieldInspectionBrief) {
    parsed.fieldInspectionBrief = {
      executionAndComplianceNotes: [],
      violationsNeedingRectification: [],
      pointsNeedingOnSiteVerification: [
        isEnglish
          ? 'Requires field verification and on-site measurement.'
          : 'يتطلب تحققاً ميدانياً وتأكيد القياسات في الموقع.',
      ],
      blueprintComparisonSummary: parsed.summaryAnalysis || '',
      hasAttachedBlueprint: true,
    };
  } else {
    parsed.fieldInspectionBrief.hasAttachedBlueprint = true;
  }
  if (!Array.isArray(parsed.discrepancies)) parsed.discrepancies = [];
  if (!Array.isArray(parsed.recommendations)) parsed.recommendations = [];

  const discrepancies = parsed.discrepancies as Array<any>;
  const nonMatchItems = discrepancies.filter((d) => d && d.status && d.status !== 'match');
  let computedScore =
    typeof parsed.overallMatchScore === 'number' && Number.isFinite(parsed.overallMatchScore)
      ? Math.max(0, Math.min(100, Math.round(parsed.overallMatchScore)))
      : null;

  if (computedScore === null) {
    if (nonMatchItems.length === 0) {
      computedScore = 100;
    } else {
      const deduction = nonMatchItems.reduce((sum, item) => {
        const st = String(item.status || '').toLowerCase();
        if (st === 'double_violation' || st === 'blueprint_code_violation') return sum + 22;
        if (st === 'deviation') return sum + 15;
        return sum + 8;
      }, 0);
      computedScore = Math.max(0, Math.min(100, 100 - deduction));
    }
  }

  return {
    ...parsed,
    overallMatchScore: computedScore,
    blueprintImageUrl: params.blueprintBase64,
    blueprintTitle,
    aiProviderInfo: {
      providerUsed: 'gemini',
      modelUsed: geminiRes.model,
      usedFallbackModel: geminiRes.usedFallback,
      isDemoFallback: false,
    },
    isDemoFallback: false,
  };
}

/**
 * 3. Direct Browser Blueprint Reading & Classification (+ BOQ Extraction)
 */
export async function classifyBlueprintDirect(params: {
  blueprintBase64: string;
  fileName?: string;
  customHint?: string;
  language?: 'ar' | 'en';
}): Promise<BlueprintClassificationResult> {
  const language = params.language || 'ar';
  const isEnglish = language === 'en';
  const fileName = params.fileName || '';
  const customHint = params.customHint || '';

  const fallbackMime = fileName.toLowerCase().endsWith('.pdf')
    ? 'application/pdf'
    : fileName.toLowerCase().endsWith('.png')
    ? 'image/png'
    : fileName.toLowerCase().endsWith('.webp')
    ? 'image/webp'
    : 'image/jpeg';

  const blueprintMedia = extractMediaPayload(
    params.blueprintBase64,
    fallbackMime,
    isEnglish ? 'blueprint file' : 'ملف المخطط'
  );

  const prompt = isEnglish
    ? `You are Chief Engineering Blueprint Classification & Quantity Takeoff Consultant under the Saudi Building Code (SBC).
Examine this uploaded blueprint accurately without speculation:
1. Blueprint category/type (e.g., Sidewalk & Curbstone Plan, Electrical Lighting Plan, Water & Manholes Plan, Roads Plan, Structural Reinforcement Plan, Architectural Plan).
2. Suggest a clear, professional sheet name in English.
3. Extract sheet code/number if clearly legible (e.g., C-102, E-201, W-301, S-04, R-101).
4. Determine the governing Saudi Building Code reference (e.g., SBC 401 for roads/sidewalks, SBC 1001/401 for electrical, SBC 701 for water/sewer, SBC 304 for concrete/rebar).
5. List key clearly legible elements and specifications.
6. Provide a concise 2-line engineering summary in English.
7. Extract the Bill of Quantities (BOQ) legible on the sheet, or relevant engineering items tied to the visible elements.

Uploaded filename: "${fileName}". Extra notes: "${customHint}".

Return ONLY valid JSON matching this structure:
{
  "suggestedName": "Clear suggested blueprint title in English",
  "blueprintType": "sidewalks | electrical | water_sewage | roads | structural | architectural | mep | other",
  "blueprintTypeLabel": "English category label e.g. Sidewalks & Curbstones Plan",
  "sheetCode": "Sheet code or number",
  "sbcCodeBasis": "Saudi Building Code reference",
  "confidence": 92,
  "detectedElements": ["Element 1", "Element 2"],
  "summary": "Concise English reading summary of the blueprint",
  "billOfQuantities": [
    {
      "id": "boq-1",
      "itemNumber": "1.1",
      "description": "Detailed engineering BOQ item description",
      "unit": "Unit e.g. m, m2, m3, No., Ton",
      "quantity": 10,
      "unitPrice": 100,
      "totalPrice": 1000,
      "sbcCode": "SBC 401",
      "notes": "Execution notes"
    }
  ]
}`
    : `أنت كبير مهندسي التصنيف وحصر الكميات للمخططات الهندسية المعتمدة وفق كود البناء السعودي.
مهمتك فحص وقراءة هذا المخطط المرفوع وتحديد بياناته بدقة عالية دون تخمين:
1. نوع وتصنيف المخطط (مثل: مخطط أرصفة، مخطط كهرباء، مخطط مياه ومناهل، مخطط طرق، مخطط تسليح إنشائي، مخطط معماري).
2. اقتراح اسم رسمي احترافي وواضح للوحة.
3. رمز أو رقم اللوحة إن وجد ومقروء في المخطط (مثل C-102, E-201, W-301, S-04, R-101).
4. مرجع كود البناء السعودي المناسب (مثل: SBC 401 للأرصفة والطرق، SBC 1001/401 للكهرباء، SBC 701 للمياه والمناهل، SBC 304 للتسليح والخرسانة).
5. قائمة بالعناصر والمواصفات الرئيسية المقروءة من المخطط.
6. ملخص هندسي دقيق من سطرين باللغة العربية حصراً.
7. استخراج جدول الكميات (Bill of Quantities / BOQ) المقروء من المخطط إن توفر، أو البنود التقديرية المرتبطة بالعناصر الظاهرة فقط.

اسم الملف المقترح من المستخدم: "${fileName}". ملاحظات إضافية: "${customHint}".

أعد النتيجة ككائن JSON صالح فقط بدون أي نص خارج JSON بالهيكل التالي:
{
  "suggestedName": "الاسم المقترح والواضح للمخطط باللغة العربية",
  "blueprintType": "sidewalks | electrical | water_sewage | roads | structural | architectural | mep | other",
  "blueprintTypeLabel": "المسمى باللغة العربية مثل: مخطط أرصفة، مخطط كهرباء",
  "sheetCode": "رقم أو رمز اللوحة",
  "sbcCodeBasis": "مرجع كود البناء السعودي",
  "confidence": 92,
  "detectedElements": ["عنصر 1", "عنصر 2"],
  "summary": "ملخص قراءة المخطط باللغة العربية",
  "billOfQuantities": [
    {
      "id": "boq-1",
      "itemNumber": "1.1",
      "description": "وصف البند الهندسي التفصيلي",
      "unit": "وحدة القياس مثل م.ط، م²، م³، عدد، طن",
      "quantity": 10,
      "unitPrice": 100,
      "totalPrice": 1000,
      "sbcCode": "SBC 401",
      "notes": "ملاحظات التنفيذ"
    }
  ]
}`;

  const geminiRes = await callGeminiDirect({
    parts: [
      { text: prompt },
      { inlineData: { mimeType: blueprintMedia.mimeType, data: blueprintMedia.data } },
    ],
    jsonMode: true,
    timeoutMs: 55000,
    language,
  });

  const parsed = parseStrictJsonResponse(geminiRes.text);
  if (
    !parsed.billOfQuantities ||
    !Array.isArray(parsed.billOfQuantities) ||
    parsed.billOfQuantities.length === 0
  ) {
    parsed.billOfQuantities = getDefaultBOQ(parsed.blueprintType, isEnglish);
  }
  return parsed as BlueprintClassificationResult;
}

/**
 * 4. Direct Browser Saudi Building Code (SBC) Search
 */
export async function searchSbcDirect(params: {
  query: string;
  category?: string;
  language?: 'ar' | 'en';
}): Promise<{ answer: string; modelUsed?: string }> {
  const language = params.language || 'ar';
  const isEnglish = language === 'en';
  const query = (params.query || '').trim();
  if (!query) {
    throw new GeminiClientError(
      isEnglish
        ? 'Please enter an engineering question or clause number to search the Saudi Building Code.'
        : 'يرجى إدخال سؤال أو رقم بند للبحث في كود البناء السعودي.',
      'bad_response',
      400
    );
  }

  const prompt = isEnglish
    ? `You are the official Saudi Building Code (SBC) digital engineering reference.
Answer accurately in English citing exact chapter and clause numbers (such as SBC 201, SBC 304, SBC 801, SBC 601, SBC 1101).

Engineer's Question: ${query}
Selected Category: ${params.category || 'all'}

Structure your answer clearly:
1. Applicable Saudi Building Code (SBC) clauses.
2. Engineering conditions and allowable limits (minimum/maximum values, ratios, tolerances, acceptance/rejection criteria).
3. Engineering rationale and safety purpose.
4. Field verification and site inspection procedures.`
    : `أنت المرجع الاستشاري الرقمي الرسمي للكود السعودي للبناء (Saudi Building Code - SBC).
أجب باللغة العربية بدقة وموثوقية بالغة مع ذكر أرقام الأبواب والبنود الدقيقة (مثل SBC 201, SBC 304, SBC 801, SBC 601, SBC 1101).

سؤال المهندس: ${query}
التصنيف المحدد: ${params.category || 'all'}

نسق إجابتك بوضوح وتتضمن:
1. البند أو البنود النظامية في الكود السعودي للبناء.
2. الشروط الهندسية والحدود المسموحة (القيم الدنيا والقصوى، النسب، المسافات، معايير القبول والرفض).
3. الحكمة الهندسية ومبرر السلامة.
4. إجراءات التحقق والاستلام والتفتيش الحقلي في الموقع.`;

  const geminiRes = await callGeminiDirect({
    parts: [{ text: prompt }],
    jsonMode: false,
    timeoutMs: 40000,
    language,
  });

  return {
    answer: geminiRes.text.trim(),
    modelUsed: geminiRes.model,
  };
}

/**
 * 5. Direct Browser Image-to-Text (OCR & Engineering Tables)
 */
export async function extractImageToTextDirect(params: {
  imageBase64: string;
  mimeType?: string;
  extractionType?: string;
  language?: 'ar' | 'en';
}): Promise<{
  documentTitle: string;
  documentType: string;
  rawText: string;
  tables: Array<{ title: string; headers: string[]; rows: string[][] }>;
  fieldNotes: string[];
  sbcCodesDetected: string[];
  summary: string;
}> {
  const language = params.language || 'ar';
  const isEn = language === 'en';
  const media = extractMediaPayload(
    params.imageBase64,
    params.mimeType || 'image/jpeg',
    isEn ? 'attached image' : 'الصورة المرفقة'
  );
  const extractionType = params.extractionType || 'all';

  const prompt = isEn
    ? `You are a Senior Site Engineer specialized in transcribing engineering photos, schedules, and field documents under Saudi Building Code (SBC) standards.
Extract all printed or handwritten text, schedules, and notes visible in this image with strict accuracy and ZERO guessing:

1. Extract engineering schedules (e.g., Rebar Bending Schedules BBS, Column/Beam schedules, Concrete batching tickets, Cube crushing test results, Inspection request tags).
2. Extract field notes (e.g., Consultant instructions, Site inspection cards, Safety signage, dates, item codes).
3. Extract exact numeric values and units (bar diameters mm, stress MPa, dimensions, mix ratios, temperatures).
Extraction Mode: ${extractionType}
Write summary, tableName, headers, fieldNotes, technicalData, and suggestedReportNote in English (preserve rawText verbatim if printed in another language or bilingual).

Return ONLY valid JSON matching this structure:
{
  "summary": "Executive summary of extracted image contents",
  "rawText": "Complete extracted text in natural reading order",
  "tables": [
    {
      "tableName": "Schedule / Table Name",
      "headers": ["Column 1", "Column 2"],
      "rows": [["Value 1", "Value 2"]],
      "markdownTable": "| Column 1 | Column 2 |\\n|---|---|\\n| Value 1 | Value 2 |"
    }
  ],
  "fieldNotes": ["Note 1"],
  "technicalData": {
    "dimensionsOrDiameters": ["Legible dimensions or bar diameters"],
    "specifications": ["Legible technical specifications"],
    "datesAndNumbers": ["Dates or reference numbers"]
  },
  "suggestedReportNote": "Formal engineering paragraph ready for the Site Inspection Report"
}`
    : `أنت مهندس موقع خبير في قراءة وتحليل وتفريغ الصور والوثائق الهندسية والمخططات الميدانية وفق المعايير السعودية.
مهمتك استخراج وقراءة جميع النصوص والجداول والملاحظات المكتوبة أو المطبوعة في هذه الصورة بدقة فائقة دون تخمين أي أرقام غير واضحة:

1. تفريغ الجداول (مثل: جدول تفريد حديد التسليح BBS، جدول مقاطع الأعمدة والكمرات، جدول مواصفات الخرسانة، تذكرة خلطة خرسانية، نتائج اختبارات كسر المكعبات، بطاقات استلام الأعمال).
2. تفريغ الملاحظات الميدانية (مثل: ملاحظات المهندس المشرف، توجيهات الاستشاري، بطاقات فحص الموقع، لوحات السلامة، التواريخ، وأرقام البنود).
3. استخراج القيم الرقمية والوحدات بدقة (أقطار الأسياخ مم، الإجهادات MPa، الأبعاد، نسب الخلط، درجات الحرارة).
نوع الاستخراج المطلوب: ${extractionType}

أعد النتيجة ككائن JSON صالح فقط بدون أي نص خارج JSON بالهيكل التالي:
{
  "summary": "ملخص تنفيذي للمحتوى المقروء في الصورة",
  "rawText": "النص الكامل المستخرج كما هو بترتيب القراءة الطبيعي",
  "tables": [
    {
      "tableName": "اسم الجدول",
      "headers": ["عمود 1", "عمود 2"],
      "rows": [["قيمة 1", "قيمة 2"]],
      "markdownTable": "| عمود 1 | عمود 2 |\\n|---|---|\\n| قيمة 1 | قيمة 2 |"
    }
  ],
  "fieldNotes": ["ملاحظة 1"],
  "technicalData": {
    "dimensionsOrDiameters": ["أبعاد أو أقطار مقروءة"],
    "specifications": ["مواصفات فنية مقروءة"],
    "datesAndNumbers": ["تواريخ أو أرقام مرجعية"]
  },
  "suggestedReportNote": "صياغة هندسية رسمية جاهزة للإدراج في محضر التقرير"
}`;

  const geminiRes = await callGeminiDirect({
    parts: [
      { text: prompt },
      { inlineData: { mimeType: media.mimeType, data: media.data } },
    ],
    jsonMode: true,
    timeoutMs: 55000,
    language,
  });

  const res = parseStrictJsonResponse(geminiRes.text);
  const tables = Array.isArray(res?.tables)
    ? res.tables.map((t: any, idx: number) => ({
        title: String(
          t?.tableName || t?.title || (isEn ? `Table #${idx + 1}` : `جدول رقم ${idx + 1}`)
        ),
        headers: Array.isArray(t?.headers) ? t.headers.map(String) : [],
        rows: Array.isArray(t?.rows)
          ? t.rows.map((r: any) => (Array.isArray(r) ? r.map(String) : [String(r)]))
          : [],
      }))
    : [];

  const specs = Array.isArray(res?.sbcCodesDetected)
    ? res.sbcCodesDetected.map(String)
    : Array.isArray(res?.technicalData?.specifications)
    ? res.technicalData.specifications.map(String)
    : [];

  return {
    documentTitle: String(
      res?.documentTitle || res?.summary || (isEn ? 'Extracted Document' : 'وثيقة هندسية مستخرجة')
    ),
    documentType: String(
      res?.documentType || (isEn ? 'Engineering Document' : 'مستند هندسي')
    ),
    rawText: String(res?.rawText || ''),
    tables,
    fieldNotes: Array.isArray(res?.fieldNotes) ? res.fieldNotes.map(String) : [],
    sbcCodesDetected: specs,
    summary: String(res?.summary || res?.suggestedReportNote || ''),
  };
}

/**
 * 6. Direct Browser Smart Engineering Assistant
 */
export async function askEngineeringAssistantDirect(params: {
  query: string;
  conversationHistory?: Array<{ role: string; content: string }>;
  projectContext?: { projectName?: string; element?: string; location?: string };
  siteImageBase64?: string;
  siteImageMimeType?: string;
  blueprintImageBase64?: string;
  blueprintImageMimeType?: string;
  language?: 'ar' | 'en';
}): Promise<{ answer: string; modelUsed?: string }> {
  const language = params.language || 'ar';
  const isEnglish = language === 'en';
  const hasSiteImage = Boolean(
    params.siteImageBase64 &&
      typeof params.siteImageBase64 === 'string' &&
      params.siteImageBase64.trim().length > 50
  );
  const hasBlueprintImage = Boolean(
    params.blueprintImageBase64 &&
      typeof params.blueprintImageBase64 === 'string' &&
      params.blueprintImageBase64.trim().length > 50
  );
  const trimmedQuery = (params.query || '').trim();

  if (!trimmedQuery && !hasSiteImage && !hasBlueprintImage) {
    throw new GeminiClientError(
      isEnglish
        ? 'Please enter an engineering inquiry or attach a site photograph for analysis.'
        : 'يرجى إدخال استفسار أو إرفاق صورة موقع للتحليل.',
      'bad_response',
      400
    );
  }

  const strictRules = getStrictFieldInspectionRules(isEnglish, hasBlueprintImage);
  const systemPrompt =
    hasSiteImage || hasBlueprintImage
      ? isEnglish
        ? `${strictRules}

When replying in English, structure your comprehensive findings clearly without omitting or summarizing away any visible defect:
**• Observed Elements & Geometry:**
- (Describe all visible elements and geometry objectively; mark path geometry as N/A when not applicable)

**• Execution & Compliance Notes (Matches with Drawing if Attached):**
- (Objective bullet points tied strictly to visible evidence; explicitly list every item matching the uploaded drawing if one is attached)

**• All Independent Defects, Deviations & Incomplete Items:**
- (List EVERY distinct visible defect, non-conformance, unfinished work, or drawing contradiction separately — NEVER merge multiple defects into one item — with realistic severity and applicable SBC clause ONLY when genuinely relevant)

**• Points Requiring Field Verification or Measurement:**
- (Any detail where camera angle or resolution is insufficient, explicitly stating: "Requires field verification")`
        : `${strictRules}

عند الرد باللغة العربية نظّم نتائج التحليل الشامل بوضوح دون اختصار أو دمج للعيوب:
**• العناصر الظاهرة والهندسة الشكلية:**
- (صف جميع العناصر المرئية بواقعية؛ واجعل تصنيف المسار «لا ينطبق» إذا لم ينطبق على موضوع الصورة)

**• ملاحظات التنفيذ والمطابقة (وما طابق المخطط إن وُجد):**
- (نقاط موضوعية مرتبطة بدليل بصري فعلي، مع بيان ما طابق تفاصيل المخطط المرفق عند وجوده)

**• جميع العيوب والمخالفات والأعمال غير المكتملة المستقلة:**
- (اسرد كل عيب أو مخالفة أو خلل أو عمل غير مكتمل أو تعارض مع المخطط في نقطة مستقلة منفصلة دون دمج، مع تحديد الخطورة بواقعية وذكر بند كود SBC فقط عند انطباقه الفعلي)

**• نقاط تتطلب تحققاً ميدانياً أو قياساً إضافياً:**
- (أي تفصيل لا تكفي زاوية التصوير أو الوضوح للحكم الجازم عليه مع ذكر عبارة: «يتطلب تحققاً ميدانياً»)`
      : isEnglish
      ? `You are the "Smart Engineering Assistant for the Engineering Site Monitor Platform" — a field engineering inspection specialist certified in:
1. Saudi Building Code (SBC): Official mandatory reference in KSA (SBC 304, SBC 302, SBC 201, SBC 401, SBC 801, SBC 1101).
2. ACI 318, ACI 301, ASTM, AISC as comparative standards while SBC remains the governing code.
3. Field Accuracy Rules: Never speculate on unseen details; if visual inspection is requested without a clear image, state "Needs closer visual verification".

MANDATORY RESPONSE RULES:
- Respond in concise, authoritative Civil/Structural Engineering English.
- Cite explicit SBC clause numbers with quantitative limits and tolerances.
- Conclude with a practical, actionable site recommendation.`
      : `أنت «المساعد الهندسي الذكي لمنظومة مراقب الموقع الهندسي» — مساعد فحص ومراقبة موقع هندسي ميداني وخبير معتمد في:
1. كود البناء السعودي (Saudi Building Code SBC): المرجع الرسمي والإلزامي في المملكة (SBC 304، SBC 302، SBC 201، SBC 401، SBC 801، SBC 1101).
2. الكود الأمريكي (ACI 318, ACI 301, ASTM, AISC) كمرجع فني مقارن مع بقاء كود البناء السعودي هو الحاكم نظاماً.
3. قواعد الدقة الميدانية: لا تخمّن أي تفصيل غير واضح أو غير مذكور؛ إذا طُلِب تقييم بصري لصورة غير مرفقة أو غير واضحة اذكر صراحة «يحتاج تحقق بصري أدق».

قواعد الإجابة الإلزامية:
- تحدث بلغة عربية هندسية احترافية مختصرة ومباشرة.
- اذكر رقم البند الصريح في كود البناء السعودي مع الحدود والتفاوتات بالأرقام والوحدات.
- اختم بتوصية عملية مختصرة لمهندس الموقع.`;

  const blueprintPayload = hasBlueprintImage
    ? extractMediaPayload(
        params.blueprintImageBase64!,
        params.blueprintImageMimeType || 'image/jpeg',
        isEnglish ? 'attached blueprint' : 'صورة المخطط المرفق'
      )
    : null;
  const sitePayload = hasSiteImage
    ? extractMediaPayload(
        params.siteImageBase64!,
        params.siteImageMimeType || 'image/jpeg',
        isEnglish ? 'site photo' : 'صورة الموقع'
      )
    : null;

  const projectContext = params.projectContext || {};
  const contextSnippet = projectContext.projectName
    ? isEnglish
      ? `[Project Context: ${projectContext.projectName} | Element: ${
          projectContext.element || 'General'
        } | City: ${projectContext.location || 'KSA'}]\n`
      : `[سياق المشروع: ${projectContext.projectName} | العنصر: ${
          projectContext.element || 'عام'
        } | المدينة: ${projectContext.location || 'المملكة'}]\n`
    : '';

  const finalText =
    trimmedQuery ||
    (isEnglish
      ? hasBlueprintImage && hasSiteImage
        ? 'Analyze the attached site photo and compare actual execution against the attached blueprint strictly without speculation.'
        : hasBlueprintImage
        ? 'Analyze the attached engineering blueprint and extract only clearly legible specifications without speculation.'
        : 'Analyze the attached field site photograph strictly under inspection rules without speculation.'
      : hasBlueprintImage && hasSiteImage
      ? 'حلل صورة الموقع المرفقة وقارن التنفيذ الفعلي فيها بما هو موضح في المخطط المرفق وفق القواعد المحددة دون تخمين.'
      : hasBlueprintImage
      ? 'حلل المخطط المرفق واستخرج تفاصيله الواضحة فقط دون تخمين.'
      : 'حلل صورة الموقع المرفقة وفق القواعد المحددة دون تخمين.');

  const geminiParts: Array<Record<string, any>> = [];
  if (Array.isArray(params.conversationHistory) && params.conversationHistory.length > 0) {
    const historyBlock = params.conversationHistory
      .slice(-6)
      .filter((t) => t?.role && t?.content)
      .map((t) => `${t.role === 'assistant' ? 'Assistant' : 'Engineer'}: ${String(t.content)}`)
      .join('\n');
    if (historyBlock) {
      geminiParts.push({ text: `[Conversation History]\n${historyBlock}\n` });
    }
  }
  if (blueprintPayload) {
    geminiParts.push({
      text: isEnglish
        ? '[Image 1 — Attached Approved Blueprint for Comparison]'
        : '[الصورة 1 — المخطط الهندسي المرفق للمقارنة]',
    });
    geminiParts.push({
      inlineData: {
        mimeType: blueprintPayload.mimeType,
        data: blueprintPayload.data,
      },
    });
  }
  if (sitePayload) {
    geminiParts.push({
      text: blueprintPayload
        ? isEnglish
          ? '[Image 2 — Field Site Photograph to Compare Against Blueprint Above]'
          : '[الصورة 2 — صورة الموقع الهندسي الميدانية للمقارنة مع المخطط أعلاه]'
        : isEnglish
        ? '[Field Site Photograph]'
        : '[صورة الموقع الهندسي الميدانية]',
    });
    geminiParts.push({
      inlineData: {
        mimeType: sitePayload.mimeType,
        data: sitePayload.data,
      },
    });
  }
  geminiParts.push({ text: `${contextSnippet}${finalText}` });

  const geminiRes = await callGeminiDirect({
    systemInstruction: systemPrompt,
    parts: geminiParts,
    jsonMode: false,
    timeoutMs: 60000,
    language,
  });

  return {
    answer: geminiRes.text,
    modelUsed: geminiRes.model,
  };
}

/**
 * 7. Direct Browser Engineering Voice/Field Notes Formatter
 */
export async function formatVoiceNotesDirect(params: {
  rawTranscription?: string;
  audioBase64?: string;
  mimeType?: string;
  projectContext?: { projectName?: string; element?: string };
  language?: 'ar' | 'en';
}): Promise<FormattedEngineeringNoteResponse> {
  const language = params.language || 'ar';
  const isEnglish = language === 'en';
  const sourceText = (params.rawTranscription || '').trim();
  const hasAudio = Boolean(
    params.audioBase64 &&
      typeof params.audioBase64 === 'string' &&
      params.audioBase64.trim().length > 50
  );

  if (!sourceText && !hasAudio) {
    throw new GeminiClientError(
      isEnglish
        ? 'Please enter voice note text or attach a valid audio recording.'
        : 'يرجى إدخال نص الملاحظة الصوتية أو إرفاق تسجيل صوتي صالح.',
      'bad_response',
      400
    );
  }

  const projectContext = params.projectContext || {};
  const projectHint = projectContext.projectName
    ? isEnglish
      ? `Project Context: ${projectContext.projectName}${
          projectContext.element ? ` | Element: ${projectContext.element}` : ''
        }\n`
      : `سياق المشروع: ${projectContext.projectName}${
          projectContext.element ? ` | العنصر: ${projectContext.element}` : ''
        }\n`
    : '';

  const parts: Array<Record<string, any>> = [];
  if (!sourceText && hasAudio) {
    let resolvedMime = (params.mimeType || 'audio/webm').toLowerCase();
    let cleanBase64 = params.audioBase64!.trim();
    if (cleanBase64.startsWith('data:')) {
      const commaIdx = cleanBase64.indexOf(',');
      const prefix = cleanBase64.slice(0, commaIdx);
      const mimeMatch = prefix.match(/^data:([a-zA-Z0-9.+/-]+)/i);
      if (mimeMatch && mimeMatch[1]) {
        resolvedMime = mimeMatch[1].toLowerCase();
      }
      cleanBase64 = cleanBase64.slice(commaIdx + 1);
    }
    cleanBase64 = cleanBase64.replace(/[\r\n\s]/g, '');
    parts.push({
      inlineData: {
        mimeType: resolvedMime,
        data: cleanBase64,
      },
    });
  }

  const prompt = isEnglish
    ? `You are a Senior Structural Quality Control Consultant documenting site inspection reports under Saudi Building Code (SBC) standards.
${projectHint}${
        sourceText
          ? `Received this field note from the site engineer:\n"${sourceText}"`
          : 'Listen carefully to the attached audio field note from the site engineer, transcribe it accurately into originalSpoken, and format it below.'
      }

Requirements:
1. Rewrite the field observation into formal, precise Civil/Structural Engineering English suitable for official site inspection reports.
2. Identify the structural element, location, and defect category.
3. Reference the most relevant Saudi Building Code clause (SBC 304 / 302 / 201 / 401).
4. Specify the required corrective action plan on site.

Return ONLY valid JSON matching this exact structure:
{
  "originalSpoken": "Transcribed or entered note text",
  "formalSummary": "Formal engineering summary in English",
  "detectedElement": "Structural element name and location",
  "sbcClauseReference": "Closest Saudi Building Code clause reference",
  "severity": "critical | medium | minor",
  "rectificationAction": "Required site corrective action",
  "reportReadyText": "Complete formal engineering paragraph ready to insert into the Site Inspection Report"
}`
    : `أنت مهندس استشاري أول لتوثيق تقارير التفتيش الميداني وضبط الجودة الإنشائية وفق كود البناء السعودي.
${projectHint}${
        sourceText
          ? `تلقيت هذه الملاحظة الميدانية من مهندس الموقع:\n«${sourceText}»`
          : 'استمع بدقة للتسجيل الصوتي المرفق من مهندس الموقع، وفرّغ النص المنطوق في حقل originalSpoken ثم صُغه هندسياً وفق المطلوب.'
      }

المطلوب:
1. إعادة صياغة الملاحظة إلى لغة هندسية رصينة ومحكمة ومكتوبة بأسلوب التقارير الرسمية المعتمدة (تحويل العامية أو العبارات السريعة إلى مصطلحات فنية دقيقة).
2. تصنيف العنصر الإنشائي وموقع الملاحظة ونوع العيب.
3. استنتاج بند كود البناء السعودي الأنسب (SBC 304 / 302 / 201 / 401).
4. تحديد الإجراء الفني المطلوب لتصحيح الملاحظة.

أعد النتيجة ككائن JSON صالح فقط بدون أي نص خارج JSON بالهيكل التالي:
{
  "originalSpoken": "النص المفرغ أو المدخل",
  "formalSummary": "ملخص الملاحظة باللغة الهندسية الفصحى",
  "detectedElement": "اسم العنصر الإنشائي ومكانه",
  "sbcClauseReference": "رقم واسم بند الكود السعودي الأقرب",
  "severity": "critical | medium | minor",
  "rectificationAction": "الإجراء الهندسي المطلوب فوراً بالموقع",
  "reportReadyText": "فقرة رسمية متكاملة جاهزة للإدراج في التقرير الهندسي"
}`;

  parts.push({ text: prompt });

  const geminiRes = await callGeminiDirect({
    parts,
    jsonMode: true,
    timeoutMs: 40000,
    language,
  });

  const parsed = parseStrictJsonResponse(geminiRes.text);
  return {
    success: true,
    providerUsed: 'gemini',
    modelUsed: geminiRes.model,
    ...parsed,
    originalSpoken: parsed?.originalSpoken || sourceText,
  } as FormattedEngineeringNoteResponse;
}

/**
 * 8. Direct Browser Gemini Connectivity Verification
 */
export async function testGeminiDirectConnection(language: 'ar' | 'en' = 'ar'): Promise<{
  ok: boolean;
  provider: 'gemini';
  model?: string;
  keySource?: string | null;
  message: string;
}> {
  const isEn = language === 'en';
  try {
    const cfg = getBrowserGeminiConfig();
    if (!cfg) {
      return {
        ok: false,
        provider: 'gemini',
        keySource: null,
        message: isEn
          ? 'VITE_GEMINI_API_KEY is not configured in the build environment (.env or GitHub Actions secret).'
          : 'مفتاح VITE_GEMINI_API_KEY غير مضاف في بيئة البناء (.env أو GitHub Actions Secret).',
      };
    }

    const res = await callGeminiDirect({
      systemInstruction: 'You are a connectivity verification assistant. Reply only with OK.',
      parts: [{ text: 'OK' }],
      jsonMode: false,
      timeoutMs: 25000,
      language,
      thinkingLevel: ThinkingLevel.LOW,
    });

    return {
      ok: true,
      provider: 'gemini',
      model: res.model,
      keySource: cfg.source,
      message: isEn
        ? res.usedFallback
          ? `Verified via fallback Gemini model (${res.model})`
          : `Verified: Gemini connected directly from browser (${res.model})`
        : res.usedFallback
        ? `تم التحقق بنجاح عبر نموذج Gemini البديل (${res.model})`
        : `تم التحقق بنجاح: محرك Gemini متصل مباشرة من المتصفح (${res.model})`,
    };
  } catch (err: any) {
    return {
      ok: false,
      provider: 'gemini',
      message:
        err?.message ||
        (isEn
          ? 'Failed to verify Gemini API connection.'
          : 'تعذّر التحقق من الاتصال بمحرك Gemini.'),
    };
  }
}
