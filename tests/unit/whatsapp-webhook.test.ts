import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { GET, POST } from "@/app/api/whatsapp/webhook/route";

vi.hoisted(() => { process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:54321"; });

const APP_SECRET = "secret-app-meta";

function incoming(from: string, text: string, secret = APP_SECRET) {
  const body = JSON.stringify({ entry: [{ changes: [{ field: "messages", value: { messages: [{ from, type: "text", text: { body: text } }] } }] }] });
  const sig = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  return new Request("https://x/api/whatsapp/webhook", { method: "POST", body, headers: { "x-hub-signature-256": sig, "content-type": "application/json" } });
}

/** Faux Supabase + Meta : `pending` est le code en attente renvoyé par la base. */
function stubNetwork(pending: string | null) {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (u: string | URL | Request, init?: RequestInit) => {
    const url = String(u), method = init?.method ?? "GET";
    calls.push({ url, method, body: init?.body ? String(init.body) : undefined });
    if (url.includes("/rest/v1/") && method === "GET") {
      return new Response(JSON.stringify(pending ? { code: pending } : null), { status: pending ? 200 : 406, headers: { "content-type": "application/json" } });
    }
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  }));
  return calls;
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function env() {
  vi.stubEnv("WHATSAPP_APP_SECRET", APP_SECRET);
  vi.stubEnv("SUPABASE_SECRET_KEY", "cle");
  vi.stubEnv("WHATSAPP_TOKEN", "t");
  vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "42");
}

describe("webhook WhatsApp", () => {
  it("Meta vérifie l'adresse avec le jeton", async () => {
    vi.stubEnv("WHATSAPP_VERIFY_TOKEN", "jeton");
    const ok = await GET(new Request("https://x/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=jeton&hub.challenge=123"));
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("123");
    const ko = await GET(new Request("https://x/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=faux&hub.challenge=123"));
    expect(ko.status).toBe(403);
  });

  it("répond avec le code en attente puis l'efface", async () => {
    env();
    const calls = stubNetwork("654321");
    const res = await POST(incoming("237694253717", "Code"));
    expect(res.status).toBe(200);
    const meta = calls.find((c) => c.url.includes("/42/messages"));
    expect(JSON.parse(meta!.body!)).toMatchObject({ to: "237694253717", type: "text" });
    expect(meta!.body).toContain("654321");
    expect(calls.some((c) => c.method === "DELETE" && c.url.includes("whatsapp_login_codes"))).toBe(true);
  });

  it("sans code en attente, explique la marche à qui écrit « code »", async () => {
    env();
    const calls = stubNetwork(null);
    await POST(incoming("237694253717", "code"));
    const meta = calls.find((c) => c.url.includes("/42/messages"));
    expect(meta!.body).toContain("connexion");
  });

  it("ne répond pas aux autres messages sans code en attente", async () => {
    env();
    const calls = stubNetwork(null);
    await POST(incoming("237694253717", "Bonjour, le prix du thé ?"));
    expect(calls.some((c) => c.url.includes("/42/messages"))).toBe(false);
  });

  it("refuse une requête mal signée", async () => {
    env();
    const calls = stubNetwork("654321");
    const res = await POST(incoming("237694253717", "Code", "autre"));
    expect(res.status).toBe(401);
    expect(calls).toHaveLength(0);
  });
});
