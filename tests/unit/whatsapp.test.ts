import { expect, it } from "vitest";
import { waLink } from "@/lib/whatsapp";

it("waLink construit un lien wa.me", () => {
  expect(waLink("+237674132043", "Bonjour")).toBe("https://wa.me/237674132043?text=Bonjour");
  expect(waLink("+237674132043")).toBe("https://wa.me/237674132043");
  expect(waLink("+237674132043", "Commande n° 12 prête")).toBe("https://wa.me/237674132043?text=Commande%20n%C2%B0%2012%20pr%C3%AAte");
});
