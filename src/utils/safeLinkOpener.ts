/**
 * Safe Link Opener Utility
 * Specially designed for Android WebView, TWA (Trusted Web Activity), Google Play Apps,
 * and PWA standalone modes where `window.open` is frequently blocked or fails silently.
 */

export interface OpenLinkOptions {
  target?: '_blank' | '_self';
  fallbackMessage?: string;
  onBlocked?: (url: string) => void;
}

export function isAndroidWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isWV = /Version\/[\d.]+/i.test(ua) || /wv/.test(ua) || (window as any).Android !== undefined;
  return isAndroid && isWV;
}

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.includes('android-app://')
  );
}

export function openSafeExternalLink(url: string, options: OpenLinkOptions = {}): boolean {
  const { target = '_blank', onBlocked } = options;
  if (!url) return false;

  try {
    const isSpecialProtocol =
      url.startsWith('mailto:') ||
      url.startsWith('tel:') ||
      url.startsWith('whatsapp:') ||
      url.startsWith('sms:') ||
      url.startsWith('intent:');

    // Special protocols (mailto, tel, whatsapp) MUST use direct location navigation in Android WebView
    // because window.open('mailto:...') is blocked by Chromium WebView client
    if (isSpecialProtocol) {
      window.location.href = url;
      return true;
    }

    // Inside Android WebView or Google Play TWA, window.open fails if multi-window is not enabled in Java/Kotlin
    if (isAndroidWebView()) {
      if (target === '_self') {
        window.location.href = url;
      } else {
        // Create a temporary hidden link element to allow Android WebViewClient.shouldOverrideUrlLoading to intercept
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      return true;
    }

    // Standard desktop / mobile browser
    const newWindow = window.open(url, target, 'noopener,noreferrer');
    
    // Detect popup blocker
    if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
      console.warn('[SafeLink] Popup was blocked or window.open failed, falling back to direct navigation:', url);
      if (onBlocked) {
        onBlocked(url);
      } else {
        window.location.href = url;
      }
      return true;
    }

    return true;
  } catch (error) {
    console.warn('[SafeLink] Error opening URL:', error);
    try {
      window.location.href = url;
      return true;
    } catch {
      return false;
    }
  }
}
