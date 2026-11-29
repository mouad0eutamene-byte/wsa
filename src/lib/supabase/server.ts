import { createClient } from "@supabase/supabase-js";
import ws from "ws";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export function supabaseServer() {
  return createClient(
    required("NEXT_PUBLIC_SUPABASE_URL"),
    required("SUPABASE_SECRET_KEY"),
    {
      auth: { persistSession: false, autoRefreshToken: false },
      // Node 20 has no native WebSocket; supabase-js Realtime needs `ws`.
      realtime: { transport: ws as unknown as typeof WebSocket },
    },
  );
}
