export type LearningStage = "diagnostic" | "explanation" | "practice" | "review";

export type LearningAction = "diagnose" | "respond";

export type LearningQuestion = {
  prompt: string;
  questionType: "short_answer" | "multiple_choice" | "worked_step";
  options?: string[];
  concept: string;
};

export type LearningDimension =
  | "conceptualUnderstanding"
  | "reasoning"
  | "accuracy"
  | "application";

export type LearningDimensionAssessment = {
  /** Rubric level: 0 (no evidence) to 4 (clear, transferable understanding). */
  score: number;
  /** Exact quote from the student's answer, or null when no supporting quote exists. */
  evidence: string | null;
};

export type LearningEvaluation = {
  /** Calculated by the application from the rubric dimensions, never accepted from the model. */
  score: number;
  dimensions: Record<LearningDimension, LearningDimensionAssessment>;
  demonstratedPoints: string[];
  knowledgeGaps: string[];
  feedback: string;
  misconception: string | null;
  nextStep: string;
};

export type LearningEvidenceRecord = {
  concept: string;
  evaluation: LearningEvaluation;
};

export type UnderstandingMapStatus =
  | "not_assessed"
  | "developing"
  | "secure"
  | "needs_attention";

export type UnderstandingMapNode = {
  id: string;
  label: string;
  status: UnderstandingMapStatus;
  mastery: number | null;
  evidenceCount: number;
  demonstratedPoints: string[];
  knowledgeGaps: string[];
  misconception: string | null;
};

export type UnderstandingMapEdge = {
  source: string;
  target: string;
  relation: "prerequisite" | "related";
};

export type UnderstandingMap = {
  topic: string;
  nodes: UnderstandingMapNode[];
  edges: UnderstandingMapEdge[];
};

export type LearningSessionState = {
  sessionId: string;
  subject: string;
  topic: string;
  stage: LearningStage;
  question: LearningQuestion;
  attempts: number;
  mastery: number;
  evidenceCount: number;
  evidence: LearningEvidenceRecord[];
};

export type LearningEngineResult = {
  stage: LearningStage;
  question: LearningQuestion;
  explanation: string;
  evaluation: LearningEvaluation | null;
  mastery: number;
  evidenceCount: number;
  masteryLabel: "starting" | "developing" | "secure" | "strong";
  nextAction: string;
  session: LearningSessionState;
  understandingMap: UnderstandingMap;
};

export type LearningRequest =
  | { action: "diagnose"; subject: string; topic: string }
  | { action: "respond"; session: LearningSessionState; answer: string };
