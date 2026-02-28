import express from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";

const app = express();
app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: "AIzaSyANXZovQL2yXPi_gc3hZ1r_bQaTSbUkN-I" });

app.post("/detect", async (req, res) => {
  try {
    const text = req.body.text;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `
        You are a Rumor & Fake News Detection AI.
        Analyze the text and respond ONLY in clean JSON format:
        {
          "isRumor": true/false,
          "confidence": "High / Medium / Low",
          "reason": ""
        }

        Your task:
        - Detect if the text contains a rumor, misinformation, or unverified claim.
        - Consider logical evidence, factual possibility, missing verification, exaggeration.
        - If unsure, mark isRumor as false but confidence LOW.

        Text to analyze:
        "${text}"
      `,
    });

    // Extract the JSON text from model response
    let raw = response.candidates[0].content.parts[0].text;

    // Remove ```json and ```
    raw = raw.replace(/```json|```/g, "").trim();

    // Convert string JSON → real JSON
    const jsonResponse = JSON.parse(raw);

    // Send clean JSON to frontend
    res.json(jsonResponse);

  } catch (err) {
    console.error("AI Error:", err);
    res.status(500).json({ error: "AI processing failed" });
  }
});

app.listen(3000, () => {
  console.log("🛑 Rumor Detection AI Server running on http://localhost:3000");
});
