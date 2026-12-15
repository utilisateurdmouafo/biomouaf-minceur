import { afterEach, describe, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";
import { POST } from "@/app/api/auth/whatsapp-code/route";
import { sendWhatsAppCode } from "@/lib/whatsapp";

const raw = Buffer.from("un-secret-de-test-assez-long-123456").toString("base64");
const SECRET = `v1,whsec_${raw}`;

function signed(body: object, secret = raw) {
  const payload = JSON.stringify(body);
  const id = "msg_1", ts = new Date();
  const signature = new Webhook(secret).sign(id, ts, payload);
  return new Request("https://x/api/auth/whatsapp-code", {
    method: "POST", body: payload,
    headers: { "webhook-id": id, "webhook-timestamp": String(Math.floor(ts.getTime() / 1000)), "webhook-signature": signature, "content-type": "application/json" },
  });
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("code de connexion WhatsApp", () => {
  it("envoie le modèle d'authentification avec le code dans le texte et le bouton Copier", async () => {
    const fetchFn = vi.fn<(u: string | URL | Request, i?: RequestInit) => Promise<Response>>(async () => new Response("{}", { status: 200 }));
    const r = await sendWhatsAppCode("+237 6 94 25 37 17", "123456", { env: { WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "42" }, fetchFn: fetchFn as typeof fetch });
    expect(r.ok).toBe(true);
    const [url, init] = fetchFn.mock.calls[0];
    expect(String(url)).toContain("/42/messages");
    const sent = JSON.parse(String(init!.body));
    expect(sent.to).toBe("237694253717");
    expect(sent.template.name).toBe("code_connexion");
    expect(sent.template.components[0].parameters[0].text).toBe("123456");
    expect(sent.template.components[1]).toMatchObject({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "123456" }] });
  });

  it("le point d'entrée Supabase vérifie la signature puis envoie", async () => {
    vi.stubEnv("SEND_SMS_HOOK_SECRET", SECRET);
    vi.stubEnv("WHATSAPP_TOKEN", "t");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "42");
    const fetchSpy = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchSpy);
    const res = await POST(signed({ user: { phone: "237694253717" }, sms: { otp: "654321" } }));
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  it("refuse une requête mal signée sans rien envoyer", async () => {
    vi.stubEnv("SEND_SMS_HOOK_SECRET", SECRET);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const res = await POST(signed({ user: { phone: "237694253717" }, sms: { otp: "654321" } }, Buffer.from("autre-secret-pas-le-bon-1234567").toString("base64")));
    expect(res.status).toBe(401);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("renvoie une erreur lisible à Supabase si Meta refuse", async () => {
    vi.stubEnv("SEND_SMS_HOOK_SECRET", SECRET);
    vi.stubEnv("WHATSAPP_TOKEN", "t");
    vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "42");
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":{"message":"template not found"}}', { status: 404 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(signed({ user: { phone: "237694253717" }, sms: { otp: "654321" } }));
    expect(res.status).toBe(404);
    expect((await res.json()).error.message).toContain("WhatsApp");
  });
});
