/**
 * Hijri & Gregorian dual-date formatter utility for Saudi Building Code (SBC) Official Reports
 * Defensively handles all date parsing and formatting to prevent "Invalid time value" RangeErrors.
 */

export interface DualDateResult {
  gregorian: string; // e.g. "23 أغسطس 2026م" / "23 August 2026"
  hijri: string; // e.g. "10 ربيع الأول 1448هـ" / "10 Rabi' I 1448 AH"
  combined: string; // e.g. "الأحد 10 ربيع الأول 1448هـ الموافق 23 أغسطس 2026م"
  docReference: string; // e.g. "SBC-INS-2026-8812"
}

/**
 * Returns a guaranteed valid now Date object.
 */
export function getSafeNow(): Date {
  try {
    const now = new Date();
    if (!isNaN(now.getTime())) return now;
  } catch {
    // ignore
  }
  return new Date(2026, 8, 6, 12, 0, 0);
}

/**
 * Safely returns today's date formatted as YYYY-MM-DD.
 * Never throws RangeError: Invalid time value.
 */
export function safeTodayDateString(): string {
  try {
    const now = getSafeNow();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return '2026-09-06';
  }
}

/**
 * Safely converts any date input to an ISO string.
 * Never throws RangeError: Invalid time value.
 */
export function safeToISOString(dateInput?: string | number | Date | null): string {
  try {
    const valid = parseSafeDate(dateInput);
    return valid.toISOString();
  } catch {
    try {
      return getSafeNow().toISOString();
    } catch {
      return '2026-09-06T12:00:00.000Z';
    }
  }
}

/**
 * Safely parses any date input (string, number, Date, null, undefined) into a guaranteed valid Date object.
 * Never returns an Invalid Date (NaN).
 */
export function parseSafeDate(input?: string | number | Date | null): Date {
  if (!input) return getSafeNow();
  
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? getSafeNow() : input;
  }

  if (typeof input === 'number') {
    if (!isFinite(input)) return getSafeNow();
    const d = new Date(input);
    return isNaN(d.getTime()) ? getSafeNow() : d;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return getSafeNow();

    // Convert Eastern Arabic numerals (٠-٩) to standard ASCII numerals (0-9)
    const normalized = trimmed.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());

    // If normalized contains 'T', or is standard ISO-8601
    try {
      const standardDate = new Date(normalized);
      if (!isNaN(standardDate.getTime())) {
        const yr = standardDate.getFullYear();
        if (yr >= 1970 && yr <= 2100) {
          return standardDate;
        }
      }
    } catch {
      // Continue to regex parsing
    }

    // Try extracting YYYY-MM-DD or YYYY/MM/DD (with optional time)
    const match = normalized.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2}))?/);
    if (match) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      const hour = match[4] ? parseInt(match[4], 10) : 12;
      const minute = match[5] ? parseInt(match[5], 10) : 0;
      if (year >= 1970 && year <= 2100 && month >= 0 && month <= 11 && day >= 1 && day <= 31) {
        const parsed = new Date(year, month, day, hour, minute);
        if (!isNaN(parsed.getTime())) return parsed;
      }
    }

    // Try extracting DD-MM-YYYY or DD/MM/YYYY
    const matchAlt = normalized.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:[T\s](\d{1,2}):(\d{1,2}))?/);
    if (matchAlt) {
      const day = parseInt(matchAlt[1], 10);
      const month = parseInt(matchAlt[2], 10) - 1;
      const year = parseInt(matchAlt[3], 10);
      const hour = matchAlt[4] ? parseInt(matchAlt[4], 10) : 12;
      const minute = matchAlt[5] ? parseInt(matchAlt[5], 10) : 0;
      if (year >= 1970 && year <= 2100 && month >= 0 && month <= 11 && day >= 1 && day <= 31) {
        const parsed = new Date(year, month, day, hour, minute);
        if (!isNaN(parsed.getTime())) return parsed;
      }
    }
  }

  try {
    const fallback = new Date(input as any);
    if (!isNaN(fallback.getTime())) {
      const yr = fallback.getFullYear();
      if (yr >= 1970 && yr <= 2100) {
        return fallback;
      }
    }
  } catch {
    // ignore
  }

  return getSafeNow();
}

/**
 * Formats time safely without throwing RangeError: Invalid time value
 */
export function safeFormatTime(
  dateInput?: string | number | Date | null,
  lang: 'ar' | 'en' = 'ar',
  options?: Intl.DateTimeFormatOptions
): string {
  const validDate = parseSafeDate(dateInput);
  try {
    const defaultOptions: Intl.DateTimeFormatOptions = {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      ...options,
    };
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', defaultOptions).format(validDate);
  } catch {
    try {
      const hours = validDate.getHours();
      const minutes = String(validDate.getMinutes()).padStart(2, '0');
      const isPm = hours >= 12;
      const h12 = hours % 12 || 12;
      if (lang === 'ar') {
        return `${h12}:${minutes} ${isPm ? 'م' : 'ص'}`;
      }
      return `${h12}:${minutes} ${isPm ? 'PM' : 'AM'}`;
    } catch {
      return '12:00 م';
    }
  }
}

/**
 * Formats date to locale string safely without throwing RangeError: Invalid time value
 */
export function safeToLocaleDateString(
  dateInput?: string | number | Date | null,
  lang: 'ar' | 'en' = 'ar',
  options?: Intl.DateTimeFormatOptions
): string {
  const validDate = parseSafeDate(dateInput);
  try {
    const defaultOptions: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...options,
    };
    return validDate.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US', defaultOptions);
  } catch {
    try {
      const y = validDate.getFullYear();
      const m = String(validDate.getMonth() + 1).padStart(2, '0');
      const d = String(validDate.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    } catch {
      return '2026-09-06';
    }
  }
}

export function formatDualDate(dateInput?: string | number | Date | null, lang: 'ar' | 'en' = 'ar'): DualDateResult {
  const validDate = parseSafeDate(dateInput);

  let gregorian = '';
  let hijri = '';
  let combined = '';

  try {
    const gregFormatterAr = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const gregFormatterEn = new Intl.DateTimeFormat('en-US-u-ca-gregory', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const hijriFormatterAr = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const hijriFormatterEn = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    if (lang === 'ar') {
      const rawGreg = gregFormatterAr.format(validDate);
      gregorian = rawGreg.endsWith('م') ? rawGreg : `${rawGreg}م`;
      try {
        const rawHijri = hijriFormatterAr.format(validDate);
        hijri = rawHijri.includes('هـ') ? rawHijri : `${rawHijri}هـ`;
      } catch {
        // Fallback if islamic-umalqura fails in this browser environment
        const altHijri = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        const rawHijri = altHijri.format(validDate);
        hijri = rawHijri.includes('هـ') ? rawHijri : `${rawHijri}هـ`;
      }
      combined = `${hijri} (الموافق ${gregorian})`;
    } else {
      gregorian = gregFormatterEn.format(validDate);
      try {
        hijri = `${hijriFormatterEn.format(validDate)} AH`;
      } catch {
        const altHijri = new Intl.DateTimeFormat('en-US-u-ca-islamic', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        hijri = `${altHijri.format(validDate)} AH`;
      }
      combined = `${hijri} (Corresponding to ${gregorian})`;
    }
  } catch {
    // Fallback if Intl calendar formatting is unsupported
    let y = 2026;
    let m = 9;
    let d = 6;
    try {
      y = validDate.getFullYear();
      m = validDate.getMonth() + 1;
      d = validDate.getDate();
    } catch {}
    gregorian = `${d}/${m}/${y}م`;
    hijri = `1448هـ`;
    combined = `${hijri} / ${gregorian}`;
  }

  let yearStr = 2026;
  try {
    yearStr = validDate.getFullYear();
  } catch {}
  const docReference = `SBC-INS-${yearStr}-8812`;

  return {
    gregorian,
    hijri,
    combined,
    docReference,
  };
}

