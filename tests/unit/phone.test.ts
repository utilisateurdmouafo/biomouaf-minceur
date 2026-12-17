import { describe, expect, it } from "vitest";
import { normalizeCmPhone } from "@/lib/phone";

describe("normalizeCmPhone", () => {
  it.each(["6 74 13 20 43", "674132043", "+237674132043", "237674132043", "00237 674 13 20 43", "674-13-20-43"])(
    "reconnaît %s comme +237674132043",
    (input) => expect(normalizeCmPhone(input)).toBe("+237674132043"),
  );
  it.each(["12345", "", "abc", "+33612345678", "7741320439", "174132043"])("refuse %s", (input) =>
    expect(normalizeCmPhone(input)).toBeNull(),
  );
});

import { normalizeLoginPhone } from "@/lib/phone";

describe("normalizeLoginPhone", () => {
  it("garde les règles du Cameroun par défaut", () => {
    expect(normalizeLoginPhone("6 74 13 20 43")).toBe("+237674132043");
    expect(normalizeLoginPhone("12345")).toBeNull();
    expect(normalizeLoginPhone("7741320439")).toBeNull();
  });
  it("accepte un autre pays choisi, sans le 0 national", () => {
    expect(normalizeLoginPhone("06 12 34 56 78", "33")).toBe("+33612345678");
    expect(normalizeLoginPhone("077 12 34 56", "241")).toBe("+24177123456");
  });
  it("accepte un numéro international écrit avec + ou 00", () => {
    expect(normalizeLoginPhone("+33 6 12 34 56 78")).toBe("+33612345678");
    expect(normalizeLoginPhone("0032 470 12 34 56")).toBe("+32470123456");
  });
  it("refuse les numéros trop courts et les numéros camerounais mal formés", () => {
    expect(normalizeLoginPhone("123", "33")).toBeNull();
    expect(normalizeLoginPhone("+237 12345")).toBeNull();
  });
});
