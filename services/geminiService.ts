
import { GoogleGenAI, Type } from "@google/genai";
import { GameDataDefinition } from '../types';

const bossSchema = {
    type: Type.OBJECT,
    properties: {
        name: { type: Type.STRING, description: "The name of the boss, which should be the same as the NPC name in the final room of the level." },
        introDialog: {
            type: Type.ARRAY,
            description: "An array of 2 short strings for the boss's introduction before the challenge begins.",
            items: { type: Type.STRING }
        },
        questions: {
            type: Type.ARRAY,
            description: "An array of 2-4 multiple-choice questions testing key concepts from this level.",
            items: {
                type: Type.OBJECT,
                properties: {
                    question: { type: Type.STRING, description: "The text of the question." },
                    options: {
                        type: Type.ARRAY,
                        description: "An array of 2-4 strings: one correct answer and plausible incorrect answers.",
                        items: { type: Type.STRING }
                    },
                    correctAnswerIndex: { type: Type.INTEGER, description: "The 0-based index of the correct answer in the 'options' array." },
                    explanation: { type: Type.STRING, description: "A brief explanation of why the correct answer is right." }
                },
                required: ["question", "options", "correctAnswerIndex", "explanation"]
            }
        },
        winDialog: {
            type: Type.ARRAY,
            description: "An array of 1-2 short, thematic strings for when the player wins. If it's the final level, it should be a triumphant game-ending message.",
            items: { type: Type.STRING }
        },
        loseDialog: {
            type: Type.ARRAY,
            description: "An array of 1-2 short, thematic, and encouraging strings for when the player loses (player will restart the level).",
            items: { type: Type.STRING }
        },
    },
    required: ["name", "introDialog", "questions", "winDialog", "loseDialog"]
};

const roomSchema = {
    type: Type.OBJECT,
    properties: {
        id: { type: Type.INTEGER, description: "A unique sequential ID for the room within this level, starting at 1." },
        isBossRoom: { type: Type.BOOLEAN, description: "Set to true only for the very last room in the level's room array." },
        npcVariant: { type: Type.INTEGER, description: "A randomly assigned number between 1 and 8 to determine the NPC's appearance." },
        gateQuestion: {
            type: Type.OBJECT,
            description: "A single multiple-choice question to unlock the door. Omit for the boss room.",
            properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswerIndex: { type: Type.INTEGER },
                explanation: { type: Type.STRING }
            },
            required: ["question", "options", "correctAnswerIndex", "explanation"]
        },
        npc: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING, description: "A creative, thematic name for the NPC." },
                dialog: {
                    type: Type.ARRAY,
                    description: "An array of 3-5 short strings. Each teaches one core concept. The last line hints at the next room/boss.",
                    items: { type: Type.STRING }
                }
            },
            required: ["name", "dialog"]
        }
    },
    required: ["id", "npc", "isBossRoom", "npcVariant"]
};

const levelSchema = {
    type: Type.OBJECT,
    properties: {
        id: { type: Type.INTEGER, description: "A unique sequential ID for the level, starting at 1." },
        title: { type: Type.STRING, description: "A short, thematic title for this level (e.g., 'The Basics', 'Advanced Techniques')." },
        rooms: {
            type: Type.ARRAY,
            description: "An array of 4-6 rooms for this level. The last room must be the boss room.",
            items: roomSchema
        },
        boss: bossSchema
    },
    required: ["id", "title", "rooms", "boss"]
};

const gameDataSchema = {
    type: Type.OBJECT,
    properties: {
        title: { type: Type.STRING, description: "A catchy, overall title for the game. Max 5 words." },
        levels: {
            type: Type.ARRAY,
            description: "An array of 2-5 levels. The content should be broken down logically across these levels.",
            items: levelSchema
        }
    },
    required: ["title", "levels"]
};

// Helper function to convert a File object to a GoogleGenAI.Part object.
async function fileToGenerativePart(file: File) {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
}

/**
 * Generates game data from a PDF file using the Gemini API.
 * @param file - The PDF file uploaded by the user.
 * @returns A promise that resolves to the structured game data.
 */
export async function generateGameDataFromPdf(file: File): Promise<GameDataDefinition> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

  const filePart = await fileToGenerativePart(file);

  const prompt = `
    You are a fun and engaging educational game designer. Your task is to transform the content of the provided document into a multi-level, pixel-art-style adventure game script.
    
    The game must be broken down into 2-5 distinct 'levels'. Each level should represent a major topic or a step up in difficulty from the last.
    Each level must contain 3-5 regular tutorial rooms, each with an NPC, followed by one final boss room. This means a total of 4 to 6 rooms per level.
    To leave a non-boss room, the player must answer a 'gatekeeper' question based on that room's content.
    The final room of EACH level must be a 'boss room'.

    CRITICAL RULE: The boss's questions for a level MUST ONLY test concepts that were explicitly taught by the NPCs in that same level. Do not include questions on topics not covered in the preceding rooms of that level.

    IMPORTANT: The goal is to create a challenging and insightful learning experience. Analyze the provided document's complexity. If the document is simple, create a simple game. If it is from an academic paper or a complex technical document, you MUST focus on the core, non-trivial concepts. Avoid generating overly simplistic or elementary-level questions and dialogue for complex source material. The game's difficulty and depth should reflect the source material's complexity.

    Based on the content from the provided file, generate a JSON object that strictly follows the provided schema.
  `;

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: [{ text: prompt }, filePart] },
        config: {
            responseMimeType: 'application/json',
            responseSchema: gameDataSchema,
        }
    });
    
    const jsonText = response.text.trim();
    const parsedData = JSON.parse(jsonText);
    
    if (!parsedData.title || !parsedData.levels || !Array.isArray(parsedData.levels) || parsedData.levels.length === 0) {
        throw new Error("Generated data is missing required fields or has an invalid structure.");
    }

    return parsedData as GameDataDefinition;

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to generate game data. The AI might be busy, or the content was unsuitable. Please try again with a different document.");
  }
}