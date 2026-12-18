/**
 * Client-to-Server Gemini API Bridge
 * All @google/genai calls execute strictly on the Express backend (`server.ts`)
 * using server-side environment secrets (`process.env.GEMINI_API_KEY`).
 * This module contains zero @google/genai imports and zero API keys.
 */

import type {
  BlueprintComparisonResult,
  BlueprintClassificationResult,
  InspectionResult,
} from '../types';
import { parseApiJsonResponse } from '../utils/apiResponse';
import {
  GeminiClientError,
  getFriendlyServerAiErrorMessage,
  isBackendUnavailableResponse,
  mapServerErrorCode,
  type FormattedEngineeringNoteResponse,
} from './geminiDirectClient';

async function postJsonToServer<T = any>(
  endpoint: string,
  payload: Record<string, unknown>,
  language: 'ar' | 'en' = 'ar',
  timeoutMs = 95000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const parsed = await parseApiJsonResponse<T>(response, language);
    if (!parsed.ok || !parsed.data) {
      const ct = response.headers.get('content-type') || '';
      const backendMissing = isBackendUnavailableResponse(response.status, parsed.rawText, ct);
      const effectiveErrorCode = backendMissing ? 'BACKEND_UNREACHABLE' : parsed.errorCode;
      const mappedCode = mapServerErrorCode(effectiveErrorCode, response.status, parsed.error);
      throw new GeminiClientError(
        getFriendlyServerAiErrorMessage({
          errorCode: effectiveErrorCode,
          status: response.status,
          serverMessage: parsed.error,
          language,
        }),
        mappedCode,
        response.status
      );
    }

    return parsed.data;
  } catch (err: any) {
    if (err instanceof GeminiClientError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new GeminiClientError(
        language === 'ar'
          ? 'انتهت مهلة معالجة الطلب على الخادم. يرجى المحاولة مرة أخرى أو تقليل حجم الصورة.'
          : 'Server request timed out. Please try again or use a smaller image.',
        'timeout',
        504
      );
    }
    const mappedCode = mapServerErrorCode(null, err?.status, err?.message);
    throw new GeminiClientError(
      getFriendlyServerAiErrorMessage({
        status: err?.status,
        serverMessage: err?.message,
        language,
      }),
      mappedCode,
      err?.status
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function getDirectGeminiStatus(): Promise<{
  geminiConfigured: boolean;
  geminiModel: string;
  defaultProvider: 'gemini' | 'none';
  keySource: 'GEMINI_API_KEY' | 'API_KEY' | 'VITE_GEMINI_API_KEY' | null;
}> {
  try {
    const res = await fetch('/api/ai-provider-status');
    if (res.ok) {
      const data = await res.json();
      const configured = Boolean(data?.geminiConfigured);
      return {
        geminiConfigured: configured,
        geminiModel: typeof data?.geminiModel === 'string' ? data.geminiModel : 'gemini-4-hydrogen',
        defaultProvider: configured ? 'gemini' : 'none',
        keySource:
          data?.keySource === 'GEMINI_API_KEY' ||
          data?.keySource === 'API_KEY' ||
          data?.keySource === 'VITE_GEMINI_API_KEY'
            ? data.keySource
            : null,
      };
    }
  } catch {
    // Return safe defaults on network failure
  }
  return {
    geminiConfigured: false,
    geminiModel: 'gemini-4-hydrogen',
    defaultProvider: 'none',
    keySource: null,
  };
}

/**
 * 1. Server-Side Site Image Inspection (+ optional Blueprint Comparison)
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
  const res = await postJsonToServer<any>(
    '/api/inspect-image',
    {
      imageBase64: params.imageBase64,
      mimeType: params.mimeType || 'image/jpeg',
      inspectionType: params.inspectionType || 'all',
      customNotes: params.customNotes || '',
      blueprintBase64: params.blueprintBase64,
      blueprintMimeType: params.blueprintMimeType,
      blueprintTitle: params.blueprintTitle || '',
      aiProvider: 'gemini',
      language,
    },
    language,
    95000
  );

  const payload = (res?.data && typeof res.data === 'object' ? res.data : res) as InspectionResult;
  return {
    ...payload,
    aiProviderInfo: {
      providerUsed: String(res?.providerUsed || 'gemini'),
      modelUsed: String(res?.modelUsed || 'gemini-4-hydrogen'),
      usedFallbackModel: Boolean(res?.usedFallbackModel),
      isDemoFallback: false,
    },
    isDemoFallback: false,
  };
}

/**
 * 2. Server-Side Blueprint-to-Site Comparison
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
  const res = await postJsonToServer<any>(
    '/api/compare-blueprint',
    {
      siteImageBase64: params.siteImageBase64,
      siteImageMimeType: params.siteImageMimeType || 'image/jpeg',
      blueprintBase64: params.blueprintBase64,
      blueprintMimeType: params.blueprintMimeType || 'image/jpeg',
      blueprintTitle: params.blueprintTitle || '',
      elementType: params.elementType || 'general',
      sbcCode: params.sbcCode || 'all',
      aiProvider: 'gemini',
      language,
    },
    language,
    95000
  );

  const payload = (res?.data || res?.comparison || res) as BlueprintComparisonResult;
  return {
    ...payload,
    aiProviderInfo: {
      providerUsed: String(res?.providerUsed || 'gemini'),
      modelUsed: String(res?.modelUsed || 'gemini-4-hydrogen'),
      usedFallbackModel: Boolean(res?.usedFallbackModel),
      isDemoFallback: false,
    },
    isDemoFallback: false,
  };
}

/**
 * 3. Server-Side Blueprint Reading & Classification (+ BOQ Extraction)
 */
export async function classifyBlueprintDirect(params: {
  blueprintBase64: string;
  fileName?: string;
  customHint?: string;
  language?: 'ar' | 'en';
}): Promise<BlueprintClassificationResult> {
  const language = params.language || 'ar';
  const res = await postJsonToServer<any>(
    '/api/classify-blueprint',
    {
      blueprintBase64: params.blueprintBase64,
      fileName: params.fileName || '',
      customHint: params.customHint || '',
      language,
    },
    language,
    55000
  );

  return res as BlueprintClassificationResult;
}

/**
 * 4. Server-Side Saudi Building Code (SBC) Search
 */
export async function searchSbcDirect(params: {
  query: string;
  category?: string;
  language?: 'ar' | 'en';
}): Promise<{ answer: string; modelUsed?: string }> {
  const language = params.language || 'ar';
  const res = await postJsonToServer<any>(
    '/api/sbc-search',
    {
      query: params.query,
      category: params.category || '',
      language,
    },
    language,
    45000
  );

  return {
    answer: String(res?.answer || ''),
    modelUsed: res?.modelUsed,
  };
}

/**
 * 5. Server-Side Image-to-Text (OCR & Tables)
 */
export async function extractImageToTextDirect(params: {
  imageBase64: string;
  mimeType?: string;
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
  const res = await postJsonToServer<any>(
    '/api/image-to-text',
    {
      imageBase64: params.imageBase64,
      mimeType: params.mimeType || 'image/jpeg',
      extractionType: 'all',
      language,
    },
    language,
    55000
  );

  const tables = Array.isArray(res?.tables)
    ? res.tables.map((t: any, idx: number) => ({
        title: String(t?.tableName || t?.title || (isEn ? `Table #${idx + 1}` : `جدول رقم ${idx + 1}`)),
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
    documentTitle: String(res?.documentTitle || res?.summary || (isEn ? 'Extracted Document' : 'وثيقة هندسية مستخرجة')),
    documentType: String(res?.documentType || (isEn ? 'Engineering Document' : 'مستند هندسي')),
    rawText: String(res?.rawText || ''),
    tables,
    fieldNotes: Array.isArray(res?.fieldNotes) ? res.fieldNotes.map(String) : [],
    sbcCodesDetected: specs,
    summary: String(res?.summary || res?.suggestedReportNote || ''),
  };
}

/**
 * 6. Server-Side Smart Engineering Assistant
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
  const res = await postJsonToServer<any>(
    '/api/gemini-engineering-assistant',
    {
      query: params.query,
      conversationHistory: params.conversationHistory || [],
      projectContext: params.projectContext || {},
      siteImageBase64: params.siteImageBase64,
      siteImageMimeType: params.siteImageMimeType,
      blueprintImageBase64: params.blueprintImageBase64,
      blueprintImageMimeType: params.blueprintImageMimeType,
      aiProvider: 'gemini',
      language,
    },
    language,
    60000
  );

  return {
    answer: String(res?.answer || ''),
    modelUsed: res?.modelUsed,
  };
}

/**
 * 7. Server-Side Engineering Voice/Field Notes Formatter
 */
export async function formatVoiceNotesDirect(params: {
  rawTranscription: string;
  projectContext?: { projectName?: string; element?: string };
  language?: 'ar' | 'en';
}): Promise<FormattedEngineeringNoteResponse> {
  const language = params.language || 'ar';
  return postJsonToServer<FormattedEngineeringNoteResponse>(
    '/api/format-voice-notes',
    {
      rawTranscription: params.rawTranscription,
      projectContext: params.projectContext || {},
      language,
    },
    language,
    40000
  );
}

/**
 * 8. Server-Side Gemini Connectivity Verification
 */
export async function testGeminiDirectConnection(language: 'ar' | 'en' = 'ar'): Promise<{
  ok: boolean;
  provider: 'gemini';
  model?: string;
  keySource?: string | null;
  message: string;
}> {
  try {
    const res = await postJsonToServer<any>(
      '/api/test-gemini-connection',
      { language },
      language,
      30000
    );

    const model = res?.model || 'gemini-4-hydrogen';
    return {
      ok: Boolean(res?.success),
      provider: 'gemini',
      model,
      keySource: res?.keySource || null,
      message:
        language === 'ar'
          ? res?.messageAr || `تم التحقق بنجاح: محرك Gemini متصل ويعمل (${model})`
          : res?.messageEn || `Verified: Gemini connected (${model})`,
    };
  } catch (err: any) {
    return {
      ok: false,
      provider: 'gemini',
      message:
        err?.message ||
        (language === 'ar'
          ? 'تعذّر التحقق من الاتصال بمحرك Gemini.'
          : 'Failed to verify Gemini API connection.'),
    };
  }
}
