import { expect, test } from "@playwright/test";
import { API, session, signInAs } from "./helpers.js";

test("the app can be installed and still opens without internet", async ({ page, context }) => {
  await signInAs(page, "patient");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector("link[rel=manifest]").href)).json());
  expect(manifest).toMatchObject({ name: "RHMS", short_name: "RHMS", display: "standalone", start_url: "/login" });
  for (const picture of manifest.screenshots) expect((await page.request.get(picture.src)).ok()).toBe(true);
  expect(manifest.icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(4000); // the files are saved in the background
  // The guide is a page of its own; the installed app must not answer for it.
  for (const [address, heading] of [["/guide/", "Contents"], ["/guide", "Contents"], ["/guide/how-to", "Contents"], ["/guide/videos", "Films and animated diagrams"]]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByText(/You are offline/)).toBeVisible();
  // The app's address, and pages that need the internet.
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
  await page.goto("/guide/").catch(() => {});
  await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible();
  await context.setOffline(false);
});

test("a page that could not load fills in when the internet is back", async ({ page, context }) => {
  await signInAs(page, "patient");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(4000);
  await context.setOffline(true);
  await page.goto("/my-bills");
  await expect(page.getByRole("alert").first()).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(page.getByText(/BILL-/).first()).toBeVisible();
});

test("the installed app shows notifications", async ({ page, context }) => {
  await context.grantPermissions(["notifications"]);
  await signInAs(page, "patient");
  await page.goto("/");
  test.skip((await page.evaluate(() => Notification.permission)) !== "granted", "this browser cannot show notifications; set E2E_CHANNEL=msedge");
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  const chrome = await context.newCDPSession(page);
  const registration = new Promise((resolve) => chrome.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => registrations[0] && resolve(registrations[0].registrationId)));
  await chrome.send("ServiceWorker.enable");
  await chrome.send("ServiceWorker.deliverPushMessage", { origin: new URL(scope).origin, registrationId: await registration, data: JSON.stringify({ title: "Visit tomorrow", body: "10:30 am", url: "/my-appointments" }) });
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((item) => item.title))).toContain("Visit tomorrow");
});

test("work done without internet is sent when it is back", async ({ page, context }) => {
  await signInAs(page, "receptionist");
  await page.goto("/patients/register");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(3000);
  await context.setOffline(true);
  const phone = `97${String(Date.now()).slice(-8)}`;
  for (const [label, value] of [["First name", "Ponni"], ["Last name or initial", "V"], ["Date of birth", "1988-04-12"], ["Phone", phone], ["Village", "Bargur"]]) await page.getByLabel(label, { exact: false }).first().fill(value);
  await page.getByLabel("Gender").selectOption("female");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByText(/Saved on this device/)).toBeVisible();
  await context.setOffline(false);
  const { accessToken } = await session("receptionist");
  const find = async () => (await (await page.request.get(`${API}/patients?search=${phone}`, { headers: { authorization: `Bearer ${accessToken}` } })).json()).data;
  await expect.poll(async () => JSON.stringify(await find()), { timeout: 20000 }).toContain("Ponni");
});
