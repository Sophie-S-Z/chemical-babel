// F-5 Go to an address. Assertions: FR-12 and the browser Back button (T-5),
// and the two FR-3 cases that the address field owns.
import { expect, test } from "@playwright/test";
import {
  ADDR,
  COPY,
  ENGINE_TIMEOUT,
  SMILES,
  addressText,
  gotoAddress,
  goToAddressField,
  hashOf,
  holdEngine,
  shelfCard,
  waitForEngine,
} from "./helpers";

test.describe("FR-12 a valid address", () => {
  test("Go trims, lowercases, and opens the shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await waitForEngine(page);

    await goToAddressField(page, "  0Z3SE6E9YL94YJ5YNXJB  ");

    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
    expect(await hashOf(page)).toBe(`#a=${ADDR.paracetamol}`);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
    await expect(page.getByTestId("address-message")).toHaveText("");
    await expect(shelfCard(page)).toBeFocused();
  });

  test("the Enter key goes too", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);

    await page.getByTestId("address-input").fill(ADDR.benzene);
    await page.getByTestId("address-input").press("Enter");

    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.benzene);
  });

  test("the highest address opens a shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);

    await goToAddressField(page, ADDR.highest);

    await expect(page.getByTestId("address")).toHaveText(ADDR.highest);
    await expect(page.getByTestId("smiles")).toHaveText("BBC=NSB=O");
    await expect(page.getByTestId("address-message")).toHaveText("");
  });

  test("the Back button returns to the previous shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await goToAddressField(page, ADDR.benzene);
    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene);

    await page.goBack();

    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);

    await page.goForward();

    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.benzene);
  });

  test("the field has its label and input attributes", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);

    const input = page.getByTestId("address-input");
    await expect(
      page.getByLabel("Go to an address", { exact: true }),
    ).toHaveAttribute("data-testid", "address-input");
    await expect(input).toHaveAttribute("autocapitalize", "off");
    await expect(input).toHaveAttribute("spellcheck", "false");
  });
});

test("Go scrolls the shelf clear of the control bar, which is sticky", async ({
  page,
}) => {
  await gotoAddress(page, ADDR.paracetamol);
  await waitForEngine(page);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));

  await page.getByTestId("address-input").fill(ADDR.aspirin);
  await page.getByTestId("go-button").click();
  await expect(page.getByTestId("address")).toHaveText(ADDR.aspirin);

  // Focus moves to the card, so the browser scrolls it into view. The scroll padding has to clear
  // whatever is stuck to the top, or the address and Copy link land behind it.
  const clear = await page.evaluate(() => {
    const head = document.querySelector(".shelf-head")!.getBoundingClientRect();
    const bar = (innerWidth >= 900
      ? document.querySelector(".controls")
      : document.querySelector(".controls > .row"))!.getBoundingClientRect();
    return head.top >= bar.bottom;
  });
  expect(clear).toBe(true);
});

test.describe("FR-12 an invalid address", () => {
  test("shows the address error and keeps the current shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    await goToAddressField(page, ADDR.aboveHighest);

    await expect(page.getByTestId("address-message")).toHaveText(COPY.addressError);
    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
    expect(await hashOf(page)).toBe(`#a=${ADDR.paracetamol}`);
    await expect(page.getByTestId("shelf-error")).toHaveCount(0);
  });

  test("a short input shows the address error", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);

    await goToAddressField(page, "abc");

    await expect(page.getByTestId("address-message")).toHaveText(COPY.addressError);
    expect(await addressText(page)).toBe(ADDR.paracetamol);
  });
});

test.describe("FR-3 an invalid address in the URL fills the field", () => {
  test("shows the text in lowercase, so the visitor can correct it", async ({
    page,
  }) => {
    await gotoAddress(page, "0Z3SE6E9YL94YJ5YNXJ");

    await expect(page.getByTestId("shelf-error")).toBeVisible();
    await expect(page.getByTestId("address-input")).toHaveValue(
      "0z3se6e9yl94yj5ynxj",
    );

    // The visitor completes it and goes.
    await page.getByTestId("address-input").fill(ADDR.paracetamol);
    await page.getByTestId("go-button").click();

    await expect(page.getByTestId("shelf-error")).toHaveCount(0);
    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
  });

  test("a second render keeps the text the visitor typed", async ({ page }) => {
    const engine = await holdEngine(page);
    await page.goto("/#a=abc", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("shelf-error")).toBeVisible();
    await expect(page.getByTestId("address-input")).toHaveValue("abc");

    await page.getByTestId("address-input").fill(ADDR.benzene);

    // The engine arriving renders the page a second time.
    await engine.release();
    await expect(page.getByTestId("engine-status")).toHaveText("", {
      timeout: ENGINE_TIMEOUT,
    });

    await expect(page.getByTestId("address-input")).toHaveValue(ADDR.benzene);
    await expect(page.getByTestId("shelf-error")).toBeVisible();
  });
});
