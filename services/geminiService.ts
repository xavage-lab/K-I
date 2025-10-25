
import { GoogleGenAI, Modality } from "@google/genai";
import { PrebuiltVoice } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

export interface SpeakerConfig {
  speaker: string;
  voiceConfig: {
    prebuiltVoiceConfig: {
      voiceName: PrebuiltVoice;
    };
  };
}

export async function generateSpeech(
  text: string, 
  voice: PrebuiltVoice, 
  temperature: number,
  useConsistentSeed: boolean
): Promise<string> {
  try {
    const config: any = {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
      temperature: temperature,
    };

    if (useConsistentSeed) {
      config.seed = 7777;
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: config,
    });
    
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (base64Audio) {
      return base64Audio;
    } else {
      throw new Error("API did not return audio data.");
    }
  } catch (error) {
    console.error("Error generating speech:", error);
    // Attempt to parse a more specific error message from the response if available
    if (error instanceof Error && (error as any).cause) {
      const cause = (error as any).cause;
      if (cause.error && cause.error.message) {
        throw new Error(`Failed to generate speech: ${cause.error.message}`);
      }
    }
    throw new Error("Failed to generate speech. Please check the console for details.");
  }
}

export async function generateMultiSpeakerSpeech(
  speakers: SpeakerConfig[],
  script: string,
  temperature: number,
  isSeamless: boolean,
  useConsistentSeed: boolean
): Promise<string> {
    if (speakers.length !== 2) {
        throw new Error("Multi-speaker generation requires exactly two speakers.");
    }

    const preamble = isSeamless 
        ? `TTS the following conversation. The switch between speakers must be immediate, with absolutely no pause or silence in between their lines.\n` 
        : `TTS the following conversation:\n`;
    
    const fullText = preamble + script;

    try {
        const config: any = {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                multiSpeakerVoiceConfig: {
                    speakerVoiceConfigs: speakers,
                },
            },
            temperature: temperature,
        };
        
        if (useConsistentSeed) {
            config.seed = 7777;
        }

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: fullText }] }],
            config: config,
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (base64Audio) {
            return base64Audio;
        } else {
            throw new Error("API did not return audio data.");
        }
    } catch (error) {
        console.error("Error generating multi-speaker speech:", error);
        if (error instanceof Error && (error as any).cause) {
            const cause = (error as any).cause;
            if (cause.error && cause.error.message) {
                throw new Error(`Error generating multi-speaker speech: ${cause.error.message}`);
            }
        }
        throw new Error("Failed to generate multi-speaker speech. Please check the console for details.");
    }
}
