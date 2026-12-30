// F-4 Change one token. Assertions: FR-11 with the mouse, with the keyboard,
// and with the engine blocked (T-12).
import { expect, test } from "@playwright/test";
import {
  ADDR,
  SMILES,
  blockEngine,
  focusedLabel,
  gotoAddress,
  hashOf,
  pickerTile,
  setToken,
  tokenAt,
  tokenByLabel,
  tokenLabel,
  waitForEngine,
} from "./helpers";

/** The 32 tiles of the picker, in the group order of PRD section 5. */
const TILES = [
  "[C]", "[=C]", "[#C]",
  "[N]", "[=N]", "[#N]",
  "[O]", "[=O]",
  "[S]", "[=S]", "[#S]",
  "[P]", "[=P]", "[#P]",
  "[B]", "[=B]", "[#B]",
  "[F]", "[Cl]", "[Br]", "[I]",
  "[Branch1]", "[=Branch1]", "[#Branch1]", "[Branch2]", "[=Branch2]", "[#Branch2]",
  "[Ring1]", "[=Ring1]", "[Ring2]", "[=Ring2]",
  "[nop]",
];

test.describe("FR-11 with the mouse", () => {
  test("benzene token 9 to [O] gives phenol", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await waitForEngine(page);
    await expect(tokenAt(page, 9)).toHaveAccessibleName(tokenLabel(9, "[nop]"));

    await setToken(page, 9, "[O]");

    expect(await hashOf(page)).toBe(`#a=${ADDR.phenol}`);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.phenol);
    await expect(tokenAt(page, 9)).toHaveAccessibleName(tokenLabel(9, "[O]"));
    // Focus returns to the same token position.
    await expect(tokenAt(page, 9)).toBeFocused();
  });

  test("ethanol token 1 to [N] gives amino-methanol", async ({ page }) => {
    await gotoAddress(page, ADDR.ethanol);
    await waitForEngine(page);
    await expect(tokenAt(page, 1)).toHaveAccessibleName(tokenLabel(1, "[C]"));

    await setToken(page, 1, "[N]");

    expect(await hashOf(page)).toBe(`#a=${ADDR.aminoMethanol}`);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.aminoMethanol);
  });

  test("a token change pushes history, so Back returns", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await setToken(page, 9, "[O]");

    await page.goBack();

    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.benzene);
  });
});

test.describe("FR-11 the token strip", () => {
  test("is one tab stop with a roving tabindex", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    const buttons = page.getByTestId("tokens").getByRole("button");
    await expect(buttons).toHaveCount(20);

    const initial = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("tabindex")),
    );
    expect(initial.filter((value) => value === "0")).toHaveLength(1);
    expect(initial.filter((value) => value === "-1")).toHaveLength(19);

    await tokenAt(page, 1).focus();
    await page.keyboard.press("ArrowRight");
    expect(await focusedLabel(page)).toBe(tokenLabel(2, "[=C]"));
    await page.keyboard.press("ArrowLeft");
    expect(await focusedLabel(page)).toBe(tokenLabel(1, "[C]"));

    const moved = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("tabindex")),
    );
    expect(moved.filter((value) => value === "0")).toHaveLength(1);

    // Tab leaves the strip instead of walking the other 19 buttons.
    await page.keyboard.press("Tab");
    const stillInside = await page.evaluate(
      () => document.activeElement?.closest('[data-testid="tokens"]') !== null,
    );
    expect(stillInside).toBe(false);
  });

  test("shows a branch token by its accessible name, not its two lines", async ({
    page,
  }) => {
    await gotoAddress(page, ADDR.benzene);

    await expect(tokenAt(page, 8)).toHaveAccessibleName(tokenLabel(8, "[=Branch1]"));
    await expect(tokenByLabel(page, 7, "[Ring1]")).toBeVisible();
  });
});

test.describe("FR-11 with the keyboard only", () => {
  test("arrow keys, Enter, and the picker keys reach phenol", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await waitForEngine(page);

    await tokenAt(page, 1).focus();
    for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
    expect(await focusedLabel(page)).toBe(tokenLabel(9, "[nop]"));

    await page.keyboard.press("Enter");
    const picker = page.getByTestId("token-picker");
    await expect(picker).toBeVisible();
    // Focus opens on the tile of the current token.
    await expect(pickerTile(page, "[nop]")).toBeFocused();

    await page.keyboard.press("Home");
    await expect(pickerTile(page, TILES[0])).toBeFocused();
    await page.keyboard.press("End");
    await expect(pickerTile(page, TILES[TILES.length - 1])).toBeFocused();

    await page.keyboard.press("Home");
    for (let i = 0; i < TILES.indexOf("[O]"); i++) {
      await page.keyboard.press("ArrowRight");
    }
    await expect(pickerTile(page, "[O]")).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(picker).toBeHidden();
    expect(await hashOf(page)).toBe(`#a=${ADDR.phenol}`);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.phenol);
    await expect(tokenAt(page, 9)).toBeFocused();
  });

  test("the Space key opens the picker and Escape closes it", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);

    await tokenAt(page, 3).focus();
    await page.keyboard.press("Space");
    await expect(page.getByTestId("token-picker")).toBeVisible();
    await expect(pickerTile(page, "[C]")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("token-picker")).toBeHidden();
    await expect(tokenAt(page, 3)).toBeFocused();
    expect(await hashOf(page)).toBe(`#a=${ADDR.benzene}`);
  });
});

test.describe("FR-11 the token picker", () => {
  test("holds the 32 tokens and a Close button", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await tokenAt(page, 9).click();

    const picker = page.getByTestId("token-picker");
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("button")).toHaveCount(TILES.length + 1);
    for (const token of TILES) {
      await expect(pickerTile(page, token)).toBeVisible();
    }

    await picker.getByRole("button", { name: "Close", exact: true }).click();
    await expect(picker).toBeHidden();
    await expect(tokenAt(page, 9)).toBeFocused();
  });

  test("Tab stays inside the dialog and reaches the tiles", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await tokenAt(page, 1).click();
    await expect(page.getByTestId("token-picker")).toBeVisible();

    await page.keyboard.press("Tab");

    const insideDialog = await page.evaluate(
      () => document.activeElement?.closest('[data-testid="token-picker"]') !== null,
    );
    expect(insideDialog).toBe(true);
  });

  test("a click on the backdrop closes it and changes nothing", async ({ page }) => {
    await gotoAddress(page, ADDR.benzene);
    await tokenAt(page, 9).click();
    const picker = page.getByTestId("token-picker");
    await expect(picker).toBeVisible();

    // A point outside the dialog box: the backdrop, which targets the dialog.
    await page.mouse.click(4, 4);

    await expect(picker).toBeHidden();
    expect(await hashOf(page)).toBe(`#a=${ADDR.benzene}`);
    await expect(tokenAt(page, 9)).toHaveAccessibleName(tokenLabel(9, "[nop]"));
  });
});

test("FR-11 a token change works with the engine blocked", async ({ page }) => {
  await blockEngine(page);
  await gotoAddress(page, ADDR.benzene);
  await expect(page.getByTestId("smiles")).toHaveText(SMILES.benzene);

  await setToken(page, 9, "[O]");

  expect(await hashOf(page)).toBe(`#a=${ADDR.phenol}`);
  await expect(page.getByTestId("smiles")).toHaveText(SMILES.phenol);
  await expect(page.getByTestId("drawing")).toHaveCount(0);
});
