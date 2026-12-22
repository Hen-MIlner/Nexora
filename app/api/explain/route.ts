import { NextRequest, NextResponse } from "next/server";
import { AiProviderError, generateTutorReply } from "@/lib/ai/groq";
import type { ChatMessage } from "@/lib/ai/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_EXPLANATION_LENGTH = 3000;
const EXPLAIN_SYSTEM_PROMPT = `You are NEXORA's Explain It Back reviewer for secondary-school students. Review the student's explanation of a concept. Be encouraging but precise. Identify what they explained correctly, one important detail that is missing or unclear (only if genuinely missing), and one useful next step. Do not invent mistakes or claim mastery from one explanation. Do not simply give a grade. Use age-appropriate language and concise plain text with these headings: WHAT YOU EXPLAINED WELL, WHAT TO STRENGTHEN, NEXT STEP. If the explanation is too short to assess, say what extra detail is needed. Never provide the complete answer in place of teaching.`;

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "A valid explanation is required." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const subject = typeof input.subject === "string" ? input.subject.trim().slice(0, 80) : "";
  const topic = typeof input.topic === "string" ? input.topic.trim().slice(0, 120) : "";
  const explanation = typeof input.explanation === "string" ? input.explanation.trim() : "";

  if (!subject || !topic || !explanation) {
    return NextResponse.json({ error: "Subject, topic and explanation are required." }, { status: 400 });
  }
  if (explanation.length > MAX_EXPLANATION_LENGTH) {
    return NextResponse.json({ error: "Keep your explanation under 3,000 characters." }, { status: 413 });
  }

  const messages: ChatMessage[] = [{
    role: "user",
    content: `Subject: ${subject}
Concept: ${topic}

Student explanation:
${explanation}`,
  }];

  try {
    const result = await generateTutorReply(messages, EXPLAIN_SYSTEM_PROMPT);
    return NextResponse.json({ topic, feedback: result.reply }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AiProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Explain It Back route error:", error);
    return NextResponse.json({ error: "NEXORA could not review that explanation. Please try again." }, { status: 500 });
  }
}
