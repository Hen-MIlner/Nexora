import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
 try {
  const key=process.env.GROQ_API_KEY;
  if(!key)return NextResponse.json({error:"AI tutor is not connected yet. Add GROQ_API_KEY to the server environment."},{status:503});
  const body=await request.json();
  if(!Array.isArray(body?.messages)||body.messages.length<1||body.messages.length>20||body.messages.some((m: {role?:string;content?:string})=>!['user','assistant'].includes(m?.role||'')||typeof m?.content!=="string"||m.content.length>6000))return NextResponse.json({error:"Please send 1–20 valid messages, each under 6,000 characters."},{status:400});
  const upstream=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.GROQ_MODEL||"openai/gpt-oss-20b",temperature:0.5,max_completion_tokens:1200,messages:[{role:"system",content:"You are Nexora, a thoughtful learning tutor. Help students understand ideas rather than simply giving answers. Explain in manageable steps, use examples, and adapt to the student's level. Be encouraging but never patronising. Teach the reasoning."},...body.messages]})});
  const data=await upstream.json();if(!upstream.ok)return NextResponse.json({error:data?.error?.message||"The AI provider returned an error."},{status:upstream.status===429?429:502});
  const reply=data?.choices?.[0]?.message?.content;if(typeof reply!=="string")return NextResponse.json({error:"The tutor returned an empty response."},{status:502});return NextResponse.json({reply});
 }catch{return NextResponse.json({error:"Something went wrong while contacting the tutor."},{status:500});}
}
