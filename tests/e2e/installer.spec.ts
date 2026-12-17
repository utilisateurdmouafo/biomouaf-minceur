import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bm-install-test", "1"));
});

test("pas d'invitation à installer pour une visiteuse non connectée", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const e = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "accepted" }) });
    window.dispatchEvent(e);
  });
  await page.waitForTimeout(500);
  await expect(page.getByTestId("install-prompt")).toHaveCount(0);
});

test("Android/Chrome : connectée, on propose « Installer » ; une fois installée, plus d'invitation", async ({ page }) => {
  await login(page, "690000006");
  await page.goto("/");
  await page.evaluate(() => {
    const e = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "accepted" }) });
    window.dispatchEvent(e);
  });
  const card = page.getByTestId("install-prompt");
  await expect(card).toHaveAttribute("data-mode", "android");
  await expect(card).toContainText("Installer l'application ?");
  await expectNoHorizontalOverflow(page);
  await page.getByTestId("install-yes").click();
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("bm-installed"))).toBe("1");
});

test.describe("iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });

  test("connectée : explication Partager > Sur l'écran d'accueil, puis plus rien pendant 14 jours après « J'ai compris »", async ({ page }) => {
    await login(page, "690000006");
    await page.goto("/");
    const card = page.getByTestId("install-prompt");
    await expect(card).toHaveAttribute("data-mode", "ios");
    await expect(page.getByTestId("install-ios-steps")).toContainText("Sur l'écran d'accueil");
    await expectNoHorizontalOverflow(page);
    await page.getByTestId("install-later").click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await page.waitForTimeout(2000);
    await expect(card).toHaveCount(0);
  });
});
