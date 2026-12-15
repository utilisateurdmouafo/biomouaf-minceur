import { describe, expect, it } from "vitest";
import { formatFcfa } from "@/lib/money";

const plain = (s: string) => s.replace(/ | /g, " ");

describe("formatFcfa", () => {
  it.each([
    [12500, "12 500 FCFA"],
    [0, "0 FCFA"],
    [500, "500 FCFA"],
    [1250000, "1 250 000 FCFA"],
  ])("%i → %s", (n, expected) => expect(plain(formatFcfa(n))).toBe(expected));

  it("n'est jamais coupé en fin de ligne (espaces insécables)", () => {
    expect(formatFcfa(12500)).not.toContain(" ");
  });
});
