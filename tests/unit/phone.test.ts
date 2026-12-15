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
