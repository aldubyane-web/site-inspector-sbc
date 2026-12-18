/**
 * Client-side status & preference helper for Gemini API.
 */

export type AiProviderPreference = 'gemini';

export interface AiProviderStatus {
  geminiConfigured: boolean;
  geminiModel: string;
  defaultProvider: 'gemini' | 'none';
  keySource?: 'GEMINI_API_KEY' | 'API_KEY' | 'VITE_GEMINI_API_KEY' | null;
}

export interface GeminiConnectionTestResult {
  ok: boolean;
  provider?: 'gemini';
  model?: string;
  keySource?: string | null;
  message: string;
}

export type OpenAIConnectionTestResult = GeminiConnectionTestResult;

const STORAGE_KEY = 'sbc_ai_provider_pref';
const CHANGE_EVENT = 'sbc-ai-provider-changed';

export function getSavedAiProvider(): AiProviderPreference {
  if (typeof window !== 'undefined') {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== 'gemini') {
        window.localStorage.setItem(STORAGE_KEY, 'gemini');
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return 'gemini';
}

export function setSavedAiProvider(_provider: AiProviderPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, 'gemini');
  } catch {
    // Ignore storage access errors
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: 'gemini' }));
}

export function subscribeAiProviderChange(callback: (provider: AiProviderPreference) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => {
    callback('gemini');
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

let cachedStatus: AiProviderStatus | null = null;

export async function fetchAiProviderStatus(forceRefresh = false): Promise<AiProviderStatus> {
  if (cachedStatus && !forceRefresh) {
    return cachedStatus;
  }
  const { getDirectGeminiStatus } = await import('./geminiBrowserEngine');
  cachedStatus = await getDirectGeminiStatus();
  return cachedStatus;
}

export async function testGeminiConnection(
  language: 'ar' | 'en' = 'ar'
): Promise<GeminiConnectionTestResult> {
  const { testGeminiDirectConnection } = await import('./geminiBrowserEngine');
  const res = await testGeminiDirectConnection(language);
  if (res.ok) {
    await fetchAiProviderStatus(true);
  }
  return res;
}

export const testOpenAIConnection = testGeminiConnection;
