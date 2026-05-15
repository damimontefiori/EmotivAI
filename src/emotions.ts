export const localEmotionKeys = ["neutral", "happy", "sad", "angry", "surprised", "fearful", "disgusted"] as const;

export type LocalEmotionKey = (typeof localEmotionKeys)[number];

export const emotionMeta: Record<LocalEmotionKey, { label: string; apiLabel: ApiEmotionKey; color: string }> = {
  happy: { label: "Alegría", apiLabel: "alegría", color: "#119b87" },
  sad: { label: "Tristeza", apiLabel: "tristeza", color: "#4376d9" },
  angry: { label: "Enojo", apiLabel: "enojo", color: "#d55342" },
  surprised: { label: "Sorpresa", apiLabel: "sorpresa", color: "#d99021" },
  fearful: { label: "Miedo", apiLabel: "miedo", color: "#8e5cc2" },
  disgusted: { label: "Disgusto", apiLabel: "disgusto", color: "#6f8f2f" },
  neutral: { label: "Neutral", apiLabel: "neutral", color: "#596474" }
};

export const apiEmotionKeys = ["alegría", "tristeza", "enojo", "sorpresa", "miedo", "disgusto", "neutral"] as const;

export type ApiEmotionKey = (typeof apiEmotionKeys)[number];

export type ProbabilityMap = Record<LocalEmotionKey, number>;

export type ApiProbabilityMap = Record<ApiEmotionKey, number>;

export type ApiInterpretation = {
  dominantEmotion: ApiEmotionKey | "incierto";
  confidence: number;
  probabilities: ApiProbabilityMap;
  visualSignals: string[];
  explanation: string;
  caveat: string;
  rawText?: string;
  model?: string;
  capturedAt?: string;
};

export function emptyLocalProbabilities(): ProbabilityMap {
  return {
    neutral: 0,
    happy: 0,
    sad: 0,
    angry: 0,
    surprised: 0,
    fearful: 0,
    disgusted: 0
  };
}

export function emptyApiProbabilities(): ApiProbabilityMap {
  return {
    alegría: 0,
    tristeza: 0,
    enojo: 0,
    sorpresa: 0,
    miedo: 0,
    disgusto: 0,
    neutral: 0
  };
}

export function formatPercent(value: number) {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}
