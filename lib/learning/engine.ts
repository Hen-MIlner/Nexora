import type {
  LearningDimension,
  LearningEvaluation,
  LearningEvidenceRecord,
  LearningSessionState,
  UnderstandingMap,
  UnderstandingMapNode,
} from "./types";

const DIMENSION_WEIGHTS: Record<LearningDimension, number> = {
  conceptualUnderstanding: 0.3,
  reasoning: 0.3,
  accuracy: 0.25,
  application: 0.15,
};

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Convert the four-level evidence rubric into a 0-100 display score. */
export function calculateEvaluationScore(
  dimensions: LearningEvaluation["dimensions"],
): number {
  const weightedLevel = (Object.keys(DIMENSION_WEIGHTS) as LearningDimension[])
    .reduce((total, key) => total + dimensions[key].score * DIMENSION_WEIGHTS[key], 0);
  return clampScore((weightedLevel / 4) * 100);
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
  const evidence = [...previous.evidence, {
    concept: previous.question.concept,
    evaluation,
  }];

  return {
    ...previous,
    stage: "practice",
    attempts: previous.attempts + 1,
    evidenceCount,
    evidence,
    mastery: updateMastery(previous.mastery, evaluation.score, evidenceCount),
  };
}

function conceptId(label: string): string {
  return label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "concept";
}

function unique(items: string[]): string[] {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

function nodeStatus(mastery: number | null): UnderstandingMapNode["status"] {
  if (mastery === null) return "not_assessed";
  if (mastery >= 70) return "secure";
  if (mastery >= 40) return "developing";
  return "needs_attention";
}

/** Build map nodes only from recorded answer evaluations; relationships are never guessed. */
export function buildUnderstandingMap(
  topic: string,
  evidence: LearningEvidenceRecord[],
): UnderstandingMap {
  const grouped = new Map<string, LearningEvidenceRecord[]>();
  for (const record of evidence) {
    const key = record.concept.trim().toLowerCase();
    if (!key) continue;
    grouped.set(key, [...(grouped.get(key) ?? []), record]);
  }

  const nodes: UnderstandingMapNode[] = [...grouped.values()].map((records) => {
    const label = records[0].concept;
    const mastery = clampScore(
      records.reduce((total, record) => total + record.evaluation.score, 0) / records.length,
    );
    const demonstratedPoints = unique(records.flatMap((record) => record.evaluation.demonstratedPoints));
    const knowledgeGaps = unique(records.flatMap((record) => record.evaluation.knowledgeGaps));
    const misconceptions = unique(records.map((record) => record.evaluation.misconception ?? ""));

    return {
      id: conceptId(label),
      label,
      status: nodeStatus(mastery),
      mastery,
      evidenceCount: records.length,
      demonstratedPoints,
      knowledgeGaps,
      misconception: misconceptions[0] ?? null,
    };
  });

  return {
    topic,
    nodes,
    // Edges will be added only when a prerequisite/relationship is supported by curriculum data.
    edges: [],
  };
}
