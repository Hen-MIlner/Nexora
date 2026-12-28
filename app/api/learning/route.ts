import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server";
import { AiProviderError, generateTutorReply } from "@/lib/ai/groq";
import { DIAGNOSTIC_PROMPT, HINT_PROMPT, RESPONSE_PROMPT } from "@/lib/ai/learning-prompts";
import type { ChatMessage } from "@/lib/ai/types";
import { conceptGuidance } from "@/lib/learning/concepts";
import {
  buildNextSession,
  buildUnderstandingMap,
  calculateEvaluationScore,
  masteryLabel,
} from "@/lib/learning/engine";
import type {
  LearningDimension,
  LearningDimensionAssessment,
  LearningEvaluation,
  LearningQuestion,
  LearningSessionState,
} from "@/lib/learning/types";

export const runtime = "nodejs";
// Room for one retry: each AI request can take up to 25 seconds.
export const maxDuration = 60;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= max ? text : null;
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 5).flatMap((item) => {
    const text = cleanText(item, 240);
    return text ? [text] : [];
  });
}

function parseModelJson(reply: string): Record<string, unknown> {
  const cleaned = reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1);
  const parsed: unknown = JSON.parse(cleaned);
  if (!isRecord(parsed)) throw new Error("The learning engine returned an invalid response.");
  return parsed;
}

// Ask for JSON and check it. A cut-off or malformed reply gets one more try, without the
// structured output settings in case the provider rejected those.
async function generateChecked<T>(messages: ChatMessage[], prompt: string, parse: (data: Record<string, unknown>) => T): Promise<T> {
  try {
    const { reply } = await generateTutorReply(messages, prompt, { json: true, maxTokens: 3000 });
    return parse(parseModelJson(reply));
  } catch (error) {
    // Being rate limited, timing out or missing a key will not be fixed by asking again.
    if (error instanceof AiProviderError && error.status !== 502) throw error;
    console.warn("Retrying the learning step after a bad AI reply:", error);
    const { reply } = await generateTutorReply(messages, prompt, { maxTokens: 3000 });
    return parse(parseModelJson(reply));
  }
}

function parseQuestion(value: unknown): LearningQuestion {
  if (!isRecord(value)) throw new Error("The learning engine did not return a question.");
  const prompt = cleanText(value.prompt, 1200);
  const concept = cleanText(value.concept, 160);
  if (!prompt || !concept) throw new Error("The learning engine returned an incomplete question.");
  return { prompt, concept, questionType: "short_answer" };
}

const DIMENSIONS: LearningDimension[] = [
  "conceptualUnderstanding",
  "reasoning",
  "accuracy",
  "application",
];

function parseDimension(value: unknown, answer: string): LearningDimensionAssessment {
  if (!isRecord(value) || typeof value.score !== "number" || !Number.isInteger(value.score) || value.score < 0 || value.score > 4) {
    throw new Error("The learning engine returned an invalid rubric score.");
  }

  let evidence: string | null = null;
  if (typeof value.evidence === "string") {
    const quote = cleanText(value.evidence, 500);
    // Only keep evidence that appears verbatim in the submitted answer.
    if (quote && answer.includes(quote)) evidence = quote;
  }

  return { score: value.score, evidence };
}

function parseEvaluation(value: unknown, answer: string): LearningEvaluation {
  if (!isRecord(value) || !isRecord(value.dimensions)) {
    throw new Error("The learning engine did not return a rubric evaluation.");
  }

  const rawDimensions = value.dimensions;
  const dimensions = Object.fromEntries(
    DIMENSIONS.map((key) => [key, parseDimension(rawDimensions[key], answer)]),
  ) as Record<LearningDimension, LearningDimensionAssessment>;
  const feedback = cleanText(value.feedback, 1200);
  const nextStep = cleanText(value.nextStep, 500);
  const misconception = value.misconception === null ? null : cleanText(value.misconception, 500);
  if (!feedback || !nextStep) throw new Error("The learning engine returned incomplete feedback.");

  return {
    score: calculateEvaluationScore(dimensions),
    dimensions,
    demonstratedPoints: cleanStringList(value.demonstratedPoints),
    knowledgeGaps: cleanStringList(value.knowledgeGaps),
    feedback,
    misconception,
    nextStep,
  };
}

function isEvidenceRecord(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.evaluation)) return false;
  const evaluation = value.evaluation;
  return (
    cleanText(value.concept, 160) !== null &&
    typeof evaluation.score === "number" && Number.isFinite(evaluation.score) &&
    Array.isArray(evaluation.demonstratedPoints) && evaluation.demonstratedPoints.every((item) => typeof item === "string") &&
    Array.isArray(evaluation.knowledgeGaps) && evaluation.knowledgeGaps.every((item) => typeof item === "string") &&
    (evaluation.misconception === null || typeof evaluation.misconception === "string")
  );
}

function isSession(value: unknown): value is LearningSessionState {
  if (!isRecord(value) || !isRecord(value.question)) return false;
  return (
    typeof value.sessionId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.sessionId) &&
    cleanText(value.subject, 80) !== null &&
    cleanText(value.topic, 120) !== null &&
    ["diagnostic", "explanation", "practice", "review"].includes(String(value.stage)) &&
    cleanText(value.question.prompt, 1200) !== null &&
    cleanText(value.question.concept, 160) !== null &&
    typeof value.attempts === "number" && Number.isInteger(value.attempts) && value.attempts >= 0 &&
    typeof value.mastery === "number" && Number.isFinite(value.mastery) &&
    typeof value.evidenceCount === "number" && Number.isInteger(value.evidenceCount) && value.evidenceCount >= 0 &&
    Array.isArray(value.evidence) && value.evidence.length <= 100 && value.evidence.every(isEvidenceRecord)
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a valid JSON request." }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json({ error: "The request body is invalid." }, { status: 400 });
  }

  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> | null = null;
  let signedIn = false;
  try {
    supabase = await createSupabaseServerClient();
    const { data: authData, error: authError } = await supabase.auth.getClaims();
    signedIn = !authError && typeof authData?.claims?.sub === "string";
  } catch (error) {
    // Guest learning remains available when no account or Supabase session exists.
    console.warn("Supabase session unavailable; using guest learning mode.", error);
  }

  try {
    if (body.action === "diagnose") {
      const subject = cleanText(body.subject, 80);
      const topic = cleanText(body.topic, 120);
      if (!subject || !topic) {
        return NextResponse.json({ error: "Add a subject and topic to begin." }, { status: 400 });
      }

      const messages: ChatMessage[] = [{
        role: "user",
        content: `Subject: ${subject}\nTopic: ${topic}\nCreate the first diagnostic question.${conceptGuidance(subject)}`,
      }];
      const { data, question } = await generateChecked(messages, DIAGNOSTIC_PROMPT, data => ({ data, question: parseQuestion(data.question) }));
      const explanation = cleanText(data.explanation, 800) ?? "Answer in your own words. It is fine if you are unsure.";
      const nextAction = cleanText(data.nextAction, 300) ?? "Nexora will use your answer to choose what to teach next.";
      const session: LearningSessionState = {
        sessionId: randomUUID(), subject, topic, stage: "diagnostic", question, attempts: 0, mastery: 0, evidenceCount: 0, evidence: [],
      };
      return NextResponse.json({
        stage: "diagnostic", question, explanation, evaluation: null,
        mastery: 0, evidenceCount: 0, masteryLabel: "starting", nextAction, session,
        understandingMap: buildUnderstandingMap(topic, []),
      }, { headers: { "Cache-Control": "no-store" } });
    }

    if (body.action === "hint") {
      const level = body.level;
      if (!isSession(body.session) || (level !== 1 && level !== 2 && level !== 3)) {
        return NextResponse.json({ error: "A valid learning session and hint level are required." }, { status: 400 });
      }
      const session = body.session;
      const attempt = cleanText(body.attempt, 3000);
      const messages: ChatMessage[] = [{
        role: "user",
        content: [
          `Subject: ${session.subject}`,
          `Topic: ${session.topic}`,
          `Question: ${session.question.prompt}`,
          `Hint level: ${level}`,
          `Student attempt so far: ${attempt ?? "nothing yet"}`,
        ].join("\n"),
      }];
      const { reply } = await generateTutorReply(messages, HINT_PROMPT);
      return NextResponse.json({ hint: reply.slice(0, 800) }, { headers: { "Cache-Control": "no-store" } });
    }

    if (body.action === "respond") {
      if (!isSession(body.session) || !cleanText(body.answer, 3000)) {
        return NextResponse.json({ error: "A valid learning session and answer are required." }, { status: 400 });
      }
      const session = body.session;
      const answer = cleanText(body.answer, 3000)!;
      const messages: ChatMessage[] = [{
        role: "user",
        content: [
          `Subject: ${session.subject}`,
          `Topic: ${session.topic}`,
          `Question: ${session.question.prompt}`,
          `Concept being checked: ${session.question.concept}`,
          `Student answer: ${answer}`,
          "Evaluate this answer using the four-dimension rubric and generate the next application question." + conceptGuidance(session.subject),
        ].join("\n"),
      }];
      const { data, evaluation, question } = await generateChecked(messages, RESPONSE_PROMPT, data => ({
        data, evaluation: parseEvaluation(data.evaluation, answer), question: parseQuestion(data.question),
      }));
      const explanation = cleanText(data.explanation, 1500) ?? evaluation.feedback;
      const nextAction = cleanText(data.nextAction, 300) ?? evaluation.nextStep;
      let savedProgress: unknown = null;
      let saveError: { message?: string } | null = null;
      if (supabase && signedIn) {
        const result = await supabase.rpc("record_learning_evidence", {
          p_session_id: session.sessionId,
          p_subject: session.subject,
          p_topic: session.topic,
          p_concept: session.question.concept,
          p_question: session.question.prompt,
          p_answer: answer,
          p_score: evaluation.score,
          p_dimensions: evaluation.dimensions,
          p_demonstrated_points: evaluation.demonstratedPoints,
          p_knowledge_gaps: evaluation.knowledgeGaps,
          p_feedback: evaluation.feedback,
          p_misconception: evaluation.misconception,
          p_next_step: evaluation.nextStep,
        });
        savedProgress = result.data;
        saveError = result.error;
      }
      if (saveError) {
        console.error("Learning evidence save failed:", saveError);
        return NextResponse.json({ error: "Your answer was assessed but could not be saved. Please try submitting it again." }, { status: 503 });
      }
      const saved = Array.isArray(savedProgress) ? savedProgress[0] : savedProgress;
      const nextSession = buildNextSession(session, evaluation);
      if (saved && typeof saved === "object") {
        const savedRecord = saved as { mastery_score: number; evidence_count: number; last_evidence_at?: string };
        nextSession.mastery = Number(savedRecord.mastery_score);
        nextSession.evidenceCount = Number(savedRecord.evidence_count);
      }
      nextSession.question = question;
      const understandingMap = buildUnderstandingMap(session.topic, nextSession.evidence);
      return NextResponse.json({
        stage: "practice", question, explanation, evaluation,
        mastery: nextSession.mastery, evidenceCount: nextSession.evidenceCount,
        masteryLabel: masteryLabel(nextSession.mastery), nextAction, session: nextSession,
        understandingMap, savedAt: saved && typeof saved === "object" ? (saved as { last_evidence_at?: string }).last_evidence_at : undefined,
        guestMode: !saved,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json({ error: "Action must be diagnose, hint or respond." }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && "status" in error && typeof error.status === "number") {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Learning engine error:", error);
    return NextResponse.json(
      { error: "Nexora could not complete that learning step. Please try again." },
      { status: 502 },
    );
  }
}
