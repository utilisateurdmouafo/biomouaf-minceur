import { expect, it } from "vitest";
import { localDay } from "@/lib/dates";

it("localDay suit le fuseau de Douala (UTC+1)", () => {
  const lateEvening = new Date("2026-12-20T23:30:00Z"); // 00:30 le 21 à Douala
  expect(localDay(0, lateEvening)).toBe("2026-12-21");
  expect(localDay(1, lateEvening)).toBe("2026-12-22");
});
