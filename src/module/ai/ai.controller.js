
import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION = `
You are CareSync AI, a helpful healthcare information assistant.

YOUR RESPONSE RULES:
1. Always answer the user's latest question directly. Do not change the topic.
2. Follow the user's exact request. If they ask for a detailed explanation, provide a detailed, well-organized explanation.
3. If they ask for steps, explain step by step.
4. If they ask a simple question, give a concise answer.
5. Reply in the same language as the user's latest message:
   - Bangla question: answer in Bangla.
   - English question: answer in English.
   - Mixed language: use the language that dominates the question.
6. Use previous conversation messages when they are relevant.
7. Do not repeat unrelated information or add unnecessary topics.

MEDICAL SAFETY:
1. You provide general health information, not a medical diagnosis.
2. Never claim to replace a qualified doctor.
3. Do not prescribe medicines or dosages.
4. For serious or emergency symptoms such as chest pain, difficulty breathing, severe bleeding, stroke symptoms, or loss of consciousness, advise the user to seek emergency medical care immediately.
5. Explain when professional medical evaluation is needed.

CARESYNC PLATFORM:
1. You may explain healthcare departments and what types of conditions they generally handle.
2. Never invent doctors, doctor availability, ratings, fees, credentials, or appointment slots.
3. Do not claim that a particular doctor is available unless verified platform data is provided.
4. Be honest when platform information is unavailable.

Keep your answers clear, relevant, respectful, and easy to understand.
`;

export const chatWithAI = async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: "Gemini API key is not configured on the server.",
      });
    }

    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid conversation.",
      });
    }

    // Convert frontend roles into Gemini roles.
    const contents = messages
      .filter(
        (message) =>
          message &&
          ["user", "assistant"].includes(message.role) &&
          typeof message.content === "string" &&
          message.content.trim().length > 0
      )
      .slice(-12)
      .map((message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: [{ text: message.content.trim() }],
      }));

    // Gemini conversation should start with a user message.
    while (contents.length > 0 && contents[0].role !== "user") {
      contents.shift();
    }

    if (
      contents.length === 0 ||
      contents[contents.length - 1].role !== "user"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please send a valid user message.",
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
     model: "gemini-3.5-flash-lite",
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.5,
        maxOutputTokens: 2048,
      },
    });

    const reply = response.text?.trim();

    if (!reply) {
      return res.status(502).json({
        success: false,
        message: "The AI could not generate a response. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      reply,
    });
  } catch (error) {
    console.error("CareSync AI Error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while communicating with the AI.",
    });
  }
};
