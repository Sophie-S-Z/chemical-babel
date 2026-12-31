// F-7 Share. Assertions: the clipboard text equals the page URL (T-5) and
// FR-14 with c2 active (T-14).
import { expect, test, type Page } from "@playwright/test";
import {
  ADDR,
  CHALLENGE_NAME,
  C1_GOAL_LINE,
  GOAL_TEXT,
  addressText,
  gotoAddress,
  goalBar,
  hashOf,
  startChallenge,
  waitForEngine,
} from "./helpers";

const readClipboard = (page: Page): Promise<string> =>
  page.evaluate(() => navigator.clipboard.readText());

test("the drawing can be downloaded as a standalone SVG of this shelf", async ({ page }) => {
  await gotoAddress(page, ADDR.paracetamol);
  await waitForEngine(page);

  const link = page.getByTestId("download-svg");
  // The file is named for its shelf, and it is the drawing already on the page, not a new request.
  await expect(link).toHaveAttribute("download", `chemical-babel-${ADDR.paracetamol}.svg`);
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^blob:/);
  expect(href).toBe(await page.getByTestId("drawing").getAttribute("src"));

  const download = await Promise.all([
    page.waitForEvent("download"),
    link.click(),
  ]).then(([d]) => d);
  expect(download.suggestedFilename()).toBe(
    `chemical-babel-${ADDR.paracetamol}.svg`,
  );
});

test.describe("FR-14 Copy link", () => {
  test.beforeEach(async ({ context, browserName }) => {
    test.skip(
      browserName !== "chromium",
      "clipboard permissions are Chromium only",
    );
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  });

  test("copies the page URL and reports it for 2 seconds", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    const button = page.getByTestId("copy-link");
    await expect(button).toHaveText("Copy link");
    await button.click();

    await expect(button).toHaveText("Link copied");
    expect(await readClipboard(page)).toBe(page.url());
    expect(await readClipboard(page)).toContain(`#a=${ADDR.paracetamol}`);

    await expect(button).toHaveText("Copy link", { timeout: 4000 });
  });

  test("Copy on the SMILES line copies the string the page shows", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    const button = page.getByTestId("copy-smiles");
    await expect(button).toHaveText("Copy");
    await button.click();

    await expect(button).toHaveText("Copied");
    expect(await readClipboard(page)).toBe(
      await page.getByTestId("smiles").textContent(),
    );
    await expect(button).toHaveText("Copy", { timeout: 4000 });
  });

  test("copies the challenge key while c2 is active", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await startChallenge(page, CHALLENGE_NAME.c2);
    expect(await hashOf(page)).toBe(`#a=${ADDR.empty}&c=c2`);

    await page.getByTestId("copy-link").click();

    const copied = await readClipboard(page);
    expect(copied).toBe(page.url());
    expect(copied).toContain("&c=c2");
  });

  test("the receiver of a c2 link gets the challenge", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await startChallenge(page, CHALLENGE_NAME.c2);
    await page.getByTestId("copy-link").click();
    const copied = await readClipboard(page);

    // A receiver opens the link on a fresh page. page.goto of the current URL would not reload.
    const receiver = await page.context().newPage();
    await receiver.goto(copied);

    await expect(goalBar(receiver)).toBeVisible();
    await expect(goalBar(receiver)).toContainText(GOAL_TEXT.c2);
    await expect(receiver.getByTestId("address")).toHaveText(ADDR.empty);
    await receiver.close();
  });

  test("a link copied during c1 has no challenge key", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await startChallenge(page, CHALLENGE_NAME.c1);
    await expect(goalBar(page)).toContainText(C1_GOAL_LINE);

    await page.getByTestId("copy-link").click();

    const copied = await readClipboard(page);
    expect(copied).toBe(page.url());
    expect(copied).not.toContain("c=");
    expect(copied).toContain(`#a=${await addressText(page)}`);

    // The receiver sees the shelf with no goal bar: c1 lives in memory only.
    const receiver = await page.context().newPage();
    await receiver.goto(copied);
    await expect(receiver.getByTestId("address")).toHaveText(await addressText(page));
    await expect(goalBar(receiver)).toHaveCount(0);
    await receiver.close();
  });
});
