import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export const checkSymptoms = async (req, res) => {
  try {
    const { symptoms } = req.body || {};

    if (!symptoms) {
      return res.status(400).json({
        success: false,
        message: "Symptoms are required",
      });
    }

    const prompt = `
You are a medical assistant.

Patient symptoms: ${symptoms}

1. Suggest 2-3 possible conditions
2. Suggest which doctor to visit
3. Keep it short and simple
4. Do NOT give strict medical advice

Format:
Condition:
Doctor:
Advice:
`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });

    res.json({
      success: true,
      result: response.text,
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false });
  }
};