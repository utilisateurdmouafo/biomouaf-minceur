import { describe, expect, it } from "vitest";
import { extractPaymentCode, looksLikePaymentCode } from "@/features/commandes/payment-code";

describe("code de transaction", () => {
  it("retrouve le code Orange Money dans un SMS collé", () => {
    const sms = "Transfert de 26000 FCFA vers 690000100 reussi. Nouveau solde: 1200 FCFA. ID transaction: PP241217.0930.A12345. Orange Money";
    expect(extractPaymentCode(sms, "orange")).toBe("PP241217.0930.A12345");
  });
  it("retrouve l'identifiant MTN MoMo et ignore les numéros de téléphone et montants", () => {
    const sms = "Vous avez transfere 26000 FCFA a 674132043. Transaction Id: 9876543210. Solde: 5000 FCFA";
    expect(extractPaymentCode(sms, "mtn")).toBe("9876543210");
    expect(extractPaymentCode("Paiement 26000 FCFA a 237674132043 reussi 12345678901", "mtn")).toBe("12345678901");
  });
  it("garde un code tapé à la main, sans espaces, en majuscules", () => {
    expect(extractPaymentCode(" pp241217.0930.a12345 ", "orange")).toBe("PP241217.0930.A12345");
    expect(extractPaymentCode("98765 43210", "mtn")).toBe("9876543210");
  });
  it("vérifie la forme selon l'opérateur", () => {
    expect(looksLikePaymentCode("PP241217.0930.A12345", "orange")).toBe(true);
    expect(looksLikePaymentCode("PP24121.0930.A12345", "orange")).toBe(false);
    expect(looksLikePaymentCode("9876543210", "mtn")).toBe(true);
    expect(looksLikePaymentCode("98765", "mtn")).toBe(false);
  });
});
