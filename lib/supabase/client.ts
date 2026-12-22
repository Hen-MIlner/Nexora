"use client";
import { createBrowserClient } from "@supabase/ssr";
let instance: ReturnType<typeof createBrowserClient>|undefined;
export function createClient(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key) throw new Error("Supabase environment variables are not configured.");
 if(!instance) instance=createBrowserClient(url,key);
 return instance;
}