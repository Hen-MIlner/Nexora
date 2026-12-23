import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {generateTutorReply} from "@/lib/ai/groq";
import type {ChatMessage} from "@/lib/ai/types";
export const runtime="nodejs";export const maxDuration=30;
type Row={topic:string;concept:string;mastery_score:number;evidence_count:number};
function isRecord(v:unknown):v is Record<string,unknown>{return typeof v==="object"&&v!==null&&!Array.isArray(v);}
function clean(v:unknown,max:number){if(typeof v!=="string")return null;const s=v.trim();return s&&s.length<=max?s:null;}
function parse(reply:string){const fence=String.fromCharCode(96).repeat(3);let cleaned=reply.trim();if(cleaned.startsWith(fence))cleaned=cleaned.slice(3).replace(/^json\s*/i,"");if(cleaned.endsWith(fence))cleaned=cleaned.slice(0,-3).trim();const value:unknown=JSON.parse(cleaned);if(!isRecord(value))throw new Error("Invalid recommendation");return value;}
export async function POST(){
 try{
  const supabase=await createClient();const {data:auth,error:authError}=await supabase.auth.getClaims();
  if(authError||typeof auth?.claims?.sub!=="string")return NextResponse.json({concept:"your first topic",topic:"",mastery:null,recommendation:"Start with a short diagnostic.",explanation:"Choose a topic and answer the first question to establish your starting point.",exercise:"Open Start learning, choose a subject and topic, then explain your thinking.",source:"fallback",guestMode:true},{headers:{"Cache-Control":"no-store"}});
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
 }catch(error){console.warn("Using guest recommendation fallback:",error);return NextResponse.json({concept:"your first topic",topic:"",mastery:null,recommendation:"Start with a short diagnostic.",explanation:"Choose a topic and answer the first question to establish your starting point.",exercise:"Open Start learning, choose a subject and topic, then explain your thinking.",source:"fallback",guestMode:true},{headers:{"Cache-Control":"no-store"}});}
}