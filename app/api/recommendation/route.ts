import { NextRequest, NextResponse } from "next/server";
import { generateTutorReply } from "@/lib/ai/groq";
import type { ChatMessage } from "@/lib/ai/types";
export const runtime = "nodejs";
export const maxDuration = 30;
type NodeInput = { id: string; label: string; mastery: number | null; status: string; evidenceCount: number };
function isRecord(v: unknown): v is Record<string, unknown> { return typeof v === "object" && v !== null && !Array.isArray(v); }
function textValue(v: unknown, max: number): string | null { if (typeof v !== "string") return null; const s=v.trim(); return s && s.length<=max ? s : null; }
function parseReply(reply: string): Record<string, unknown> {
  const cleaned=reply.trim().replace(/^\`\`\`(?:json)?\s*/i,"").replace(/\s*\`\`\`$/,"");
  const parsed: unknown=JSON.parse(cleaned); if(!isRecord(parsed)) throw new Error("Invalid AI recommendation"); return parsed;
}
export async function POST(request: NextRequest) {
  let body: unknown; try { body=await request.json(); } catch { return NextResponse.json({error:"Send valid JSON."},{status:400}); }
  if(!isRecord(body)||!Array.isArray(body.nodes)||body.nodes.length<1||body.nodes.length>20) return NextResponse.json({error:"Provide between 1 and 20 concepts."},{status:400});
  const nodes: NodeInput[]=body.nodes.flatMap((item):NodeInput[]=>{
    if(!isRecord(item)) return [];
    const id=textValue(item.id,80), label=textValue(item.label,120);
    const mastery=item.mastery===null?null:typeof item.mastery==="number"&&Number.isFinite(item.mastery)?Math.max(0,Math.min(100,item.mastery)):null;
    const evidenceCount=typeof item.evidenceCount==="number"&&Number.isInteger(item.evidenceCount)?Math.max(0,item.evidenceCount):0;
    return id&&label?[{id,label,mastery,status:textValue(item.status,40)??"not_assessed",evidenceCount}]:[];
  });
  if(!nodes.length) return NextResponse.json({error:"No valid concepts were supplied."},{status:400});
  const assessed=nodes.filter(n=>n.mastery!==null);
  const focus=[...(assessed.length?assessed:nodes)].sort((a,b)=>(a.mastery??-1)-(b.mastery??-1))[0];
  const fallback={concept:focus.label,mastery:focus.mastery,recommendation:`Focus on ${focus.label}.`,explanation:focus.mastery===null?"This concept has no practice evidence yet. Start with a short diagnostic so NEXORA can establish a baseline.":`This is the lowest-scoring assessed concept, with ${focus.evidenceCount} evidence item(s). Strengthening it may make the next connected topic easier.`,exercise:focus.mastery===null?"Complete one diagnostic question and explain your reasoning.":`Try a worked example involving ${focus.label}, then explain why each step is valid.`,source:"fallback" as const};
  try {
    const messages:ChatMessage[]=[{role:"user",content:["Choose the next learning move using only this evidence: "+JSON.stringify(nodes),"Return JSON only with keys recommendation (short heading), explanation (two concise evidence-grounded sentences), exercise (one concrete task).","Do not invent scores, mastery or concept relationships. For an unassessed concept, recommend a diagnostic.","Use age-appropriate language."].join("\n")}];
    const ai=await generateTutorReply(messages,"You are NEXORA's adaptive learning planner. Be concise, evidence-led and accurate. Output valid JSON only.");
    const parsed=parseReply(ai.reply);
    return NextResponse.json({...fallback,recommendation:textValue(parsed.recommendation,120)??fallback.recommendation,explanation:textValue(parsed.explanation,500)??fallback.explanation,exercise:textValue(parsed.exercise,300)??fallback.exercise,source:"ai"},{headers:{"Cache-Control":"no-store"}});
  } catch(error) { console.error("Recommendation generation failed:",error); return NextResponse.json(fallback,{headers:{"Cache-Control":"no-store"}}); }
}
