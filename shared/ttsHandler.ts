import { GoogleGenAI } from '@google/genai';

export const ALLOWED_TTS_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;
export type TtsVoiceName = (typeof ALLOWED_TTS_VOICES)[number];

export type TtsMode = 'single' | 'voice_design' | 'dialogue';

export interface TtsRequestPayload {
  mode?: TtsMode;
  text?: string;
  voiceName?: string;
  stylePrompt?: string;
  speakerA?: {
    name?: string;
    voiceName?: string;
    style?: string;
    text?: string;
  };
  speakerB?: {
    name?: string;
    voiceName?: string;
    style?: string;
    text?: string;
  };
}

function normalizeVoice(raw?: string, fallback: TtsVoiceName = 'Kore'): TtsVoiceName {
  if (raw && (ALLOWED_TTS_VOICES as readonly string[]).includes(raw)) {
    return raw as TtsVoiceName;
  }
  return fallback;
}

function getUpstreamErrorDetails(err: unknown): { status: number; message: string; code: string } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const rawStatus = Number(anyErr?.status || anyErr?.code);
  const message = anyErr?.message || 'Speech generation failed on upstream model.';

  if (rawStatus === 400 || message.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      code: 'TTS_INVALID_REQUEST',
      message,
    };
  }
  if (rawStatus === 403 || message.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      code: 'TTS_PERMISSION_DENIED',
      message: `${message} Please check your GEMINI_API_KEY in Settings > Secrets.`,
    };
  }
  if (rawStatus === 404 || message.includes('NOT_FOUND')) {
    return {
      status: 404,
      code: 'TTS_MODEL_NOT_FOUND',
      message,
    };
  }
  if (rawStatus === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'TTS_RATE_LIMITED',
      message: 'Speech generation quota temporarily reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    code: 'TTS_GENERATION_FAILED',
    message,
  };
}

async function withBackoffRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const anyErr = err as { status?: number; message?: string };
    const status = Number(anyErr?.status || 0);
    const retryable = status === 429 || status === 503 || status === 500;
    if (!retryable) throw err;
    await new Promise((resolve) => setTimeout(resolve, 1100));
    return await fn();
  }
}

export async function handleTextToAudio(
  payload: TtsRequestPayload,
  apiKey?: string | null
): Promise<{ status: number; body: Record<string, unknown> }> {
  const cleanKey = apiKey?.trim();
  if (!cleanKey) {
    return {
      status: 503,
      body: {
        success: false,
        code: 'GEMINI_KEY_MISSING',
        error:
          'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets to generate AI audio.',
      },
    };
  }

  const mode: TtsMode =
    payload.mode === 'dialogue'
      ? 'dialogue'
      : payload.mode === 'voice_design'
      ? 'voice_design'
      : 'single';

  const ai = new GoogleGenAI({
    apiKey: cleanKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    if (mode === 'dialogue') {
      const spkAName = (payload.speakerA?.name || 'Host').trim().slice(0, 32) || 'Host';
      const spkBName = (payload.speakerB?.name || 'Guest').trim().slice(0, 32) || 'Guest';
      const spkAText = (payload.speakerA?.text || '').trim();
      const spkBText = (payload.speakerB?.text || '').trim();

      if (!spkAText || !spkBText) {
        return {
          status: 400,
          body: {
            success: false,
            code: 'INVALID_DIALOGUE_TEXT',
            error: 'Please enter dialogue lines for both speakers.',
          },
        };
      }
      if (spkAText.length + spkBText.length > 3200) {
        return {
          status: 400,
          body: {
            success: false,
            code: 'TEXT_TOO_LONG',
            error: 'Dialogue script must be under 3,200 characters.',
          },
        };
      }

      const voiceA = normalizeVoice(payload.speakerA?.voiceName, 'Puck');
      const voiceB = normalizeVoice(payload.speakerB?.voiceName, 'Kore');
      const styleA = (payload.speakerA?.style || 'Warm, natural conversational tone').trim();
      const styleB = (payload.speakerB?.style || 'Bright, friendly conversational tone').trim();

      const modelUsed = 'gemini-3.8-flash-tts';

      const response = await withBackoffRetry(() =>
        ai.models.generateContent({
          model: modelUsed,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${spkAName}: ${spkAText}`,
                  speechMetadata: {
                    speaker: spkAName,
                    style: styleA,
                  },
                },
                {
                  text: `${spkBName}: ${spkBText}`,
                  speechMetadata: {
                    speaker: spkBName,
                    style: styleB,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: spkAName,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: voiceA },
                    },
                  },
                  {
                    speaker: spkBName,
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: voiceB },
                    },
                  },
                ],
              },
            },
          },
        })
      );

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (part) => part.inlineData?.data
      );
      const audioBase64 = audioPart?.inlineData?.data;
      if (!audioBase64) {
        throw new Error('Voice engine did not return audio data.');
      }

      return {
        status: 200,
        body: {
          success: true,
          audioBase64,
          mimeType: audioPart?.inlineData?.mimeType || 'audio/wav',
          engineLabel: 'MPR Pro Voice (Dialogue)',
          voiceLabel: `${spkAName} (${voiceA}) & ${spkBName} (${voiceB})`,
        },
      };
    }

    // Single Speaker or Custom Voice Design
    const text = (payload.text || '').trim();
    if (!text) {
      return {
        status: 400,
        body: {
          success: false,
          code: 'EMPTY_TEXT',
          error: 'Please enter text to convert into speech.',
        },
      };
    }
    if (text.length > 3200) {
      return {
        status: 400,
        body: {
          success: false,
          code: 'TEXT_TOO_LONG',
          error: 'Input text must be 3,200 characters or fewer.',
        },
      };
    }

    const voiceName = normalizeVoice(payload.voiceName, 'Kore');
    const stylePrompt = (payload.stylePrompt || '').trim();
    const modelUsed =
      mode === 'voice_design' ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

    const userPart = stylePrompt
      ? {
          text,
          speechMetadata: {
            style: stylePrompt,
          },
        }
      : { text };

    const response = await withBackoffRetry(() =>
      ai.models.generateContent({
        model: modelUsed,
        contents: [
          {
            role: 'user',
            parts: [userPart],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      })
    );

    const audioPart = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.inlineData?.data
    );
    const audioBase64 = audioPart?.inlineData?.data;
    if (!audioBase64) {
      throw new Error('Voice engine did not return audio data.');
    }

    return {
      status: 200,
      body: {
        success: true,
        audioBase64,
        mimeType: audioPart?.inlineData?.mimeType || 'audio/wav',
        engineLabel:
          mode === 'voice_design' ? 'MPR Hub Voice Design' : 'MPR Hub Voice',
        voiceLabel: voiceName,
      },
    };
  } catch (err: unknown) {
    const details = getUpstreamErrorDetails(err);
    return {
      status: details.status,
      body: {
        success: false,
        code: details.code,
        error: details.message,
      },
    };
  }
}
