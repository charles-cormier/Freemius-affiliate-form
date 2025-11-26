import { GoogleGenAI } from "@google/genai";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found");
  }
  return new GoogleGenAI({ apiKey });
};

export const generateAffiliateDescription = async (
  commission: number,
  cookieDays: number
): Promise<string> => {
  try {
    const ai = getClient();
    const prompt = `
      Write a compelling, professional, and short paragraph (max 100 words) for a SaaS product's affiliate program terms.
      
      Key Details:
      - Commission: ${commission}%
      - Cookie Duration: ${cookieDays} days
      
      The tone should be encouraging for marketers and developers. Do not mention a specific product name, keep it generic so it can be applied to multiple plugins.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "";
  } catch (error) {
    console.error("Gemini generation failed:", error);
    throw error;
  }
};