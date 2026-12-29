import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers.js";

test("the app can be installed and still opens without internet", async ({ page, context }) => {
  await signInAs(page, "patient");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector("link[rel=manifest]").href)).json());
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(4000); // the files are saved in the background
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByText(/You are offline/)).toBeVisible();
});
