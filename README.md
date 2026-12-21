# Nexora

**An AI that teaches, not just answers.**

Nexora is an AI-powered learning workspace for secondary-school students. Its central feature is the **Understanding Engine**: a learning loop that diagnoses what a student knows, evaluates their reasoning, explains gaps and adapts the next question.

## Understanding Engine foundation

The first engine endpoint is `POST /api/learning`.

### Start a diagnostic session

```json
{
  "action": "diagnose",
  "subject": "Mathematics",
  "topic": "Linear equations"
}
```

The response contains a diagnostic question and a session object. Keep that session object and send it back with the student's answer.

### Respond to a question

```json
{
  "action": "respond",
  "session": {
    "subject": "Mathematics",
    "topic": "Linear equations",
    "stage": "diagnostic",
    "question": {
      "prompt": "Solve 2x + 3 = 11. Explain your first step.",
      "questionType": "short_answer",
      "concept": "isolating the variable"
    },
    "attempts": 0,
    "mastery": 0,
    "evidenceCount": 0
  },
  "answer": "I subtract 3 from both sides first."
}
```

The response includes feedback on the reasoning, a misconception when one is identified, an application question, and an updated mastery estimate. Mastery is an estimate based on answer evidence; it is not a formal grade.

## Technology

- Next.js and TypeScript
- Groq for server-side AI inference
- Supabase is planned for persistent student learning data
- Vercel for deployment

## Environment

Copy `.env.example` into your local environment and configure `GROQ_API_KEY`. The API key must remain server-side and must never use a `NEXT_PUBLIC_` prefix.

## Current limitations

- Learning sessions are currently stateless on the server; the client must retain and return the session object.
- Mastery updates are in-memory calculations returned with each response. Persistent evidence, authentication, rate limiting and database-backed session ownership are not implemented yet.
- The existing chat tutor remains a separate endpoint at `/api/chat`.
- Configure a Groq key before testing live AI responses.
