import "server-only";
import { createClient } from "@/lib/supabase/server";

export type WeightPoint = { date: string; kg: number; source: "client" | "dieteticien" };

export async function getWeights(clientId: string): Promise<WeightPoint[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("weight_entries").select("measured_at, kg, source").eq("client_id", clientId).order("measured_at").order("created_at");
  return (data ?? []).map((w) => ({ date: w.measured_at, kg: Number(w.kg), source: w.source }));
}

export async function getAssessments(clientId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("assessments").select("id, notes, created_at").eq("client_id", clientId).order("created_at", { ascending: false });
  return data ?? [];
}
