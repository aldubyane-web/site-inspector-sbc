/**
 * Pure TypeScript 2D ASCII DXF CAD Parser & Preview Renderer
 * Supports LINE, LWPOLYLINE, POLYLINE/VERTEX, CIRCLE, ARC, TEXT, MTEXT.
 * Explicitly detects binary DXF or unsupported complex CAD entities and returns a clear user disclosure.
 */

export interface DxfParseResult {
  ok: boolean;
  isBinaryOrComplex: boolean;
  entityCount: number;
  summary: {
    lines: number;
    polylines: number;
    circles: number;
    arcs: number;
    texts: number;
    skippedUnsupported: number;
  };
  svgDataUrl?: string;
  pngDataUrl?: string;
  noticeAr: string;
  noticeEn: string;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rasterizeSvgToPngDataUrl(svgString: string, width = 1400, height = 980): Promise<string | undefined> {
  return new Promise((resolve) => {
    try {
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(undefined);
            return;
          }
          ctx.fillStyle = '#070b14';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const png = canvas.toDataURL('image/png');
          URL.revokeObjectURL(url);
          resolve(png);
        } catch {
          URL.revokeObjectURL(url);
          resolve(undefined);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(undefined);
      };
      img.src = url;
    } catch {
      resolve(undefined);
    }
  });
}

export async function parseAsciiDxfFile(file: File): Promise<DxfParseResult> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Check for AutoCAD Binary DXF signature or excessive null bytes
  const headStr = new TextDecoder('ascii', { fatal: false }).decode(bytes.slice(0, 32));
  const hasNullBytes = bytes.slice(0, Math.min(bytes.length, 512)).some((b) => b === 0);
  if (headStr.startsWith('AutoCAD Binary DXF') || hasNullBytes) {
    return {
      ok: false,
      isBinaryOrComplex: true,
      entityCount: 0,
      summary: { lines: 0, polylines: 0, circles: 0, arcs: 0, texts: 0, skippedUnsupported: 0 },
      noticeAr:
        'ملف DXF المحدد بصيغة ثنائية (Binary DXF) أو ملف معقد غير مدعوم للقراءة المباشرة في المتصفح. يدعم العارض ملفات DXF النصية ثنائية الأبعاد (2D ASCII DXF) فقط؛ يُوصى بتحويل المخطط إلى PDF أو صورة (PNG/JPG) لضمان كامل التفاصيل.',
      noticeEn:
        'The uploaded file is Binary DXF or contains unsupported binary CAD streams. Only 2D ASCII DXF entities (LINE/LWPOLYLINE/CIRCLE/ARC/TEXT) are parsed locally; please export to PDF or high-res PNG/JPG for full-fidelity BIM/CAD plans.',
    };
  }

  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const rawLines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  interface LineSeg {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    layer?: string;
  }
  interface PolySeg {
    points: { x: number; y: number }[];
    closed: boolean;
    layer?: string;
  }
  interface CircleSeg {
    cx: number;
    cy: number;
    r: number;
    layer?: string;
  }
  interface ArcSeg {
    cx: number;
    cy: number;
    r: number;
    startAngle: number;
    endAngle: number;
    layer?: string;
  }
  interface TextSeg {
    x: number;
    y: number;
    text: string;
    height: number;
  }

  const lineSegs: LineSeg[] = [];
  const polySegs: PolySeg[] = [];
  const circleSegs: CircleSeg[] = [];
  const arcSegs: ArcSeg[] = [];
  const textSegs: TextSeg[] = [];
  let skippedUnsupported = 0;

  let inEntities = false;
  let currentType = '';
  let currentProps: Record<string, string[]> = {};
  let activePolyline: PolySeg | null = null;

  const flushEntity = () => {
    if (!currentType) return;
    const getNum = (code: string, def = 0): number => {
      const vals = currentProps[code];
      if (!vals || vals.length === 0) return def;
      const n = parseFloat(vals[0]);
      return Number.isFinite(n) ? n : def;
    };
    const getStr = (code: string, def = ''): string => {
      const vals = currentProps[code];
      return vals && vals.length > 0 ? vals[0].trim() : def;
    };

    const layer = getStr('8', '0');

    if (currentType === 'LINE') {
      lineSegs.push({
        x1: getNum('10'),
        y1: getNum('20'),
        x2: getNum('11'),
        y2: getNum('21'),
        layer,
      });
    } else if (currentType === 'LWPOLYLINE') {
      const xs = (currentProps['10'] || []).map(parseFloat).filter(Number.isFinite);
      const ys = (currentProps['20'] || []).map(parseFloat).filter(Number.isFinite);
      const count = Math.min(xs.length, ys.length);
      if (count >= 2) {
        const pts: { x: number; y: number }[] = [];
        for (let i = 0; i < count; i++) {
          pts.push({ x: xs[i], y: ys[i] });
        }
        const flag = Math.round(getNum('70', 0));
        polySegs.push({ points: pts, closed: (flag & 1) === 1, layer });
      }
    } else if (currentType === 'POLYLINE') {
      const flag = Math.round(getNum('70', 0));
      activePolyline = { points: [], closed: (flag & 1) === 1, layer };
    } else if (currentType === 'VERTEX' && activePolyline) {
      activePolyline.points.push({ x: getNum('10'), y: getNum('20') });
    } else if (currentType === 'SEQEND' && activePolyline) {
      if (activePolyline.points.length >= 2) {
        polySegs.push(activePolyline);
      }
      activePolyline = null;
    } else if (currentType === 'CIRCLE') {
      const r = getNum('40', 0);
      if (r > 0) {
        circleSegs.push({ cx: getNum('10'), cy: getNum('20'), r, layer });
      }
    } else if (currentType === 'ARC') {
      const r = getNum('40', 0);
      if (r > 0) {
        arcSegs.push({
          cx: getNum('10'),
          cy: getNum('20'),
          r,
          startAngle: getNum('50', 0),
          endAngle: getNum('51', 360),
          layer,
        });
      }
    } else if (currentType === 'TEXT' || currentType === 'MTEXT') {
      const txt = getStr('1', '')
        .replace(/\\[A-Za-z][^;]*;/g, '')
        .replace(/\\P/g, ' ')
        .replace(/[{}]/g, '')
        .trim();
      if (txt) {
        textSegs.push({
          x: getNum('10'),
          y: getNum('20'),
          text: txt.slice(0, 64),
          height: getNum('40', 2.5),
        });
      }
    } else if (
      currentType !== 'ENDSEC' &&
      currentType !== 'ENTITIES' &&
      currentType !== 'SECTION' &&
      currentType !== 'EOF'
    ) {
      skippedUnsupported += 1;
    }

    currentType = '';
    currentProps = {};
  };

  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = rawLines[i].trim();
    const val = rawLines[i + 1].trim();

    if (code === '2' && val === 'ENTITIES') {
      inEntities = true;
      continue;
    }
    if (inEntities && code === '0' && val === 'ENDSEC') {
      flushEntity();
      inEntities = false;
      break;
    }
    if (!inEntities) continue;

    if (code === '0') {
      flushEntity();
      currentType = val.toUpperCase();
      currentProps = {};
    } else if (currentType) {
      if (!currentProps[code]) currentProps[code] = [];
      currentProps[code].push(val);
    }
  }
  flushEntity();

  const totalEntities =
    lineSegs.length + polySegs.length + circleSegs.length + arcSegs.length + textSegs.length;

  if (totalEntities === 0) {
    return {
      ok: false,
      isBinaryOrComplex: true,
      entityCount: 0,
      summary: { lines: 0, polylines: 0, circles: 0, arcs: 0, texts: 0, skippedUnsupported },
      noticeAr:
        'لم يتم العثور على عناصر هندسية ثنائية الأبعاد قابلة للعرض داخل ملف DXF (قد يحتوي على XREF أو بلوكات ثلاثية الأبعاد). يُوصى بتحويل اللوحة إلى PDF أو صورة PNG/JPG.',
      noticeEn:
        'No standard 2D ASCII DXF geometry found (drawing may rely on external references or 3D solids). Please export as PDF or PNG/JPG for reliable inspection.',
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includePt = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const l of lineSegs) {
    includePt(l.x1, l.y1);
    includePt(l.x2, l.y2);
  }
  for (const p of polySegs) {
    for (const pt of p.points) includePt(pt.x, pt.y);
  }
  for (const c of circleSegs) {
    includePt(c.cx - c.r, c.cy - c.r);
    includePt(c.cx + c.r, c.cy + c.r);
  }
  for (const a of arcSegs) {
    includePt(a.cx - a.r, a.cy - a.r);
    includePt(a.cx + a.r, a.cy + a.r);
  }
  for (const t of textSegs) {
    includePt(t.x, t.y);
  }

  const width = Math.max(1e-3, maxX - minX);
  const height = Math.max(1e-3, maxY - minY);

  const svgWidth = 1400;
  const svgHeight = 980;
  const pad = 70;
  const scale = Math.min((svgWidth - pad * 2) / width, (svgHeight - pad * 2) / height);
  const offsetX = (svgWidth - width * scale) / 2;
  const offsetY = (svgHeight - height * scale) / 2;

  const mapX = (x: number) => (offsetX + (x - minX) * scale).toFixed(2);
  const mapY = (y: number) => (svgHeight - offsetY - (y - minY) * scale).toFixed(2);

  const svgParts: string[] = [];
  svgParts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${svgHeight}" width="${svgWidth}" height="${svgHeight}">`
  );
  svgParts.push(`<rect width="100%" height="100%" fill="#070b14" />`);
  svgParts.push(
    `<defs><pattern id="cadGrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" stroke-width="0.7" opacity="0.55"/></pattern></defs>`
  );
  svgParts.push(`<rect width="100%" height="100%" fill="url(#cadGrid)" />`);

  for (const l of lineSegs) {
    svgParts.push(
      `<line x1="${mapX(l.x1)}" y1="${mapY(l.y1)}" x2="${mapX(l.x2)}" y2="${mapY(l.y2)}" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round" />`
    );
  }
  for (const p of polySegs) {
    const pts = p.points.map((pt) => `${mapX(pt.x)},${mapY(pt.y)}`).join(' ');
    svgParts.push(
      p.closed
        ? `<polygon points="${pts}" fill="none" stroke="#e5b842" stroke-width="1.7" stroke-linejoin="round" />`
        : `<polyline points="${pts}" fill="none" stroke="#e5b842" stroke-width="1.7" stroke-linejoin="round" />`
    );
  }
  for (const c of circleSegs) {
    const r = Math.max(1.5, c.r * scale).toFixed(2);
    svgParts.push(
      `<circle cx="${mapX(c.cx)}" cy="${mapY(c.cy)}" r="${r}" fill="none" stroke="#10b981" stroke-width="1.6" />`
    );
  }
  for (const a of arcSegs) {
    const startRad = (a.startAngle * Math.PI) / 180;
    const endRad = (a.endAngle * Math.PI) / 180;
    const x1 = a.cx + a.r * Math.cos(startRad);
    const y1 = a.cy + a.r * Math.sin(startRad);
    const x2 = a.cx + a.r * Math.cos(endRad);
    const y2 = a.cy + a.r * Math.sin(endRad);
    let sweep = (a.endAngle - a.startAngle + 360) % 360;
    const largeArc = sweep > 180 ? 1 : 0;
    const rPx = Math.max(1.5, a.r * scale).toFixed(2);
    svgParts.push(
      `<path d="M ${mapX(x1)} ${mapY(y1)} A ${rPx} ${rPx} 0 ${largeArc} 0 ${mapX(x2)} ${mapY(y2)}" fill="none" stroke="#34d399" stroke-width="1.5" />`
    );
  }
  for (const t of textSegs.slice(0, 120)) {
    const fs = Math.max(11, Math.min(20, t.height * scale * 0.9)).toFixed(1);
    svgParts.push(
      `<text x="${mapX(t.x)}" y="${mapY(t.y)}" fill="#cbd5e1" font-family="Inter, Cairo, sans-serif" font-size="${fs}">${escapeXml(t.text)}</text>`
    );
  }

  svgParts.push(
    `<text x="24" y="${svgHeight - 20}" fill="#94a3b8" font-family="monospace" font-size="12">2D ASCII DXF PREVIEW | ENTITIES: ${totalEntities}${skippedUnsupported > 0 ? ` | UNSUPPORTED: ${skippedUnsupported}` : ''}</text>`
  );
  svgParts.push(`</svg>`);

  const svgStr = svgParts.join('');
  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  const pngDataUrl = await rasterizeSvgToPngDataUrl(svgStr, svgWidth, svgHeight);

  return {
    ok: true,
    isBinaryOrComplex: skippedUnsupported > 0,
    entityCount: totalEntities,
    summary: {
      lines: lineSegs.length,
      polylines: polySegs.length,
      circles: circleSegs.length,
      arcs: arcSegs.length,
      texts: textSegs.length,
      skippedUnsupported,
    },
    svgDataUrl,
    pngDataUrl: pngDataUrl || svgDataUrl,
    noticeAr:
      skippedUnsupported > 0
        ? `تم تحليل ملف 2D ASCII DXF محلياً (${totalEntities} عنصراً: خطوط، أقواس، دوائر، نصوص). تم تجاهل ${skippedUnsupported} كياناً متقدماً (Hatch/Block/3D)؛ وللمخططات المعقدة يُنصح بتحويلها إلى PDF أو صورة.`
        : `تم تحليل وعرض مخطط 2D ASCII DXF محلياً (${totalEntities} عنصراً). للمخططات ذات التهشيرات أو الكتل المعقدة يُنصح أيضاً بالتحويل إلى PDF أو صورة.`,
    noticeEn:
      skippedUnsupported > 0
        ? `Parsed 2D ASCII DXF locally (${totalEntities} geometry entities). ${skippedUnsupported} complex CAD entities (Hatch/Blocks/3D) were omitted; convert complex CAD sheets to PDF or PNG/JPG for full fidelity.`
        : `Parsed 2D ASCII DXF locally (${totalEntities} geometry entities). For complex hatches or nested XREFs, PDF or high-res PNG/JPG is recommended.`,
  };
}
