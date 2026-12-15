/**
 * Points de vigilance testés avec de vraies connexions concurrentes (base locale requise : `npx supabase start`).
 * Lancer : npm run test:integration
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import postgres from "postgres";

const DB = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const admin = postgres(DB, { max: 1 });
const conns = [postgres(DB, { max: 1 }), postgres(DB, { max: 1 })];

const B = "00000000-0000-0000-0000-00000000c0b1";
const Z = "00000000-0000-0000-0000-00000000c0e1";
const P = "00000000-0000-0000-0000-00000000c0f1";
const C = ["00000000-0000-0000-0000-00000000c0c1", "00000000-0000-0000-0000-00000000c0c2"];

async function asUser<T>(sql: postgres.Sql, userId: string, fn: (tx: postgres.TransactionSql) => Promise<T>) {
  return sql.begin(async (tx) => {
    await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: "authenticated" })}, true)`;
    return fn(tx);
  });
}

beforeAll(async () => {
  await cleanup();
  await admin`insert into boutiques (id, name, city) values (${B}, 'B concurrence', 'Yaoundé')`;
  await admin`insert into delivery_zones (id, city, name, fee_fcfa, boutique_id) values (${Z}, 'Yaoundé', 'Zone concurrence', 0, ${B})`;
  await admin`insert into products (id, slug, name_fr, name_en, price_fcfa) values (${P}, 'test-concurrence', 'C', 'C', 1000)`;
  await admin`insert into stock (product_id, boutique_id, qty) values (${P}, ${B}, 1)`;
  await admin`insert into auth.users (id, phone) values (${C[0]}, '237697000001'), (${C[1]}, '237697000002')`;
});

async function cleanup() {
  await admin`delete from orders where boutique_id = ${B}`;
  await admin`delete from auth.users where id in ${admin(C)}`;
  await admin`delete from products where id = ${P}`;
  await admin`delete from delivery_zones where id = ${Z}`;
  await admin`delete from boutiques where id = ${B}`;
}

afterAll(async () => {
  await cleanup();
  await Promise.all([admin.end(), ...conns.map((c) => c.end())]);
});

describe("commandes simultanées", () => {
  it("deux commandes au même instant sur le dernier article : une seule réussit, le stock vaut 0", async () => {
    const items = [{ product_id: P, qty: 1 }];
    const results = await Promise.allSettled(
      [0, 1].map((i) =>
        asUser(conns[i], C[i], (tx) =>
          tx`select place_order(${tx.json(items)}, 'livraison', null, ${Z}, 'Odza', 'Rue', '+237697000001', 'orange', ${"CONC-" + i})`,
        ),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(String(rejected.reason)).toMatch(/stock insuffisant/);
    const [{ qty }] = await admin`select qty from stock where product_id = ${P}`;
    expect(qty).toBe(0);
  });
});
