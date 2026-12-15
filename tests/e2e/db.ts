import postgres from "postgres";

/** Accès direct à la base locale pour préparer les données des tests e2e. */
export const sql = postgres(process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres", { max: 2, idle_timeout: 5 });

export const SEED = {
  boutiqueYaounde: "00000000-0000-0000-0000-0000000000b1",
  zoneYaoundeProche: "00000000-0000-0000-0000-0000000000e1",
  zoneBafoussamAgence: "00000000-0000-0000-0000-0000000000e4",
  pickupOdza: "",
  product1: "00000000-0000-0000-0000-0000000000f1",
  livreur: "00000000-0000-0000-0000-0000000000d4",
};

const E2E_CLIENT = "00000000-0000-0000-0000-00000000e2e1";

/** Crée une commande du client e2e et renvoie son id. */
export async function createOrder(opts: { mode?: "livraison" | "retrait"; zoneId?: string; pickupId?: string } = {}): Promise<{ id: string; number: number }> {
  await sql`insert into auth.users (id, phone) values (${E2E_CLIENT}, '237699999001') on conflict (id) do nothing`;
  await sql`update profiles set full_name = 'Client E2E' where id = ${E2E_CLIENT}`;
  await sql`update stock set qty = greatest(qty, 20) where product_id = ${SEED.product1}`;
  const mode = opts.mode ?? "livraison";
  let pickupId = opts.pickupId ?? null;
  if (mode === "retrait" && !pickupId) [{ id: pickupId }] = await sql`select id from pickup_points where boutique_id = ${SEED.boutiqueYaounde} limit 1`;
  const code = `E2E-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const [{ id }] = await sql.begin(async (tx) => {
    await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${JSON.stringify({ sub: E2E_CLIENT, role: "authenticated" })}, true)`;
    return tx`select place_order(${tx.json([{ product_id: SEED.product1, qty: 1 }])}, ${mode}, ${pickupId}, ${mode === "livraison" ? (opts.zoneId ?? SEED.zoneYaoundeProche) : null},
      'Odza', ${mode === "livraison" ? "Rue E2E" : null}, '+237699999001', 'orange', ${code}) as id`;
  });
  const [{ number }] = await sql`select number from orders where id = ${id}`;
  return { id, number: Number(number) };
}
