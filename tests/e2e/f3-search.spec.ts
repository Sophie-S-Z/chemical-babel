// F-3 Search by SMILES. Assertions: FR-10 (T-9).
import { expect, test } from "@playwright/test";
import {
  ADDR,
  COPY,
  ENGINE_TIMEOUT,
  SMILES,
  addressText,
  blockEngine,
  expectNotBusy,
  gotoAddress,
  hashOf,
  holdEngine,
  search,
  shelfCard,
  waitForEngine,
} from "./helpers";

test.describe("FR-10 a search that finds a molecule", () => {
  test("Find opens the canonical address and moves focus to the shelf", async ({
    page,
  }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    await search(page, "c1ccccc1");

    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene, {
      timeout: ENGINE_TIMEOUT,
    });
    expect(await hashOf(page)).toBe(`#a=${ADDR.benzene}`);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.benzene);
    await expect(page.getByTestId("search-message")).toHaveText("");
    await expect(shelfCard(page)).toBeFocused();
    await expectNotBusy(page.getByTestId("search-button"));
  });

  test("the Enter key searches too", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    await page.getByTestId("search-input").fill("CC(=O)Oc1ccccc1C(=O)O");
    await page.getByTestId("search-input").press("Enter");

    await expect(page.getByTestId("address")).toHaveText(ADDR.aspirin, {
      timeout: ENGINE_TIMEOUT,
    });
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.aspirin);
  });

  test("pushes history, so Back returns to the previous shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    await search(page, "CCO");
    await expect(page.getByTestId("address")).toHaveText(ADDR.ethanol, {
      timeout: ENGINE_TIMEOUT,
    });

    await page.goBack();
    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
  });
});

test.describe("FR-10 a search that returns a reason", () => {
  const cases: ReadonlyArray<{ name: string; input: string; message: string }> = [
    { name: "invalid", input: "hello", message: COPY.searchInvalid },
    { name: "fragments", input: "CC(=O)[O-].[Na+]", message: COPY.searchFragments },
    { name: "atoms", input: "O=[N+]([O-])c1ccccc1", message: COPY.searchAtoms },
    {
      name: "length (more than 20 tokens)",
      input: "Cn1cnc2c1c(=O)n(C)c(=O)n2C",
      message: COPY.searchLength,
    },
    { name: "mismatch", input: "[CH2]C", message: COPY.searchMismatch },
  ];

  for (const item of cases) {
    test(`${item.name} shows its message and keeps the shelf`, async ({ page }) => {
      await gotoAddress(page, ADDR.paracetamol);
      await waitForEngine(page);

      await search(page, item.input);

      await expect(page.getByTestId("search-message")).toHaveText(item.message, {
        timeout: ENGINE_TIMEOUT,
      });
      await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
      await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
      await expectNotBusy(page.getByTestId("search-button"));
    });
  }

  test("an input of more than 400 characters is refused without an engine call", async ({
    page,
  }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    await search(page, "C".repeat(401));

    await expect(page.getByTestId("search-message")).toHaveText(COPY.searchLength);
    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
  });
});

test.describe("FR-10 search and the engine state", () => {
  test("a blocked engine shows the engine message and ends the busy state", async ({
    page,
  }) => {
    await blockEngine(page);
    await gotoAddress(page, ADDR.paracetamol);
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineFailed, {
      timeout: ENGINE_TIMEOUT,
    });

    await search(page, "c1ccccc1");

    await expect(page.getByTestId("search-message")).toHaveText(
      COPY.searchEngineFailed,
    );
    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
    await expectNotBusy(page.getByTestId("search-button"));
  });

  test("an empty Find with a blocked engine still shows the engine message", async ({
    page,
  }) => {
    await blockEngine(page);
    await gotoAddress(page, ADDR.paracetamol);
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineFailed, {
      timeout: ENGINE_TIMEOUT,
    });

    await page.getByTestId("search-input").fill("");
    await page.getByTestId("search-button").click();

    await expect(page.getByTestId("search-message")).toHaveText(
      COPY.searchEngineFailed,
    );
    await expectNotBusy(page.getByTestId("search-button"));
  });

  test("Find waits for a loading engine and then searches", async ({ page }) => {
    const engine = await holdEngine(page);
    await page.goto(`/#a=${ADDR.paracetamol}`, { waitUntil: "domcontentloaded" });

    const button = page.getByTestId("search-button");
    await page.getByTestId("search-input").fill("c1ccccc1");
    await button.click();

    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button).toBeDisabled();
    await expect(button).toHaveText("Loading");

    await engine.release();
    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene, {
      timeout: ENGINE_TIMEOUT,
    });
    await expectNotBusy(button);
  });
});

test.describe("FR-10 the search field", () => {
  // FR-10 names no empty-input case, and searchSmiles answers 'invalid' for empty text.
  test("an empty Find shows the invalid message and keeps the shelf", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    const before = await addressText(page);
    await page.getByTestId("search-input").fill("");
    await page.getByTestId("search-button").click();

    await expect(page.getByTestId("search-message")).toHaveText(COPY.searchInvalid);
    expect(await addressText(page)).toBe(before);
    await expectNotBusy(page.getByTestId("search-button"));
  });

  test("has its label, hint, placeholder, and input attributes", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);

    const input = page.getByTestId("search-input");
    await expect(
      page.getByLabel("Find a molecule by SMILES", { exact: true }),
    ).toHaveAttribute("data-testid", "search-input");
    await expect(input).toHaveAttribute("placeholder", "CC(=O)Oc1ccccc1C(=O)O");
    await expect(input).toHaveAttribute("autocapitalize", "off");
    await expect(input).toHaveAttribute("spellcheck", "false");
    await expect(page.getByTestId("search-hint")).toHaveText(COPY.searchHint);

    const describedBy = await input.getAttribute("aria-describedby");
    expect(describedBy).not.toBeNull();
    const hintId = await page.getByTestId("search-hint").getAttribute("id");
    expect((describedBy ?? "").split(/\s+/)).toContain(hintId);
  });
});
