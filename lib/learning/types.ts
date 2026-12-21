export type LearningStage = "diagnostic" | "explanation" | "practice" | "review";

export type LearningAction = "diagnose" | "respond";

export type LearningQuestion = {
  prompt: string;
  questionType: "short_answer" | "multiple_choice" | "worked_step";
  options?: string[];
  concept: string;
};

export type LearningEvaluation = {
  score: number;
  feedback: string;
  misconception: string | null;
  nextStep: string;
};

export type LearningSessionState = {
  subject: string;
  topic: string;
  stage: LearningStage;
  question: LearningQuestion;
  attempts: number;
  mastery: number;
  evidenceCount: number;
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
};

export type LearningRequest =
  | { action: "diagnose"; subject: string; topic: string }
  | { action: "respond"; session: LearningSessionState; answer: string };
