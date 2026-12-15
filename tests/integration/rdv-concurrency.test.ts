import { afterAll, beforeAll, expect, it } from "vitest";
import postgres from "postgres";

const DB = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const admin = postgres(DB, { max: 1 });
const conns = [postgres(DB, { max: 1 }), postgres(DB, { max: 1 })];
const B = "00000000-0000-0000-0000-00000000c7b1";
const D = "00000000-0000-0000-0000-00000000c7d1";
const C = ["00000000-0000-0000-0000-00000000c7c1", "00000000-0000-0000-0000-00000000c7c2"];

async function cleanup() {
  await admin`delete from appointments where boutique_id = ${B}`;
  await admin`delete from auth.users where id in ${admin([D, ...C])}`;
  await admin`delete from boutiques where id = ${B}`;
}

beforeAll(async () => {
  await cleanup();
  await admin`insert into boutiques (id, name, city) values (${B}, 'B rdv', 'Yaoundé')`;
  await admin`insert into auth.users (id, phone) values (${D}, '237693000001'), (${C[0]}, '237693000002'), (${C[1]}, '237693000003')`;
  await admin`update profiles set role = 'dieteticien', boutique_id = ${B} where id = ${D}`;
  await admin`insert into availability (dieteticien_id, starts_at, ends_at)
              values (${D}, date_trunc('day', now()) + interval '2 days 8 hours', date_trunc('day', now()) + interval '2 days 9 hours')`;
});

afterAll(async () => {
  await cleanup();
  await Promise.all([admin.end(), ...conns.map((c) => c.end())]);
});

it("deux clients réservent le même créneau au même instant : un seul réussit", async () => {
  const [{ s }] = await admin`select date_trunc('day', now()) + interval '2 days 8 hours' as s`;
  const results = await Promise.allSettled(
    [0, 1].map((i) =>
      conns[i].begin(async (tx) => {
        await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${JSON.stringify({ sub: C[i], role: "authenticated" })}, true)`;
        return tx`select book_appointment(${B}, ${s}, 'bilan', 'boutique', null, 'sur_place', null, null)`;
      }),
    ),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(String((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason)).toMatch(/créneau indisponible/);
  const [{ n }] = await admin`select count(*)::int as n from appointments where boutique_id = ${B} and status = 'confirme'`;
  expect(n).toBe(1);
});
