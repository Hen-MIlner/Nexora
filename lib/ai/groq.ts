import { TUTOR_SYSTEM_PROMPT } from "./prompts";
import type { ChatMessage, TutorReply } from "./types";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "openai/gpt-oss-20b";

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
};

export class AiProviderError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

export async function generateTutorReply(
  messages: ChatMessage[],
  systemPrompt: string = TUTOR_SYSTEM_PROMPT,
  options: { json?: boolean; maxTokens?: number } = {},
): Promise<TutorReply> {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new AiProviderError("The AI tutor is not configured yet.", 503);
  }

  const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  let response: Response;

  try {
    response = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.5,
        max_completion_tokens: options.maxTokens ?? 1200,
        ...(options.json ? {
          response_format: { type: "json_object" },
          // Reasoning tokens count towards the limit, so keep them short.
          ...(model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
        } : {}),
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
      }),
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new AiProviderError("The tutor took too long to respond. Try again.", 504);
    }
    throw new AiProviderError("Could not reach the AI provider. Try again shortly.", 502);
  }

  const data = (await response.json().catch(() => ({}))) as GroqResponse;

  if (!response.ok) {
    if (response.status === 429) {
      throw new AiProviderError("The tutor is busy right now. Please try again shortly.", 429);
    }
    console.error("Groq request failed:", response.status, data.error?.message);
    throw new AiProviderError("The AI provider could not complete that request.", 502);
  }

  const reply = data.choices?.[0]?.message?.content?.trim();

  if (!reply) {
    throw new AiProviderError("The tutor returned an empty response. Try again.", 502);
  }

  return { reply };
}
