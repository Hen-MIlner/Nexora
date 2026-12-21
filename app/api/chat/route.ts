import { NextRequest, NextResponse } from "next/server";
import { AiProviderError, generateTutorReply } from "@/lib/ai/groq";
import type { ChatMessage } from "@/lib/ai/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 6_000;
const MAX_TOTAL_LENGTH = 30_000;

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;

  const message = value as Record<string, unknown>;
  return (
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string" &&
    message.content.trim().length > 0 &&
    message.content.length <= MAX_MESSAGE_LENGTH
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  const messages = (body as { messages?: unknown } | null)?.messages;

  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > MAX_MESSAGES ||
    !messages.every(isChatMessage)
  ) {
    return NextResponse.json(
      { error: `Send between 1 and ${MAX_MESSAGES} valid messages. Each message must be under ${MAX_MESSAGE_LENGTH.toLocaleString()} characters.` },
      { status: 400 },
    );
  }

  const conversation = messages as ChatMessage[];
  const totalLength = conversation.reduce((total, message) => total + message.content.length, 0);

  if (totalLength > MAX_TOTAL_LENGTH) {
    return NextResponse.json({ error: "This conversation is too long. Start a new chat." }, { status: 413 });
  }

  if (conversation[conversation.length - 1].role !== "user") {
    return NextResponse.json({ error: "The latest message must be from the student." }, { status: 400 });
  }

  try {
    const result = await generateTutorReply(conversation);
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AiProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("Unexpected tutor route error:", error);
    return NextResponse.json(
      { error: "Something went wrong while preparing the tutor response." },
      { status: 500 },
    );
  }
}
