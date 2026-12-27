import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {generateTutorReply} from "@/lib/ai/groq";
import type {ChatMessage} from "@/lib/ai/types";
export const runtime="nodejs";export const maxDuration=30;
type Row={topic:string;concept:string;mastery_score:number;evidence_count:number;subject?:string};
function isRecord(v:unknown):v is Record<string,unknown>{return typeof v==="object"&&v!==null&&!Array.isArray(v);}
function clean(v:unknown,max:number){if(typeof v!=="string")return null;const s=v.trim();return s&&s.length<=max?s:null;}
function parse(reply:string){const fence=String.fromCharCode(96).repeat(3);let cleaned=reply.trim();if(cleaned.startsWith(fence))cleaned=cleaned.slice(3).replace(/^json\s*/i,"");if(cleaned.endsWith(fence))cleaned=cleaned.slice(0,-3).trim();const value:unknown=JSON.parse(cleaned);if(!isRecord(value))throw new Error("Invalid recommendation");return value;}
// Guest progress lives in the browser, so it arrives in the request. Guests get the rule-based
// recommendation only: this text is untrusted and is never sent to the AI provider.
async function guestRecommendation(request:Request){
 const body:unknown=await request.json().catch(()=>null);
 const list=isRecord(body)&&Array.isArray(body.progress)?body.progress.slice(0,100):[];
 const rows=list.flatMap((item):Row[]=>{
  if(!isRecord(item))return [];
  const topic=clean(item.topic,120),concept=clean(item.concept,160),mastery=item.mastery_score,count=item.evidence_count;
  if(!topic||!concept||typeof mastery!=="number"||!Number.isFinite(mastery)||mastery<0||mastery>100||typeof count!=="number"||!Number.isInteger(count)||count<1)return [];
  return [{topic,concept,mastery_score:mastery,evidence_count:count,subject:clean(item.subject,80)??"Learning"}];
 }).sort((a,b)=>a.mastery_score-b.mastery_score);
 const focus=rows[0];
 const result=focus
  ?{concept:focus.concept,topic:focus.topic,subject:focus.subject,mastery:focus.mastery_score,recommendation:`Focus on ${focus.concept}.`,explanation:`Your practice so far shows ${focus.evidence_count} evidence item(s) for ${focus.concept} in ${focus.topic}. Strengthening this concept is the next useful step.`,exercise:`Try a worked example involving ${focus.concept}, then explain why each step is valid.`}
  :{concept:"your first topic",topic:"",mastery:null,recommendation:"Start with a short diagnostic.",explanation:"Choose a topic and answer the first question to establish your starting point.",exercise:"Open Start learning, choose a subject and topic, then explain your thinking."};
 return NextResponse.json({...result,source:"fallback",guestMode:true},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
 const fallbackRequest=request.clone();
 try{
  const supabase=await createClient();const {data:auth,error:authError}=await supabase.auth.getClaims();
  if(authError||typeof auth?.claims?.sub!=="string")return guestRecommendation(request);
  const {data,error}=await supabase.from("learning_progress").select("topic,concept,mastery_score,evidence_count").order("mastery_score",{ascending:true}).limit(20);
  if(error)throw error;const rows=(data??[]) as Row[];
  if(!rows.length)return NextResponse.json({concept:"your first topic",topic:"",mastery:null,recommendation:"Start with a short diagnostic.",explanation:"NEXORA has not recorded any practice evidence yet. Choose a topic and answer the first question to establish your starting point.",exercise:"Open Start learning, choose a subject and topic, then explain your thinking.",source:"fallback"},{headers:{"Cache-Control":"no-store"}});
  const focus=rows[0];
  const {data:latestEvidence}=await supabase.from("learning_evidence").select("subject").eq("topic",focus.topic).eq("concept",focus.concept).order("created_at",{ascending:false}).limit(1).maybeSingle();
  const fallback={concept:focus.concept,topic:focus.topic,subject:latestEvidence?.subject??"Learning",mastery:Number(focus.mastery_score),recommendation:`Focus on ${focus.concept}.`,explanation:`Your saved record shows ${focus.evidence_count} evidence item(s) for ${focus.concept} in ${focus.topic}. Strengthening this concept is the next useful step.`,exercise:`Try a worked example involving ${focus.concept}, then explain why each step is valid.`,source:"fallback" as const};
  try{
   const messages:ChatMessage[]=[{role:"user",content:["Choose the next learning move using only these saved student progress records: "+JSON.stringify(rows),"Return JSON only with keys recommendation, explanation, exercise.","Do not invent scores, mastery or concept relationships. Use age-appropriate language."].join("\n")}];
   const ai=await generateTutorReply(messages,"You are NEXORA's adaptive learning planner. Be concise, evidence-led and accurate. Output valid JSON only.");
   const parsed=parse(ai.reply);
   return NextResponse.json({...fallback,recommendation:clean(parsed.recommendation,120)??fallback.recommendation,explanation:clean(parsed.explanation,500)??fallback.explanation,exercise:clean(parsed.exercise,300)??fallback.exercise,source:"ai"},{headers:{"Cache-Control":"no-store"}});
  }catch(error){console.error("Recommendation generation failed:",error);return NextResponse.json(fallback,{headers:{"Cache-Control":"no-store"}});}
 }catch(error){console.warn("Using guest recommendation fallback:",error);return guestRecommendation(fallbackRequest);}
}
