import { GoogleGenAI } from "@google/genai";

const getAIClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key missing");
  return new GoogleGenAI({ apiKey });
};

// 目前其实你已经不再需要这个函数，但可以先留着以防以后想用 tag
export const analyzeProblemText = async (text: string) => {
  try {
    const ai = getAIClient();
    const prompt = `
      Analyze this algorithm problem note/title: "${text}".
      1. Suggest 3-5 standard algorithm tags (e.g., DP, Greedy, Graph).
      2. Provide a 1-sentence summary of the core task.
      
      Format: JSON { "suggestedTags": [], "summary": "" }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });

    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Gemini Analysis Failed", e);
    return null;
  }
};

export const summarizeProblem = async (problemText: string) => {
  try {
    const ai = getAIClient();

    const prompt = `
      角色：算法竞赛助手。
      下方是题目的原始文字描述：
      ${problemText}

      请忽略题目的背景故事，**精简**地总结题目要求。

      清晰描述题目的要求，重点在于把抽象的题目描述转换为具体的逻辑任务。
      尽量减少行数，并使用 LaTeX 语法，用 $ 包裹公式。在描述的过程中可以顺便把变量的范围用 () 描述。
      **要求**：
      - 使用中文。
      - **不要**包含任何解题思路、提示或算法标签。
      - 保持简洁明了，不要过于冗长。
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text;
  } catch (e) {
    console.error("Gemini Summary Failed", e);
    return null;
  }
};