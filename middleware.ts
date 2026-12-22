import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";
export async function middleware(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key) return NextResponse.next({request});
 let response=NextResponse.next({request});
 const supabase=createServerClient(url,key,{cookies:{
  getAll(){return request.cookies.getAll();},
  setAll(items,headers){items.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});items.forEach(({name,value,options})=>response.cookies.set(name,value,options));Object.entries(headers).forEach(([k,v])=>response.headers.set(k,v));}
 }});
 const {data}=await supabase.auth.getClaims();
 const signedIn=typeof data?.claims?.sub==="string";
 const path=request.nextUrl.pathname;
 if(!signedIn&&path!=="/login"&&!path.startsWith("/auth/callback")){const target=request.nextUrl.clone();target.pathname="/login";target.search="";return NextResponse.redirect(target);}
 if(signedIn&&path==="/login"){const target=request.nextUrl.clone();target.pathname="/";target.search="";return NextResponse.redirect(target);}
 return response;
}
export const config={matcher:["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]};