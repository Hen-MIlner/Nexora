import type {
  LearningEvaluation,
  LearningSessionState,
} from "./types";

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function updateMastery(previous: number, score: number, evidenceCount: number): number {
  // New evidence matters, but each later attempt has a smaller effect.
  const weight = Math.max(0.18, 0.42 / Math.sqrt(Math.max(1, evidenceCount)));
  return clampScore(previous * (1 - weight) + score * weight);
}

export function masteryLabel(score: number): "starting" | "developing" | "secure" | "strong" {
  if (score >= 85) return "strong";
  if (score >= 70) return "secure";
  if (score >= 40) return "developing";
  return "starting";
}

export function buildNextSession(
  previous: LearningSessionState,
  evaluation: LearningEvaluation,
): LearningSessionState {
  const evidenceCount = previous.evidenceCount + 1;
  return {
    ...previous,
    stage: "practice",
    attempts: previous.attempts + 1,
    evidenceCount,
    mastery: updateMastery(previous.mastery, evaluation.score, evidenceCount),
  };
}
