import { CloudflarePagesContext, jsonResponse } from './_types';
import { getOfflineCopyPreset, CopyLanguage } from '../../shared/copyPresets';
import { verifyAuthenticatedApiUser } from '../../shared/securityGuard';

interface SuggestCopyBody {
  businessType?: string;
  language?: string;
  festivalOrTopic?: string;
}

export const onRequestPost = async ({ request, env }: CloudflarePagesContext) => {
  const authCheck = await verifyAuthenticatedApiUser(request.headers.get('authorization'));
  if (!authCheck.ok) {
    return jsonResponse(
      { success: false, code: authCheck.code, error: authCheck.error },
      authCheck.status
    );
  }

  let body: SuggestCopyBody = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const { businessType = '', language = 'en', festivalOrTopic = '' } = body;
  const targetLang: CopyLanguage =
    language === 'hi' ? 'hi' : language === 'bn' ? 'bn' : 'en';

  const langDesc =
    targetLang === 'hi'
      ? 'Hindi (Devanagari script - हिन्दी)'
      : targetLang === 'bn'
      ? 'Bengali (বাংলা লিপি)'
      : 'English';

  const geminiKey = env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    try {
      const prompt = `You are an expert Indian graphic designer & copywriter specializing in ${langDesc} business branding for Bharat.
Topic / Business: ${businessType || 'General Retail & Service'}
Context/Festival: ${festivalOrTopic || 'General Promotion'}
Target Language: ${langDesc}

Generate a JSON object with ALL user-facing copy written naturally in ${langDesc}:
1. "businessName": An authentic Indian shop/business name in ${langDesc}
2. "headlineLocal": Catchy headline in ${langDesc} for banner/advertisement
3. "headlineEnglish": Complementary concise English title
4. "taglineLocal": 1-line subhead in ${langDesc}
5. "offerBadge": Eye-catching discount/offer text in ${langDesc}
6. "priceText": Price indicator in ${langDesc} using ₹ (e.g. Starting at ₹199 / शुरुआत ₹१९९ / শুরু ₹১৯৯)
7. "contactText": Indian phone and city format in ${langDesc} (e.g. "📞 +91 98300 12345 | 📍 City")
8. "suggestedTheme": Primary color scheme ("saffron-gold", "royal-bengal-red", "festive-marigold", "modern-indigo")
9. "imagePrompt": An English text-to-image prompt for open source image models to generate a clean aesthetic background without any text.

Return ONLY raw JSON, no markdown formatting.`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (res.ok) {
        const data: any = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const parsed = JSON.parse(text);
        return jsonResponse({
          success: true,
          suggestions: {
            ...parsed,
            headlineLocal: parsed.headlineLocal || parsed.headlineBengali || parsed.headlineEnglish,
            taglineLocal: parsed.taglineLocal || parsed.taglineBengali || '',
            headlineBengali: parsed.headlineLocal || parsed.headlineBengali || '',
            taglineBengali: parsed.taglineLocal || parsed.taglineBengali || '',
          },
        });
      }
    } catch {
      // Fall back to curated offline presets cleanly
    }
  }

  const fallback = getOfflineCopyPreset(businessType, targetLang);
  return jsonResponse({ success: true, suggestions: fallback });
};
