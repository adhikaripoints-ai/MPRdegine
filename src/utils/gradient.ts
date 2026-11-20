/**
 * Parses CSS linear-gradient strings into SVG linearGradient coordinates and stops.
 * This completely avoids using <foreignObject>, which causes HTML5 Canvas to become tainted.
 */
export interface SvgGradientStop {
  color: string;
  offset: string;
}

export interface SvgGradientDef {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  stops: SvgGradientStop[];
}

export function parseCssGradientToSvg(gradientStr?: string): SvgGradientDef | null {
  if (!gradientStr || !gradientStr.includes('gradient')) return null;

  const is180 = gradientStr.includes('180deg');
  const is90 = gradientStr.includes('90deg');

  // Match colors with optional percentages: e.g. #450a0a 0%, rgba(...) 50%
  const regex = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))\s*(\d+%)?/g;
  const stops: SvgGradientStop[] = [];
  let match;

  while ((match = regex.exec(gradientStr)) !== null) {
    stops.push({
      color: match[1],
      offset: match[2] || `${stops.length === 0 ? '0%' : '100%'}`,
    });
  }

  if (stops.length === 0) return null;

  // Auto distribute if offsets weren't explicit
  if (stops.length > 1 && !stops[stops.length - 1].offset) {
    stops[stops.length - 1].offset = '100%';
  }

  return {
    x1: '0%',
    y1: '0%',
    x2: is180 ? '0%' : is90 ? '100%' : '100%',
    y2: is90 ? '0%' : '100%',
    stops,
  };
}
