import "dotenv/config";
import express from "express";

const app = express();
const port = Number(process.env.API_PORT ?? 8787);

const emotions = ["alegría", "tristeza", "enojo", "sorpresa", "miedo", "disgusto", "neutral"] as const;

type ApiEmotion = (typeof emotions)[number] | "incierto";

type EmotionInterpretation = {
  dominantEmotion: ApiEmotion;
  confidence: number;
  probabilities: Record<(typeof emotions)[number], number>;
  visualSignals: string[];
  explanation: string;
  caveat: string;
};

app.use(express.json({ limit: "8mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    model: process.env.OPENAI_MODEL ?? "gpt-5.4",
    hasApiKey: Boolean(process.env.OPENAI_API_KEY)
  });
});

app.post("/api/analyze-frame", async (req, res) => {
  const imageDataUrl = typeof req.body?.imageDataUrl === "string" ? req.body.imageDataUrl : "";

  if (!imageDataUrl.startsWith("data:image/")) {
    res.status(400).json({ error: "El frame debe llegar como data URL de imagen." });
    return;
  }

  if (!process.env.OPENAI_API_KEY) {
    res.status(503).json({
      error: "Falta OPENAI_API_KEY en .env. Copiá .env.example a .env y agregá tu clave."
    });
    return;
  }

  try {
    const model = process.env.OPENAI_MODEL ?? "gpt-5.4";
    const baseUrl = normalizeBaseUrl(process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1");
    const response = await fetch(`${baseUrl}/responses`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model,
        max_output_tokens: 650,
        instructions:
          "Sos un asistente didáctico de Computación Afectiva. Analizá solo señales faciales visibles. No diagnostiques estados internos ni verdades psicológicas. Usá lenguaje probabilístico y prudente.",
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text:
                  "Estimá la emoción facial aparente en este frame. Devolvé solamente JSON válido con esta forma: {\"dominantEmotion\":\"alegría|tristeza|enojo|sorpresa|miedo|disgusto|neutral|incierto\",\"confidence\":0.0,\"probabilities\":{\"alegría\":0.0,\"tristeza\":0.0,\"enojo\":0.0,\"sorpresa\":0.0,\"miedo\":0.0,\"disgusto\":0.0,\"neutral\":0.0},\"visualSignals\":[\"señal breve\"],\"explanation\":\"2 o 3 frases explicativas\",\"caveat\":\"frase ética breve\"}. Las probabilidades deben sumar aproximadamente 1."
              },
              {
                type: "input_image",
                image_url: imageDataUrl,
                detail: "low"
              }
            ]
          }
        ]
      })
    });

    const payload = await response.json();
    if (!response.ok) {
      const message = payload?.error?.message ?? `Error HTTP ${response.status}`;
      res.status(response.status).json({ error: message });
      return;
    }

    const outputText = extractOutputText(payload);
    const interpretation = parseInterpretation(outputText);
    res.json({
      ...interpretation,
      rawText: outputText,
      model,
      capturedAt: new Date().toISOString()
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error inesperado al consultar la API.";
    res.status(500).json({ error: message });
  }
});

app.listen(port, "127.0.0.1", () => {
  console.log(`API local escuchando en http://127.0.0.1:${port}`);
});

function normalizeBaseUrl(url: string) {
  return url.replace(/\/+$/, "");
}

function extractOutputText(payload: unknown) {
  const asRecord = payload as Record<string, unknown>;
  if (typeof asRecord.output_text === "string") {
    return asRecord.output_text;
  }

  const output = Array.isArray(asRecord.output) ? asRecord.output : [];
  const chunks: string[] = [];
  for (const item of output) {
    const content = (item as Record<string, unknown>)?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      const record = part as Record<string, unknown>;
      if (typeof record.text === "string") chunks.push(record.text);
      if (typeof record.output_text === "string") chunks.push(record.output_text);
    }
  }

  return chunks.join("\n").trim();
}

function parseInterpretation(text: string): EmotionInterpretation {
  const fallback: EmotionInterpretation = {
    dominantEmotion: "incierto",
    confidence: 0,
    probabilities: {
      alegría: 0,
      tristeza: 0,
      enojo: 0,
      sorpresa: 0,
      miedo: 0,
      disgusto: 0,
      neutral: 0
    },
    visualSignals: [],
    explanation: text || "La API no devolvió una explicación interpretable.",
    caveat: "La emoción detectada es una inferencia probabilística, no una verdad psicológica."
  };

  const jsonText = extractJson(text);
  if (!jsonText) return fallback;

  try {
    const parsed = JSON.parse(jsonText) as Partial<EmotionInterpretation>;
    const probabilities = { ...fallback.probabilities };
    const incoming = parsed.probabilities as Record<string, unknown> | undefined;
    for (const emotion of emotions) {
      const value = incoming?.[emotion];
      probabilities[emotion] = typeof value === "number" && Number.isFinite(value) ? clamp01(value) : 0;
    }

    const dominantEmotion = isApiEmotion(parsed.dominantEmotion) ? parsed.dominantEmotion : "incierto";
    return {
      dominantEmotion,
      confidence: typeof parsed.confidence === "number" ? clamp01(parsed.confidence) : 0,
      probabilities,
      visualSignals: Array.isArray(parsed.visualSignals)
        ? parsed.visualSignals.filter((item): item is string => typeof item === "string").slice(0, 6)
        : [],
      explanation: typeof parsed.explanation === "string" ? parsed.explanation : fallback.explanation,
      caveat: typeof parsed.caveat === "string" ? parsed.caveat : fallback.caveat
    };
  } catch {
    return fallback;
  }
}

function extractJson(text: string) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) return "";
  return text.slice(first, last + 1);
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function isApiEmotion(value: unknown): value is ApiEmotion {
  return value === "incierto" || emotions.includes(value as (typeof emotions)[number]);
}
