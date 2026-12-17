import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, login } from "./helpers";

test("une visiteuse ouvre le site : le gérant la voit en ligne et dans le graphique", async ({ browser, page }) => {
  // Visiteuse anonyme (les robots de test ne comptent que si on le demande)
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  await v.addInitScript(() => localStorage.setItem("bm-trafic-test", "1"));
  const pinged = v.waitForResponse((r) => r.url().includes("/rpc/ping_visite") && r.ok());
  await v.goto("/");
  await pinged;

  await login(page, "690000005");
  await page.goto("/pro/gerant/trafic");
  await expect(page.getByRole("heading", { name: "Trafic du site" })).toBeVisible();
  await expect(page.getByTestId("traffic-online-count")).not.toHaveText("0");
  await expect(page.getByTestId("traffic-today")).not.toContainText(/^Aujourd'hui0/);
  await expect(page.getByTestId("traffic-chart")).toHaveAttribute("data-points", "30");
  await page.getByTestId("traffic-tab-month").click();
  await expect(page.getByTestId("traffic-chart")).toHaveAttribute("data-points", "12");
  await page.getByTestId("traffic-tab-year").click();
  await expect(page.getByTestId("traffic-table")).toContainText("2026");
  await expectNoHorizontalOverflow(page);
  await visitor.close();
});
