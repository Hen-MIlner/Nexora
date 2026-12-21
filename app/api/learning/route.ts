import { NextRequest, NextResponse } from "next/server";
import { generateTutorReply } from "@/lib/ai/groq";
import { buildNextSession, masteryLabel, clampScore } from "@/lib/learning/engine";
import type {
  LearningEvaluation,
  LearningQuestion,
  LearningRequest,
  LearningSessionState,
} from "@/lib/learning/types";
import { DIAGNOSTIC_PROMPT, RESPONSE_PROMPT } from "@/lib/ai/learning-prompts";
import type { ChatMessage } from "@/lib/ai/types";

export const runtime = "nodejs";
export const maxDuration = 30;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 && text.length <= max ? text : null;
}

function parseModelJson(reply: string): Record<string, unknown> {
  const cleaned = reply.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed: unknown = JSON.parse(cleaned);
  if (!isRecord(parsed)) throw new Error("The learning engine returned an invalid response.");
  return parsed;
}

function parseQuestion(value: unknown): LearningQuestion {
  if (!isRecord(value)) throw new Error("The learning engine did not return a question.");
  const prompt = cleanText(value.prompt, 1200);
  const concept = cleanText(value.concept, 160);
  if (!prompt || !concept) throw new Error("The learning engine returned an incomplete question.");
  return { prompt, concept, questionType: "short_answer" };
}

function parseEvaluation(value: unknown): LearningEvaluation {
  if (!isRecord(value)) throw new Error("The learning engine did not return an evaluation.");
  const score = typeof value.score === "number" && Number.isFinite(value.score)
    ? clampScore(value.score)
    : null;
  const feedback = cleanText(value.feedback, 1200);
  const nextStep = cleanText(value.nextStep, 500);
  const misconception = value.misconception === null
    ? null
    : cleanText(value.misconception, 500);
  if (score === null || !feedback || !nextStep) {
    throw new Error("The learning engine returned an incomplete evaluation.");
  }
  return { score, feedback, misconception };
}

function isSession(value: unknown): value is LearningSessionState {
  if (!isRecord(value)) return false;
  return (
    cleanText(value.subject, 80) !== null &&
    cleanText(value.topic, 120) !== null &&
    ["diagnostic", "explanation", "practice", "review"].includes(String(value.stage)) &&
    isRecord(value.question) &&
    cleanText(value.question.prompt, 1200) !== null &&
    cleanText(value.question.concept, 160) !== null &&
    typeof value.attempts === "number" && Number.isInteger(value.attempts) && value.attempts >= 0 &&
    typeof value.mastery === "number" && Number.isFinite(value.mastery) &&
    typeof value.evidenceCount === "number" && Number.isInteger(value.evidenceCount) && value.evidenceCount >= 0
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

  try {
    if (body.action === "diagnose") {
      const subject = cleanText(body.subject, 80);
      const topic = cleanText(body.topic, 120);
      if (!subject || !topic) {
        return NextResponse.json({ error: "Add a subject and topic to begin." }, { status: 400 });
      }

      const messages: ChatMessage[] = [{
        role: "user",
        content: `Subject: ${subject}\nTopic: ${topic}\nCreate the first diagnostic question.`,
      }];
      const raw = await generateTutorReply(messages, DIAGNOSTIC_PROMPT);
      const data = parseModelJson(raw.reply);
      const question = parseQuestion(data.question);
      const explanation = cleanText(data.explanation, 800) ?? "Answer in your own words. It is fine if you are unsure.";
      const nextAction = cleanText(data.nextAction, 300) ?? "Nexora will use your answer to choose what to teach next.";
      const session: LearningSessionState = {
        subject, topic, stage: "diagnostic", question, attempts: 0, mastery: 0, evidenceCount: 0,
      };
      return NextResponse.json({
        stage: "diagnostic", question, explanation, evaluation: null,
        mastery: 0, evidenceCount: 0, masteryLabel: "starting", nextAction, session,
      }, { headers: { "Cache-Control": "no-store" } });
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
          "Evaluate this answer and generate the next application question.",
        ].join("\n"),
      }];
      const raw = await generateTutorReply(messages, RESPONSE_PROMPT);
      const data = parseModelJson(raw.reply);
      const evaluation = parseEvaluation(data.evaluation);
      const question = parseQuestion(data.question);
      const explanation = cleanText(data.explanation, 1500) ?? evaluation.feedback;
      const nextAction = cleanText(data.nextAction, 300) ?? evaluation.nextStep;
      const nextSession = buildNextSession(session, evaluation);
      nextSession.question = question;
      return NextResponse.json({
        stage: "practice",
        question,
        explanation,
        evaluation,
        mastery: nextSession.mastery,
        evidenceCount: nextSession.evidenceCount,
        masteryLabel: masteryLabel(nextSession.mastery),
        nextAction,
        session: nextSession,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json({ error: "Action must be diagnose or respond." }, { status: 400 });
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
