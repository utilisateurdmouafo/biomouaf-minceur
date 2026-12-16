import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Interrupteur « exemples » de Réglages (témoignages, créneaux pris, espaces vides). */
export const showExamples = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("show_example_testimonials").single();
  return !!data?.show_example_testimonials;
});
