import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.API_KEY || '';

// Safely initialize the client only if key exists, though we assume it does per instructions
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const sendMessageToGemini = async (
  prompt: string,
  history: { role: string; parts: { text: string }[] }[] = []
): Promise<string> => {
  if (!ai) return "Error: API Key is missing.";

  try {
    const modelId = 'gemini-3-pro-preview';
    
    // We construct a chat session-like request using generateContent for flexibility with thinking config
    // Or we can use ai.chats.create. Given we need specific thinking budget on every turn for complex tasks:
    
    const response = await ai.models.generateContent({
      model: modelId,
      contents: [
        ...history.map(h => ({
          role: h.role,
          parts: h.parts
        })),
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ],
      config: {
        thinkingConfig: {
            thinkingBudget: 32768, // Max budget for deep reasoning
        },
        // Do not set maxOutputTokens when using thinking budget as per instructions, 
        // or set it very high if needed, but instruction said "Do not set maxOutputTokens".
      }
    });

    return response.text || "I couldn't generate a response.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Sorry, I encountered an error while processing your request.";
  }
};
