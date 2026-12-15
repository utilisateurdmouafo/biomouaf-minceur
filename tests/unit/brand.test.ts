import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe("site réutilisable", () => {
  it("le nom de la marque n'apparaît dans src/ que dans src/config", () => {
    const src = path.resolve(__dirname, "../../src");
    const offenders = files(src)
      .filter((f) => !f.startsWith(path.join(src, "config")))
      .filter((f) => /biomouaf/i.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("liens de la marque", () => {
  it("le lien Facebook pointe vers la page Biomouaf Solution", async () => {
    const { brand } = await import("../../src/config/brand");
    expect(brand.contact.facebook).toBe("https://www.facebook.com/people/Biomouaf-Solution/61596337195611/");
  });
});
