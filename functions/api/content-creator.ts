import { CloudflarePagesContext, jsonResponse } from './_types';
import { verifyAuthenticatedApiUser } from '../../shared/securityGuard';

interface ContentCreatorBody {
  platform?: string;
  genre?: string;
  tone?: string;
  duration?: string;
  topic?: string;
  language?: string;
  targetAudience?: string;
}

const PLATFORM_DESCRIPTIONS: Record<string, string> = {
  youtube_video: 'YouTube Long-Form Video (16:9 horizontal, strong intro hook, retention pacing)',
  youtube_shorts: 'YouTube Shorts (9:16 vertical, ultra-fast 3-sec hook, tight punchy pacing)',
  facebook_video: 'Facebook Watch / In-Stream Video (16:9 or 4:5, share-worthy emotional or informative hook)',
  facebook_reels: 'Facebook Reels (9:16 vertical, relatable mass-appeal storytelling & clear captions)',
  instagram_reels: 'Instagram Reels (9:16 vertical, crisp aesthetic pacing, save/share trigger)',
  story_series: 'Multi-Part Story / Episodic Reel Series (cliffhanger & narrative arc)',
};

const GENRE_DESCRIPTIONS: Record<string, string> = {
  storytelling: 'Emotional, suspenseful, or moral narrative story',
  vlog_lifestyle: 'Relatable daily life / travel / food vlog narrative',
  tech_tutorial: 'Clear step-by-step tech review, gadget guide, or how-to explainer',
  motivational: 'Inspiring life lesson, mindset shift, or success story',
  news_explainer: 'Crisp trending news / fact-check / deep-dive explainer',
  comedy_skit: 'Funny relatable skit or witty commentary',
  business_promo: 'High-converting local business / product storytelling promo',
};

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
        error: 'Creator AI Studio requires GEMINI_API_KEY configured on the server.',
      },
      503
    );
  }

  let body: ContentCreatorBody = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON request body.' }, 400);
  }

  const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 300) : '';
  if (!topic) {
    return jsonResponse(
      { success: false, error: 'Please enter a video topic or story idea first.' },
      400
    );
  }

  const platform =
    typeof body.platform === 'string' && PLATFORM_DESCRIPTIONS[body.platform]
      ? body.platform
      : 'youtube_video';
  const genre =
    typeof body.genre === 'string' && GENRE_DESCRIPTIONS[body.genre]
      ? body.genre
      : 'storytelling';
  const tone = typeof body.tone === 'string' ? body.tone.trim().slice(0, 40) : 'energetic';
  const duration = typeof body.duration === 'string' ? body.duration.trim().slice(0, 20) : '60s';
  const language = body.language === 'hi' ? 'hi' : body.language === 'bn' ? 'bn' : 'en';
  const targetAudience =
    typeof body.targetAudience === 'string' ? body.targetAudience.trim().slice(0, 120) : '';

  const langDesc =
    language === 'bn'
      ? 'Bengali (বাংলা লিপি — natural spoken West Bengal/Bangladesh creator style)'
      : language === 'hi'
      ? 'Hindi (हिन्दी देवनागरी — natural engaging Indian creator style)'
      : 'English (clear conversational creator style)';

  const sceneCountHint = duration === '30s' ? '4' : duration === '60s' ? '5' : duration === '3min' ? '6' : '7';

  const prompt = `You are an expert YouTube & Facebook viral content scriptwriter, story director, and high-CTR thumbnail strategist.

Target Platform: ${PLATFORM_DESCRIPTIONS[platform]}
Content Genre / Style: ${GENRE_DESCRIPTIONS[genre]}
Topic / Core Idea: "${topic}"
Tone: ${tone}
Target Duration: ${duration}
Output Language for Titles, Hook, Story, Script, Captions & Thumbnail Text: ${langDesc}
${targetAudience ? `Target Audience: ${targetAudience}` : ''}

Create a complete, production-ready Creator Pack:
1. "titleOptions": Exactly 3 scroll-stopping titles in the target language.
2. "hook": A punchy first 3-5 seconds opening line that stops viewers from scrolling.
3. "storySynopsis": A crisp 2-3 sentence story/narrative summary.
4. "scenes": ${sceneCountHint} sequential scenes with "sceneNumber" (integer starting at 1), "timestamp" (e.g. "0:00 - 0:08"), "visualCue" (what to film or show on screen), "narration" (exact spoken dialogue/voiceover in target language), and "onScreenText" (short bold caption overlay).
5. "fullNarrationScript": Clean, cohesive spoken voiceover script combining the hook, scenes, and CTA so a creator can read it or send it straight to Text-to-Audio voiceover.
6. "ctaLine": Engaging Subscribe / Follow / Comment call-to-action in target language.
7. "captionAndDescription": Ready-to-post YouTube description or Facebook post caption with hook & engagement question.
8. "hashtags": 8 to 10 relevant hashtags (each starting with #).
9. "thumbnailConcepts": Exactly 3 high-CTR thumbnail concepts:
   - "conceptName": Short style name (e.g. "Shock & Mystery", "Bold Proof", "Emotional Story")
   - "headlineText": Ultra-punchy 2 to 4 words max (in target language) for giant thumbnail typography
   - "subBadgeText": 1 to 2 words kicker badge (e.g. "WATCH NOW", "নতুন রহস্য", "সতর্কতা")
   - "cornerTag": Short tag like "EP 01", "FULL STORY", "100% REAL"
   - "visualPrompt": Detailed English prompt for an AI image generator to create the thumbnail background scene (dramatic lighting, expressive subject/environment, clean space for headline text, NO text inside the image)
   - "accentColor": High-contrast hex color like "#F59E0B", "#EF4444", "#10B981", "#38BDF8"
   - "bgGradient": CSS linear-gradient string like "linear-gradient(135deg, #0f172a 0%, #7f1d1d 55%, #b91c1c 100%)"`;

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
                titleOptions: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
                hook: { type: 'STRING' },
                storySynopsis: { type: 'STRING' },
                scenes: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      sceneNumber: { type: 'INTEGER' },
                      timestamp: { type: 'STRING' },
                      visualCue: { type: 'STRING' },
                      narration: { type: 'STRING' },
                      onScreenText: { type: 'STRING' },
                    },
                    required: ['sceneNumber', 'timestamp', 'visualCue', 'narration', 'onScreenText'],
                  },
                },
                fullNarrationScript: { type: 'STRING' },
                ctaLine: { type: 'STRING' },
                captionAndDescription: { type: 'STRING' },
                hashtags: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
                thumbnailConcepts: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      conceptName: { type: 'STRING' },
                      headlineText: { type: 'STRING' },
                      subBadgeText: { type: 'STRING' },
                      cornerTag: { type: 'STRING' },
                      visualPrompt: { type: 'STRING' },
                      accentColor: { type: 'STRING' },
                      bgGradient: { type: 'STRING' },
                    },
                    required: [
                      'conceptName',
                      'headlineText',
                      'subBadgeText',
                      'cornerTag',
                      'visualPrompt',
                      'accentColor',
                      'bgGradient',
                    ],
                  },
                },
              },
              required: [
                'titleOptions',
                'hook',
                'storySynopsis',
                'scenes',
                'fullNarrationScript',
                'ctaLine',
                'captionAndDescription',
                'hashtags',
                'thumbnailConcepts',
              ],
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
          error: data?.error?.message || 'AI script generation failed.',
        },
        502
      );
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
      return jsonResponse(
        {
          success: false,
          code: 'EMPTY_AI_RESPONSE',
          error: 'AI returned an empty script. Please try again with a clearer topic.',
        },
        502
      );
    }

    return jsonResponse({
      success: true,
      model: 'gemini-4-hydrogen',
      bundle: parsed,
    });
  } catch (err: any) {
    return jsonResponse(
      {
        success: false,
        code: 'GEMINI_UPSTREAM_ERROR',
        error: `AI content script failed: ${err?.message || 'Service unavailable'}`,
      },
      502
    );
  }
};
