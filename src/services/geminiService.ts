import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function getLearningRecommendations(gaps: { subject: string; gap: number }[]) {
  try {
    const prompt = `
      身為一位 HR 專家，請針對以下員工的職能缺口提供 3 個具體的培訓建議或課程主題。
      這些建議應該能幫助員工縮小職能落差。
      
      職能缺口：
      ${gaps.map(g => `- ${g.subject} (落差: ${g.gap} 分)`).join('\n')}
      
      請以 JSON 格式回傳，格式：
      {
        "recommendations": [
          { "title": "建議標題", "reason": "為何建議此內容", "priority": "HIGH/MEDIUM/LOW" }
        ]
      }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    
    const text = response.text;
    
    // Simple JSON extraction
    const jsonStr = text?.match(/\{[\s\S]*\}/)?.[0] || '{"recommendations": []}';
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("Gemini recommendation error:", error);
    return { recommendations: [] };
  }
}

export async function generateTNADirections(vision: string) {
  try {
    const prompt = `
      身為企業人才發展專家，請根據以下組織願景/策略目標，產出至少 5 個具體的「訓練需求方向 (Strategic Pillars)」。
      
      組織願景：${vision}
      
      每個訓練主軸必須包含：
      1. 主軸名稱
      2. 說明
      3. 對應的組織策略項目 (請明確指出對應哪一項願景或核心策略)
      4. 推薦的 3-5 門具體課程名稱 (字串陣列)
      
      請以繁體中文與 JSON 格式回傳：
      {
        "directions": [
          {
            "id": "1",
            "title": "主軸名稱",
            "description": "主軸說明",
            "strategicAlignment": "對應策略項目描述",
            "recommendedCourseTitles": ["課程 A", "課程 B", "課程 C"]
          }
        ]
      }
    `;
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    const text = response.text;
    const jsonStr = text?.match(/\{[\s\S]*\}/)?.[0] || '{"directions": []}';
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error("TNA Directions error:", error);
    return { directions: [] };
  }
}

export async function generateDetailedCourseDesign(courseTitle: string, directionTitle: string, availableInstructors: string[], availableProviders: string[]) {
  try {
    const prompt = `
      身為一位專業的 HRBP 與人才培訓專家，請針對「${directionTitle}」架構下的課程「${courseTitle}」設計詳細計畫。
      
      【現有資源參考】
      - 講師資料庫 (含專長)：${availableInstructors.length > 0 ? availableInstructors.join('、') : '暫無'}
      - 外部合作機構/供應商：${availableProviders.length > 0 ? availableProviders.join('、') : '暫無'}

      請根據上述資訊，並特別參考講師專長與課程內容的契合度來回傳建議：
      1. 建議授課對象部門 (哪些特定職能或部門最需要此課程)
      2. 建議授課講師 (請務必從現有資源清單中挑選最契合的講師姓名，並說明推薦理由；若清單中皆不契合，則推薦具體外部專家類型)
      3. 課程目標
      4. 課程大綱 (含子綱目)
      5. 訓練方法 (如：工作坊、個案演示、線上實作)
      6. 評估方式 (L1-L4 建議)
      7. 預期訓練成果 (請產出至少 5 項，其中至少 2 項必須包含可量化的數據指標)
      8. 建議時數
      
      請以繁體中文與 JSON 格式回傳：
      {
        "title": "${courseTitle}",
        "targetDepartment": "建議參與部門",
        "recommendedInstructor": "講師姓名 (推薦理由)",
        "goals": "課程目標內容",
        "outline": "課程大綱詳細內容",
        "methods": "訓練方法建議",
        "evaluation": "評估方式設計",
        "expectedResults": "預期訓練成果(含 5 項，2 項量化指標)",
        "duration": "建議授課時數"
      }
    `;
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    const text = response.text;
    
    // Improved JSON extraction
    const jsonMatch = text?.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("No JSON found in AI response:", text);
      return null;
    }
    
    try {
      return JSON.parse(jsonMatch[0]);
    } catch (e) {
      console.error("JSON parse error from AI:", e, text);
      return null;
    }
  } catch (error) {
    console.error("Course Design error:", error);
    return null;
  }
}
