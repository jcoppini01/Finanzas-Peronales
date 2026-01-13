
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, BudgetInsight } from "../types.ts";

export const analyzeFinances = async (transactions: Transaction[]): Promise<BudgetInsight | null> => {
  // Verificamos que existan transacciones significativas
  if (!transactions || transactions.length === 0) return null;

  try {
    // Inicialización directa con la variable de entorno según directivas
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Filtramos datos esenciales para no saturar el contexto
    const financialContext = transactions.slice(0, 15).map(t => ({
      d: t.description,
      a: t.amount,
      c: t.currency,
      t: t.type,
      cat: t.category
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [{
        parts: [{
          text: `Genera un informe financiero breve en JSON basado en estos movimientos: ${JSON.stringify(financialContext)}. 
          Usa este formato: {"summary": "texto", "recommendations": ["rec1", "rec2", "rec3"], "alertLevel": "low"|"medium"|"high"}. 
          Responde solo el JSON.`
        }]
      }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            alertLevel: { type: Type.STRING }
          },
          required: ["summary", "recommendations", "alertLevel"]
        }
      }
    });

    const result = response.text;
    return result ? JSON.parse(result) : null;
  } catch (error) {
    // Error silencioso para no afectar la UX
    console.warn("AI Insight Error:", error);
    return null;
  }
};
