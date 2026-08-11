import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";

type FnName = keyof Database["public"]["Functions"];

/**
 * Thin typed wrapper over supabase.rpc that unwraps { data, error }.
 * All page-level reads/writes go through the existing DB functions.
 */
export async function rpc<T = unknown>(fn: FnName, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw error;
  return data as T;
}
