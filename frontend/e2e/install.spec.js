import { expect, test } from "@playwright/test";
import { signInAs } from "./helpers.js";

/* The "Get the app" page and the Install button on each kind of device. */
const EXPECTED = {
  "install-android": { way: "android", title: "Install on Android", device: "Android device" },
  "install-iphone": { way: "iphone", title: "Install on iPhone or iPad", device: "iPhone" },
  "install-ipad": { way: "iphone", title: "Install on iPhone or iPad", device: "iPad" },
  "install-windows": { way: "computer", title: "Install on Windows / Mac", device: "Windows computer" },
  "install-mac": { way: "computer", title: "Install on Windows / Mac", device: "Mac" },
};

/** Playwright's iPad says nothing about touch points, a real one says 5. */
const asRealDevice = (page, name) => (name === "install-ipad" ? page.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { value: 5 })) : undefined);

/** The offer Chrome and Edge make when a page can be installed. */
const offerInstall = (page) =>
  page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    window.installAsked = 0;
    event.prompt = async () => void (window.installAsked += 1);
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(event);
  });

test("the visitor's own device comes first", async ({ page }, { project }) => {
  const { way, title, device } = EXPECTED[project.name];
  await asRealDevice(page, project.name);
  await page.goto("/download");
  const best = page.locator(`section[data-way=${way}]`);
  await expect(best.getByRole("heading", { name: title })).toBeVisible();
  await expect(best.getByText(`Best for your ${device}`)).toBeVisible();
  await expect(best.locator("ol").first().locator("li").first()).toBeVisible();
  // The app file: a real download with its version, size and date from the database.
  if (way !== "android") await page.locator("details[data-way=android] summary").click();
  const file = page.getByRole("link", { name: "Download for Android (APK)" });
  await expect(file).toBeVisible();
  const answer = await page.request.get(await file.getAttribute("href"));
  expect((await answer.body()).subarray(0, 2).toString()).toBe("PK");
  expect(answer.headers()["content-type"]).not.toContain("html");
  await expect(page.getByText(/Version 1\.\d+\.\d+ · \d+ kB/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("the Install button does the right thing and goes away", async ({ page }, { project }) => {
  await asRealDevice(page, project.name);
  await signInAs(page, "patient");
  await page.goto("/");
  const card = page.getByRole("region", { name: "Install RHMS app" });
  await expect(card).toBeVisible();
  await expect(page.locator("header").getByRole("button", { name: "Install RHMS app" })).toBeVisible();
  if (["install-iphone", "install-ipad"].includes(project.name)) {
    await card.getByRole("button", { name: "Install RHMS app" }).click();
    await expect(page.getByRole("dialog").getByText("Scroll down and tap Add to Home Screen.")).toBeVisible();
    return;
  }
  if (project.name === "install-mac") {
    await card.getByRole("button", { name: "Install RHMS app" }).click();
    await expect(page).toHaveURL(/\/download$/);
    return;
  }
  await offerInstall(page);
  await card.getByRole("button", { name: "Install RHMS app" }).click();
  expect(await page.evaluate(() => window.installAsked)).toBe(1);
  await expect(page.getByRole("button", { name: "Install RHMS app" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Install RHMS app" })).toHaveCount(0);
});

test("the Android app says when a newer version is there", async ({ page }, { project }) => {
  test.skip(project.name !== "install-android", "Android only");
  await page.route("**/public/app-releases", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.android = { ...body.data.android, version: "1.1.0", versionCode: 2 };
    await route.fulfill({ response, json: body });
  });
  await page.goto("/login?app=android&v=2");
  await expect(page.getByRole("heading", { name: "Sign in to RHMS" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText(/Update available/)).toHaveCount(0);
  await page.goto("/login?app=android&v=1");
  await expect(page.getByText("Update available: version 1.1.0")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download the update" })).toHaveAttribute("href", /\.apk$/);
});
