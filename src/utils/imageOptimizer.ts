/**
 * Helpers to convert, rasterize (including SVG blueprints & URLs), and optimize images/PDFs
 * before sending to Gemini Vision endpoints on the Express backend.
 */

const GEMINI_SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob as data URL'));
      }
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function getDataUrlMimeType(dataUrl: string): string | null {
  const match = dataUrl.match(/^data:([a-zA-Z0-9.+/-]+)(?:;[^,]*)?,/);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Loads an image source into an HTMLImageElement and rasterizes it onto a white-background canvas.
 */
function rasterizeImageSourceToCanvas(
  src: string,
  maxDimension: number,
  outputMime: 'image/jpeg' | 'image/png',
  quality: number,
  minSvgWidth: number = 1400
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (!width || !height) {
          width = minSvgWidth;
          height = Math.round(minSvgWidth * 0.72);
        }

        // Upscale small SVG blueprints so text, dimensions, and rebar labels remain sharp for OCR/Vision
        if (src.startsWith('data:image/svg+xml') && width < minSvgWidth) {
          const scale = minSvgWidth / width;
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) {
          return reject(new Error('Canvas context unavailable'));
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl =
          outputMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl, mimeType: outputMime });
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => reject(new Error('Failed to decode image source'));
    img.src = src;
  });
}

/**
 * Guarantees that any image/blueprint input (File, SVG data URL, PDF data URL, HTTP/relative URL, or large base64)
 * is converted into a Gemini Vision-compatible base64 Data URL and MIME type.
 */
export async function prepareMediaForGeminiVision(
  source: string | File,
  maxDimension: number = 1600,
  quality: number = 0.88,
  preferPngForLineArt: boolean = false
): Promise<{ dataUrl: string; mimeType: string }> {
  let rawDataUrl: string;

  if (typeof source !== 'string') {
    if (source.type === 'application/pdf') {
      const pdfDataUrl = await readBlobAsDataUrl(source);
      return { dataUrl: pdfDataUrl, mimeType: 'application/pdf' };
    }
    rawDataUrl = await readBlobAsDataUrl(source);
  } else {
    const trimmed = source.trim();
    if (!trimmed) {
      throw new Error('مصدر الصورة أو المخطط فارغ.');
    }

    // Preserve PDF data URLs directly (Gemini supports application/pdf natively)
    if (trimmed.startsWith('data:application/pdf;base64,')) {
      return { dataUrl: trimmed, mimeType: 'application/pdf' };
    }

    // If it's a URL/path (not a data: URL), convert via fetch -> Blob -> Data URL first, or direct canvas load
    if (!trimmed.startsWith('data:')) {
      try {
        const res = await fetch(trimmed);
        if (res.ok) {
          const blob = await res.blob();
          if (blob.type === 'application/pdf') {
            const pdfDataUrl = await readBlobAsDataUrl(blob);
            return { dataUrl: pdfDataUrl, mimeType: 'application/pdf' };
          }
          rawDataUrl = await readBlobAsDataUrl(blob);
        } else {
          // Try direct canvas rasterization as fallback
          return await rasterizeImageSourceToCanvas(
            trimmed,
            maxDimension,
            preferPngForLineArt ? 'image/png' : 'image/jpeg',
            quality
          );
        }
      } catch {
        return await rasterizeImageSourceToCanvas(
          trimmed,
          maxDimension,
          preferPngForLineArt ? 'image/png' : 'image/jpeg',
          quality
        );
      }
    } else {
      rawDataUrl = trimmed;
    }
  }

  const detectedMime = getDataUrlMimeType(rawDataUrl);

  if (detectedMime === 'application/pdf') {
    return { dataUrl: rawDataUrl, mimeType: 'application/pdf' };
  }

  // SVG data URLs are NOT supported by Gemini inlineData — MUST rasterize to crisp PNG!
  if (detectedMime === 'image/svg+xml') {
    return await rasterizeImageSourceToCanvas(rawDataUrl, maxDimension, 'image/png', 1.0, 1400);
  }

  // Rasterize/compress all raster images cleanly to guarantee size & valid base64 JPEG/PNG
  const targetMime: 'image/jpeg' | 'image/png' = preferPngForLineArt ? 'image/png' : 'image/jpeg';
  try {
    return await rasterizeImageSourceToCanvas(rawDataUrl, maxDimension, targetMime, quality);
  } catch {
    if (detectedMime && GEMINI_SUPPORTED_MIME_TYPES.has(detectedMime) && rawDataUrl.includes(';base64,')) {
      return { dataUrl: rawDataUrl, mimeType: detectedMime };
    }
    throw new Error('تعذّر تجهيز ملف الصورة أو المخطط بصيغة مدعومة للتحليل البصري.');
  }
}

/**
 * Helper to compress and optimize images before uploading to Gemini / Express backend.
 * Preserves PDFs and rasterizes SVGs/URLs so downstream Vision API calls always receive valid payloads.
 */
export async function optimizeImageForVision(
  imageSource: string | File,
  maxDimension: number = 1600,
  quality: number = 0.85
): Promise<string> {
  try {
    const prepared = await prepareMediaForGeminiVision(imageSource, maxDimension, quality);
    return prepared.dataUrl;
  } catch (err) {
    if (typeof imageSource === 'string') {
      return imageSource;
    }
    throw err;
  }
}
