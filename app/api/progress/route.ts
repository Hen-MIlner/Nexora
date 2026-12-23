import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: auth, error: authError } = await supabase.auth.getClaims();
    if (authError || typeof auth?.claims?.sub !== "string") {
      return NextResponse.json({ progress: [], evidence: [], guestMode: true }, { headers: { "Cache-Control": "no-store" } });
    }

    const [progressResult, evidenceResult] = await Promise.all([
      supabase.from("learning_progress").select("topic,concept,mastery_score,evidence_count,last_evidence_at").order("updated_at", { ascending: false }),
      supabase.from("learning_evidence").select("id,subject,topic,concept,question,answer,score,feedback,next_step,created_at").order("created_at", { ascending: false }).limit(40),
    ]);

    if (progressResult.error || evidenceResult.error) {
      console.error("Learning record read failed:", progressResult.error ?? evidenceResult.error);
      return NextResponse.json({ error: "NEXORA could not load your saved learning record." }, { status: 503 });
    }

    const evidence = evidenceResult.data ?? [];
    const progress = (progressResult.data ?? []).map(record => {
      const latest = evidence.find(item => item.topic === record.topic && item.concept === record.concept);
      return { ...record, subject: latest?.subject ?? "Learning", next_step: latest?.next_step ?? "Continue practising this concept." };
    });
    return NextResponse.json({ progress, evidence }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.warn("Using browser-local guest progress:", error);
    return NextResponse.json({ progress: [], evidence: [], guestMode: true }, { headers: { "Cache-Control": "no-store" } });
  }
}
