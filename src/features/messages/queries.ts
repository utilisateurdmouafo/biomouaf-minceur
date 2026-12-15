import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Message = { id: string; sender_id: string; body: string; created_at: string };

/** Messages d'une conversation ; les marque comme lus pour l'utilisateur. */
export async function getMessages(clientId: string): Promise<Message[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("messages").select("id, sender_id, body, created_at").eq("client_id", clientId).order("created_at").limit(500);
  await supabase.rpc("mark_messages_read", { p_client: clientId });
  return data ?? [];
}
