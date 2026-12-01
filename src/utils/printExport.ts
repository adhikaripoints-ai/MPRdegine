import {
  PrintAreaBounds,
  PrintDesignLayer,
  PrintProduct,
  PrintSide,
  ProductColorOption,
} from '../types/print';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildProductBaseSvgString(
  product: PrintProduct,
  color: ProductColorOption,
  side: PrintSide
): string {
  const fill = color.hex;
  const shade = color.secondaryHex || color.hex;
  const stroke = color.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.18)';
  const seam = color.isDark ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.12)';

  let bodySvg = '';

  switch (product.type) {
    case 'tshirt': {
      const collarPath =
        side === 'front'
          ? `<path d="M156,64 Q200,112 244,64" fill="none" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/>
             <path d="M160,64 Q200,98 240,64 Q200,78 160,64Z" fill="${shade}" stroke="${stroke}" stroke-width="2"/>`
          : `<path d="M158,64 Q200,82 242,64" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/>`;
      bodySvg = `
        <path d="M156,64 L96,86 L34,166 L82,202 L112,158 L112,404 Q200,414 288,404 L288,158 L318,202 L366,166 L304,86 L244,64 Q200,86 156,64 Z"
          fill="url(#garmentGrad)" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M112,158 L112,102 M288,158 L288,102" stroke="${seam}" stroke-width="2" stroke-dasharray="4 4"/>
        <line x1="114" y1="392" x2="286" y2="392" stroke="${seam}" stroke-width="1.5" stroke-dasharray="5 4"/>
        ${collarPath}
      `;
      break;
    }

    case 'hoodie': {
      const pocketOrHood =
        side === 'front'
          ? `<path d="M148,76 Q200,118 252,76 L242,46 Q200,32 158,46 Z" fill="${shade}" stroke="${stroke}" stroke-width="2.5"/>
             <line x1="186" y1="102" x2="184" y2="152" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round"/>
             <line x1="214" y1="102" x2="216" y2="152" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round"/>
             <path d="M138,292 L262,292 L276,368 L124,368 Z" fill="${shade}" fill-opacity="0.45" stroke="${seam}" stroke-width="2" stroke-linejoin="round"/>`
          : `<path d="M142,84 Q200,148 258,84 L248,42 Q200,26 152,42 Z" fill="${shade}" stroke="${stroke}" stroke-width="2.5"/>`;
      bodySvg = `
        <path d="M148,76 L88,96 L32,202 L72,226 L108,166 L108,396 Q200,408 292,396 L292,166 L328,226 L368,202 L312,96 L252,76 Z"
          fill="url(#garmentGrad)" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="110" y="384" width="180" height="16" rx="4" fill="${shade}" stroke="${seam}" stroke-width="1.5"/>
        ${pocketOrHood}
      `;
      break;
    }

    case 'mug': {
      const handleOnRight = side === 'front';
      const handlePath = handleOnRight
        ? `<path d="M284,158 C346,158 348,308 284,308" fill="none" stroke="${fill}" stroke-width="24" stroke-linecap="round"/>
           <path d="M284,158 C346,158 348,308 284,308" fill="none" stroke="${stroke}" stroke-width="26" stroke-linecap="round" opacity="0.25"/>
           <path d="M284,158 C346,158 348,308 284,308" fill="none" stroke="${fill}" stroke-width="19" stroke-linecap="round"/>`
        : `<path d="M116,158 C54,158 52,308 116,308" fill="none" stroke="${fill}" stroke-width="24" stroke-linecap="round"/>
           <path d="M116,158 C54,158 52,308 116,308" fill="none" stroke="${stroke}" stroke-width="26" stroke-linecap="round" opacity="0.25"/>
           <path d="M116,158 C54,158 52,308 116,308" fill="none" stroke="${fill}" stroke-width="19" stroke-linecap="round"/>`;
      bodySvg = `
        ${handlePath}
        <rect x="108" y="114" width="180" height="248" rx="18" fill="url(#mugGrad)" stroke="${stroke}" stroke-width="3"/>
        <ellipse cx="198" cy="116" rx="90" ry="16" fill="${shade}" stroke="${stroke}" stroke-width="2.5"/>
        <ellipse cx="198" cy="116" rx="76" ry="10" fill="${color.isDark ? '#020617' : '#CBD5E1'}" opacity="0.55"/>
        <path d="M110,342 Q198,366 286,342" fill="none" stroke="${seam}" stroke-width="2"/>
      `;
      break;
    }

    case 'phone_cover': {
      const cameraBlock =
        side === 'front'
          ? `<rect x="132" y="72" width="68" height="72" rx="18" fill="#0B0F17" stroke="${stroke}" stroke-width="2.5"/>
             <circle cx="152" cy="92" r="12" fill="#1E293B" stroke="#475569" stroke-width="2"/>
             <circle cx="152" cy="92" r="5" fill="#020617"/>
             <circle cx="152" cy="124" r="12" fill="#1E293B" stroke="#475569" stroke-width="2"/>
             <circle cx="152" cy="124" r="5" fill="#020617"/>
             <circle cx="182" cy="108" r="11" fill="#1E293B" stroke="#475569" stroke-width="2"/>
             <circle cx="182" cy="108" r="4.5" fill="#020617"/>
             <circle cx="182" cy="84" r="4.5" fill="#FEF3C7"/>`
          : `<rect x="132" y="72" width="62" height="66" rx="16" fill="none" stroke="${seam}" stroke-width="2" stroke-dasharray="4 3"/>
             <text x="200" y="95" text-anchor="middle" font-size="9" font-family="sans-serif" fill="${stroke}">INNER CARD SLOT</text>`;
      bodySvg = `
        <rect x="112" y="48" width="176" height="364" rx="34" fill="#0F172A" stroke="${stroke}" stroke-width="3"/>
        <rect x="118" y="54" width="164" height="352" rx="29" fill="url(#garmentGrad)" stroke="${seam}" stroke-width="2"/>
        <rect x="108" y="138" width="4" height="34" rx="2" fill="#64748B"/>
        <rect x="108" y="182" width="4" height="34" rx="2" fill="#64748B"/>
        <rect x="288" y="156" width="4" height="48" rx="2" fill="#64748B"/>
        ${cameraBlock}
      `;
      break;
    }

    case 'tote_bag': {
      bodySvg = `
        <path d="M144,148 C144,58 256,58 256,148" fill="none" stroke="${shade}" stroke-width="18" stroke-linecap="round"/>
        <path d="M144,148 C144,58 256,58 256,148" fill="none" stroke="${stroke}" stroke-width="2"/>
        <path d="M98,148 L302,148 L314,394 Q200,406 86,394 Z" fill="url(#garmentGrad)" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
        <line x1="100" y1="168" x2="300" y2="168" stroke="${seam}" stroke-width="2" stroke-dasharray="5 4"/>
      `;
      break;
    }

    case 'cushion': {
      bodySvg = `
        <path d="M78,86 Q200,66 322,86 Q342,230 322,374 Q200,394 78,374 Q58,230 78,86 Z"
          fill="url(#garmentGrad)" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M92,100 Q200,82 308,100 Q324,230 308,360 Q200,376 92,360 Q76,230 92,100 Z"
          fill="none" stroke="${seam}" stroke-width="1.5" stroke-dasharray="5 4"/>
      `;
      break;
    }

    case 'cap': {
      bodySvg = `
        <path d="M92,238 C92,126 144,76 200,76 C256,76 308,126 308,238 Z" fill="url(#garmentGrad)" stroke="${stroke}" stroke-width="3"/>
        <ellipse cx="200" cy="74" rx="10" ry="6" fill="${shade}" stroke="${stroke}" stroke-width="2"/>
        <path d="M150,86 Q142,162 140,236 M250,86 Q258,162 260,236 M200,80 L200,236" fill="none" stroke="${seam}" stroke-width="1.8" stroke-dasharray="4 4"/>
        <path d="M78,242 Q200,214 322,242 Q346,294 200,308 Q54,294 78,242 Z" fill="${shade}" stroke="${stroke}" stroke-width="3"/>
        <path d="M92,250 Q200,226 308,250" fill="none" stroke="${seam}" stroke-width="2"/>
      `;
      break;
    }
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 460" width="800" height="920">
      <defs>
        <linearGradient id="garmentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${fill}" />
          <stop offset="72%" stop-color="${fill}" />
          <stop offset="100%" stop-color="${shade}" />
        </linearGradient>
        <linearGradient id="mugGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${shade}" />
          <stop offset="28%" stop-color="${fill}" />
          <stop offset="75%" stop-color="${fill}" />
          <stop offset="100%" stop-color="${shade}" />
        </linearGradient>
      </defs>
      ${bodySvg}
    </svg>
  `.trim();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function drawDesignLayersIntoRect(
  ctx: CanvasRenderingContext2D,
  layers: PrintDesignLayer[],
  rectX: number,
  rectY: number,
  rectW: number,
  rectH: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rectX, rectY, rectW, rectH);
  ctx.clip();

  for (const layer of layers) {
    const cx = rectX + rectW / 2 + (layer.offsetX / 100) * rectW;
    const cy = rectY + rectH / 2 + (layer.offsetY / 100) * rectH;
    const scaleFactor = (layer.scale || 100) / 100;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((layer.rotation || 0) * Math.PI) / 180);
    ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity ?? 1));

    if ((layer.kind === 'graphic' || layer.kind === 'image') && layer.imageUrl) {
      try {
        const img = await loadImage(layer.imageUrl);
        const maxDim = Math.min(rectW, rectH) * 0.78 * scaleFactor;
        const aspect = img.width > 0 && img.height > 0 ? img.width / img.height : 1;
        const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
        const drawH = aspect >= 1 ? maxDim / aspect : maxDim;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } catch {
        // Ignore single corrupted image
      }
    } else if (layer.kind === 'text' && layer.text) {
      const basePx = (layer.fontSize || 28) * (rectW / 180) * scaleFactor;
      const fontWeight = layer.fontWeight || '800';
      const fontFamily = layer.fontFamily || 'Outfit, Noto Sans Bengali, Noto Sans Devanagari, sans-serif';
      ctx.font = `${fontWeight} ${Math.max(12, Math.round(basePx))}px ${fontFamily}`;
      ctx.textAlign = layer.textAlign || 'center';
      ctx.textBaseline = 'middle';

      if (layer.hasShadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = Math.max(4, basePx * 0.16);
        ctx.shadowOffsetY = Math.max(2, basePx * 0.08);
      }

      const lines = layer.text.split('\n');
      const lineGap = basePx * 1.18;
      const startY = -((lines.length - 1) * lineGap) / 2;

      lines.forEach((line, idx) => {
        const ly = startY + idx * lineGap;
        if (layer.strokeWidth && layer.strokeWidth > 0) {
          ctx.lineWidth = layer.strokeWidth * (rectW / 180) * scaleFactor;
          ctx.strokeStyle = layer.strokeColor || '#020617';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, 0, ly);
        }
        ctx.fillStyle = layer.color || '#FFFFFF';
        ctx.fillText(line, 0, ly);
      });
    }

    ctx.restore();
  }

  ctx.restore();
}

export async function exportPrintReadyPng(
  layers: PrintDesignLayer[],
  area: PrintAreaBounds
): Promise<string> {
  const aspect = area.wPct / Math.max(1, area.hPct);
  const canvasW = 1600;
  const canvasH = Math.max(900, Math.round(canvasW / Math.max(0.4, aspect)));
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvasW, canvasH);
  await drawDesignLayersIntoRect(ctx, layers, 0, 0, canvasW, canvasH);
  return canvas.toDataURL('image/png');
}

export async function exportProductMockupPng(params: {
  product: PrintProduct;
  color: ProductColorOption;
  side: PrintSide;
  layers: PrintDesignLayer[];
  subtitleLabel?: string;
}): Promise<string> {
  const { product, color, side, layers, subtitleLabel } = params;
  const canvasW = 1000;
  const canvasH = 1150;
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean studio card backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, canvasH);
  bgGrad.addColorStop(0, '#0F172A');
  bgGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  const svgStr = buildProductBaseSvgString(product, color, side);
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;

  try {
    const baseImg = await loadImage(svgUrl);
    ctx.drawImage(baseImg, 40, 20, 920, 1058);
  } catch {
    // fallback empty
  }

  const area = side === 'front' ? product.frontArea : product.backArea;
  const rectX = 40 + (area.xPct / 100) * 920;
  const rectY = 20 + (area.yPct / 100) * 1058;
  const rectW = (area.wPct / 100) * 920;
  const rectH = (area.hPct / 100) * 1058;

  await drawDesignLayersIntoRect(ctx, layers, rectX, rectY, rectW, rectH);

  // Subtle footer label
  ctx.fillStyle = 'rgba(226,232,240,0.75)';
  ctx.font = '700 22px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    escapeXml(subtitleLabel || `${product.name.en} · ${color.name} · ${side.toUpperCase()}`),
    canvasW / 2,
    canvasH - 28
  );

  return canvas.toDataURL('image/png');
}
