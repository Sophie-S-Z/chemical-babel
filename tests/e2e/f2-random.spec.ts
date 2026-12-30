// F-2 Draw a random shelf. Assertions: FR-7 (T-5) and FR-8, FR-9, and the
// 20 presses in mode Drug-like (T-8).
import { expect, test } from "@playwright/test";
import {
  ADDR,
  COPY,
  ENGINE_TIMEOUT,
  SMILES,
  STORAGE,
  addressText,
  blockEngine,
  expectNotBusy,
  gotoAddress,
  hashOf,
  holdEngine,
  isValidAddress,
  modeRadio,
  pressRandom,
  propRow,
  readStorage,
  setMode,
  waitForEngine,
} from "./helpers";

test.describe("FR-7 Random in mode Any shelf", () => {
  test("gives valid, distinct addresses and pushes history", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");

    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const address = await pressRandom(page);
      expect(isValidAddress(address), `address ${address} is not valid`).toBe(true);
      expect(await hashOf(page)).toBe(`#a=${address}`);
      seen.add(address);
    }
    expect(seen.size).toBe(12);

    // pushState, so Back returns to the shelf before the last draw.
    const last = await addressText(page);
    await page.goBack();
    await expect(page.getByTestId("address")).not.toHaveText(last);
  });

  test("does not wait for the engine", async ({ page }) => {
    const engine = await holdEngine(page);
    await page.goto(`/#a=${ADDR.paracetamol}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineLoading);

    await setMode(page, "Any shelf");
    const address = await pressRandom(page);

    expect(isValidAddress(address)).toBe(true);
    // Still loading: the draw did not wait for it.
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineLoading);
    await engine.release();
  });

  test("the second Random button on shelf-error opens a valid shelf", async ({
    page,
  }) => {
    await gotoAddress(page, "abc");
    await expect(page.getByTestId("shelf-error")).toBeVisible();

    await page
      .getByTestId("shelf-error")
      .getByRole("button", { name: "Random" })
      .click();

    await expect(page.getByTestId("shelf-error")).toHaveCount(0, {
      timeout: ENGINE_TIMEOUT,
    });
    expect(isValidAddress(await addressText(page))).toBe(true);
  });
});

test.describe("FR-8 Random in mode Drug-like", () => {
  test("is the default mode and draws a drug-like shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await expect(modeRadio(page, "Drug-like")).toBeChecked();
    await waitForEngine(page);

    const address = await pressRandom(page);
    expect(isValidAddress(address)).toBe(true);

    await expect(page.getByTestId("drawing")).toBeVisible({
      timeout: ENGINE_TIMEOUT,
    });
    // The drug-like rules: 10 or more heavy atoms, 1 or more rings.
    expect(
      Number((await propRow(page, "Heavy atoms").textContent()) ?? "0"),
    ).toBeGreaterThanOrEqual(10);
    expect(
      Number((await propRow(page, "Rings").textContent()) ?? "0"),
    ).toBeGreaterThanOrEqual(1);
    await expect(propRow(page, "Rule of five")).toHaveText("Passes");
    await expectNotBusy(page.getByTestId("random"));
  });

  test("20 presses give 20 shelves with a drawing", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const address = await pressRandom(page);
      expect(isValidAddress(address), `press ${i + 1} gave ${address}`).toBe(true);
      await expect(page.getByTestId("drawing")).toBeVisible({
        timeout: ENGINE_TIMEOUT,
      });
      await expect(page.getByTestId("drawing")).toHaveAttribute("src", /^blob:/);
      seen.add(address);
    }
    expect(seen.size).toBe(20);
  });

  test("shows the busy state until the engine is ready", async ({ page }) => {
    const engine = await holdEngine(page);
    await page.goto(`/#a=${ADDR.paracetamol}`, { waitUntil: "domcontentloaded" });
    await expect(modeRadio(page, "Drug-like")).toBeChecked();

    const random = page.getByTestId("random");
    const before = await addressText(page);
    await random.click();

    await expect(random).toHaveAttribute("aria-busy", "true");
    await expect(random).toBeDisabled();
    await expect(random).toHaveText("Loading");

    await engine.release();
    await expect(page.getByTestId("address")).not.toHaveText(before, {
      timeout: ENGINE_TIMEOUT,
    });
    await expectNotBusy(random);
  });

  test("falls back to a uniform shelf when the engine is blocked", async ({ page }) => {
    await blockEngine(page);
    await gotoAddress(page, ADDR.paracetamol);
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineFailed, {
      timeout: ENGINE_TIMEOUT,
    });
    await expect(modeRadio(page, "Drug-like")).toBeChecked();

    const before = await addressText(page);
    await page.getByTestId("random").click();
    await expect(page.getByTestId("address")).not.toHaveText(before, {
      timeout: ENGINE_TIMEOUT,
    });

    expect(isValidAddress(await addressText(page))).toBe(true);
    await expect(page.getByTestId("drawing")).toHaveCount(0);
    await expectNotBusy(page.getByTestId("random"));
  });
});

test.describe("FR-9 mode switch", () => {
  test("keeps Any shelf over a reload", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");
    expect(await readStorage(page, STORAGE.mode)).toBe("any");

    await page.reload();
    await expect(modeRadio(page, "Any shelf")).toBeChecked();
    await expect(modeRadio(page, "Drug-like")).not.toBeChecked();
  });

  test("keeps Drug-like over a reload", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");
    await setMode(page, "Drug-like");
    expect(await readStorage(page, STORAGE.mode)).toBe("druglike");

    await page.reload();
    await expect(modeRadio(page, "Drug-like")).toBeChecked();
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
  });
});
