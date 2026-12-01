import { CloudflarePagesContext, jsonResponse } from './_types';
import { verifyAuthenticatedApiUser } from '../../shared/securityGuard';

interface PrintDesignSuggestBody {
  productType?: string;
  productName?: string;
  userText?: string;
  colorName?: string;
  colorIsDark?: boolean;
  side?: 'front' | 'back';
  language?: string;
}

const ALLOWED_PATTERNS = new Set([
  'mandala',
  'halftone',
  'waves',
  'grid',
  'stars',
  'diagonal',
  'none',
]);
const ALLOWED_MOTIFS = new Set([
  'tiger',
  'lotus',
  'heart',
  'crown',
  'bolt',
  'shield',
  'sun',
  'mountain',
]);
const ALLOWED_FRAMES = new Set(['crest', 'box', 'circle', 'arch', 'clean']);

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const authCheck = await verifyAuthenticatedApiUser(request.headers.get('authorization'));
  if (!authCheck.ok) {
    return jsonResponse(
      { success: false, code: authCheck.code, error: authCheck.error },
      authCheck.status
    );
  }

  const geminiKey = env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    return jsonResponse(
      {
        success: false,
        code: 'GEMINI_NOT_CONFIGURED',
        error: 'AI Print Design engine requires GEMINI_API_KEY configured on the server.',
      },
      503
    );
  }

  let body: PrintDesignSuggestBody = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const productType =
    typeof body.productType === 'string' ? body.productType.trim().slice(0, 40) : 'tshirt';
  const productName =
    typeof body.productName === 'string' ? body.productName.trim().slice(0, 80) : 'Custom T-Shirt';
  const userText =
    typeof body.userText === 'string' && body.userText.trim()
      ? body.userText.trim().slice(0, 120)
      : 'MPR HUB';
  const colorName =
    typeof body.colorName === 'string' ? body.colorName.trim().slice(0, 50) : 'Classic';
  const colorIsDark = Boolean(body.colorIsDark);
  const side = body.side === 'back' ? 'back' : 'front';
  const language = body.language === 'hi' ? 'hi' : body.language === 'bn' ? 'bn' : 'en';
  const reasonLang = language === 'bn' ? 'Bengali' : language === 'hi' ? 'Hindi' : 'English';

  const productGuidance: Record<string, string> = {
    tshirt: 'wearable chest/back streetwear apparel composition, bold focal centerpiece',
    mug: '360-degree ceramic wrap-around coffee/tea gift composition, cozy aesthetic',
    phone_cover: 'vertical tall smartphone back case layout avoiding top-left camera cutout',
    hoodie: 'heavyweight fleece streetwear emblem with bold contrast and back statement energy',
    tote_bag: 'eco-canvas vertical tote bag illustration with editorial balance',
    cushion: 'square soft velvet pillow centerpiece for room decor or gifting',
    cap: 'compact crisp front-crown patch emblem suited for curved headwear',
  };

  const prompt = `You are a lead merch print art director for MPR Hub.
Target Item: ${productName} (type: "${productType}", surface: ${side} side, base color: "${colorName}", ${
    colorIsDark ? 'dark surface' : 'light surface'
  }).
Item Layout Note: ${productGuidance[productType] || 'balanced merch print graphic'}.
Customer Text / Concept: "${userText}"
Explanation Language for "reason": ${reasonLang}

Design 3 DISTINCT artistic print concepts tailored specifically to this item AND the customer's text.
Rules:
- Preserve or creatively adapt the customer's text inside "headline" (max 22 chars) so it stays authentic to what they typed (keep Bengali/Hindi script if provided).
- Pair each concept with the most fitting artistic background pattern ("pattern") and foreground emblem ("motif") for that product shape & mood:
  - "pattern" MUST be one of: "mandala", "halftone", "waves", "grid", "stars", "diagonal"
  - "motif" MUST be one of: "tiger", "lotus", "heart", "crown", "bolt", "shield", "sun", "mountain"
  - "frameStyle" MUST be one of: "crest", "box", "circle", "arch", "clean"
  - "paletteIndex" MUST be an integer from 0 to 7 (high-contrast against ${
    colorIsDark ? 'dark' : 'light'
  } material)
- Write "conceptTitle", "subline" (max 32 chars), "badgeText" (max 12 chars), "reason" (1 sentence in ${reasonLang}), and "artworkPrompt" (concise English illustration prompt without mockups).`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'aistudio-build',
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                suggestions: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      conceptTitle: { type: 'STRING' },
                      pattern: {
                        type: 'STRING',
                        enum: ['mandala', 'halftone', 'waves', 'grid', 'stars', 'diagonal', 'none'],
                      },
                      motif: {
                        type: 'STRING',
                        enum: [
                          'tiger',
                          'lotus',
                          'heart',
                          'crown',
                          'bolt',
                          'shield',
                          'sun',
                          'mountain',
                        ],
                      },
                      frameStyle: {
                        type: 'STRING',
                        enum: ['crest', 'box', 'circle', 'arch', 'clean'],
                      },
                      paletteIndex: { type: 'INTEGER' },
                      headline: { type: 'STRING' },
                      subline: { type: 'STRING' },
                      badgeText: { type: 'STRING' },
                      reason: { type: 'STRING' },
                      artworkPrompt: { type: 'STRING' },
                    },
                    required: [
                      'conceptTitle',
                      'pattern',
                      'motif',
                      'frameStyle',
                      'paletteIndex',
                      'headline',
                      'subline',
                      'badgeText',
                      'reason',
                      'artworkPrompt',
                    ],
                  },
                },
              },
              required: ['suggestions'],
            },
          },
        }),
      }
    );

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return jsonResponse(
        {
          success: false,
          code: 'GEMINI_UPSTREAM_ERROR',
          error: data?.error?.message || 'AI print design suggestion failed.',
        },
        502
      );
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed?.suggestions) ? parsed.suggestions : [];
    if (list.length === 0) {
      return jsonResponse(
        {
          success: false,
          code: 'EMPTY_AI_RESPONSE',
          error: 'Gemini returned no print design suggestions. Please try again.',
        },
        502
      );
    }

    const suggestions = list.slice(0, 3).map((item: Record<string, unknown>) => ({
      conceptTitle: String(item.conceptTitle || 'Custom Artistic Print').slice(0, 60),
      pattern: ALLOWED_PATTERNS.has(String(item.pattern)) ? String(item.pattern) : 'halftone',
      motif: ALLOWED_MOTIFS.has(String(item.motif)) ? String(item.motif) : 'sun',
      frameStyle: ALLOWED_FRAMES.has(String(item.frameStyle)) ? String(item.frameStyle) : 'crest',
      paletteIndex: Math.abs(Math.round(Number(item.paletteIndex) || 0)) % 8,
      headline: String(item.headline || userText).slice(0, 22),
      subline: String(item.subline || 'MPR HUB CUSTOM').slice(0, 34),
      badgeText: String(item.badgeText || 'CUSTOM').slice(0, 14),
      reason: String(item.reason || '').slice(0, 220),
      artworkPrompt: String(item.artworkPrompt || userText).slice(0, 260),
    }));

    return jsonResponse({
      success: true,
      model: 'gemini-4-hydrogen',
      suggestions,
    });
  } catch (err: any) {
    return jsonResponse(
      {
        success: false,
        code: 'GEMINI_UPSTREAM_ERROR',
        error: `AI print design suggestion failed: ${err?.message || 'Service unavailable'}`,
      },
      502
    );
  }
};
