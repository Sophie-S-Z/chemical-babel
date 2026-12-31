// F-6 Do a challenge. Assertions: FR-13 (T-14).
import { expect, test } from "@playwright/test";
import {
  ADDR,
  CHALLENGE_NAME,
  COPY,
  ENGINE_TIMEOUT,
  C1_GOAL_LINE,
  GOAL_TEXT,
  SMILES,
  STORAGE,
  addressText,
  challengeRow,
  goToAddressField,
  goalBar,
  gotoAddress,
  hashOf,
  holdEngine,
  modeRadio,
  openChallenges,
  readStorage,
  search,
  setMode,
  setToken,
  startChallenge,
  waitForEngine,
  waitForEngineIdle,
} from "./helpers";

test.describe("FR-13 the Challenges panel", () => {
  test("lists the six challenges with goal, par, and best", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await openChallenges(page);

    const rows = page.getByTestId("challenges").getByRole("listitem");
    await expect(rows).toHaveCount(6);

    for (const [id, name] of Object.entries(CHALLENGE_NAME)) {
      const row = challengeRow(page, name);
      await expect(row).toContainText(GOAL_TEXT[id as keyof typeof GOAL_TEXT]);
      await expect(row).toContainText("Best: none.");
      await expect(row.getByRole("button", { name: "Start" })).toBeVisible();
    }

    await expect(challengeRow(page, CHALLENGE_NAME.c1)).toContainText("Par: none.");
    await expect(challengeRow(page, CHALLENGE_NAME.c2)).toContainText("Par: 5.");
    await expect(challengeRow(page, CHALLENGE_NAME.c6)).toContainText("Par: 17.");
  });

  test("the tally counts solved challenges and the running one is marked", async ({
    page,
  }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await openChallenges(page);
    await expect(page.getByTestId("challenge-tally")).toHaveText("0 of 6 solved");

    // c2 asks for a ring, and paracetamol has one, so starting it solves it at once.
    await startChallenge(page, CHALLENGE_NAME.c2);
    await gotoAddress(page, ADDR.paracetamol, "&c=c2");
    await waitForEngine(page);
    await openChallenges(page);

    await expect(page.getByTestId("challenge-tally")).toHaveText("1 of 6 solved");
    const row = challengeRow(page, CHALLENGE_NAME.c2);
    await expect(row).toContainText("Running.");
    await expect(row).toHaveAttribute("data-solved", "");
    await expect(challengeRow(page, CHALLENGE_NAME.c3)).not.toContainText("Running.");
  });
});

test.describe("FR-13 challenges c2 to c6", () => {
  test("Start on c2 opens the start address with the key c", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await startChallenge(page, CHALLENGE_NAME.c2);

    expect(await hashOf(page)).toBe(`#a=${ADDR.empty}&c=c2`);
    await expect(goalBar(page)).toBeVisible();
    await expect(goalBar(page)).toContainText(CHALLENGE_NAME.c2);
    await expect(goalBar(page)).toContainText(GOAL_TEXT.c2);
    await expect(goalBar(page)).toContainText("Tokens used: 0");
    await expect(goalBar(page)).toContainText("Par: 5");
    await expect(page.getByTestId("empty-shelf")).toBeVisible();
  });

  test("a reload keeps the challenge", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await startChallenge(page, CHALLENGE_NAME.c2);

    await page.reload();

    expect(await hashOf(page)).toBe(`#a=${ADDR.empty}&c=c2`);
    await expect(goalBar(page)).toBeVisible();
    await expect(goalBar(page)).toContainText(GOAL_TEXT.c2);
  });

  test("the goal bar shows the open copy until the engine is ready", async ({
    page,
  }) => {
    const engine = await holdEngine(page);
    await page.goto(`/#a=${ADDR.ring}&c=c2`, { waitUntil: "domcontentloaded" });

    await expect(goalBar(page)).toContainText(GOAL_TEXT.c2);
    await expect(goalBar(page)).toContainText("Tokens used: 5");

    await engine.release();
    await expect(goalBar(page)).toContainText("Solved with 5 tokens. Par: 5.", {
      timeout: ENGINE_TIMEOUT,
    });
  });

  test("a solved shelf shows the score, the par, and saves the best", async ({
    page,
  }) => {
    await page.goto(`/#a=${ADDR.ring}&c=c2`);
    await waitForEngine(page);

    await expect(goalBar(page)).toContainText("Solved with 5 tokens. Par: 5.");
    expect(JSON.parse((await readStorage(page, STORAGE.best)) ?? "{}")).toMatchObject({
      c2: 5,
    });

    await openChallenges(page);
    await expect(challengeRow(page, CHALLENGE_NAME.c2)).toContainText("Best: 5.");
  });

  test("Close removes the key c and keeps the address", async ({ page }) => {
    await page.goto(`/#a=${ADDR.ring}&c=c2`);
    await expect(goalBar(page)).toBeVisible();

    await goalBar(page).getByRole("button", { name: "Close", exact: true }).click();

    expect(await hashOf(page)).toBe(`#a=${ADDR.ring}`);
    await expect(goalBar(page)).toHaveCount(0);
    await expect(page.getByTestId("address")).toHaveText(ADDR.ring);
  });

  test("the key c survives a token change, Random, Find, and Go", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");
    await startChallenge(page, CHALLENGE_NAME.c2);
    await waitForEngineIdle(page);

    await setToken(page, 1, "[C]");
    expect(await hashOf(page)).toMatch(/^#a=[0-9a-z]{20}&c=c2$/);

    const before = await addressText(page);
    await page.getByTestId("random").click();
    await expect(page.getByTestId("address")).not.toHaveText(before, {
      timeout: ENGINE_TIMEOUT,
    });
    expect(await hashOf(page)).toMatch(/^#a=[0-9a-z]{20}&c=c2$/);

    await search(page, "CCO");
    await expect(page.getByTestId("address")).toHaveText(ADDR.ethanol, {
      timeout: ENGINE_TIMEOUT,
    });
    expect(await hashOf(page)).toBe(`#a=${ADDR.ethanol}&c=c2`);

    await goToAddressField(page, ADDR.benzene);
    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene);
    expect(await hashOf(page)).toBe(`#a=${ADDR.benzene}&c=c2`);
    await expect(goalBar(page)).toBeVisible();
  });

  test("a valid c with no a opens the start address of that challenge", async ({
    page,
  }) => {
    await page.goto("/#c=c3");

    await expect(page.getByTestId("address")).toHaveText(ADDR.empty);
    await expect(goalBar(page)).toContainText(CHALLENGE_NAME.c3);
    await expect(goalBar(page)).toContainText(GOAL_TEXT.c3);
  });

  test("a valid c with an invalid a shows shelf-error and no goal bar", async ({
    page,
  }) => {
    await page.goto("/#a=abc&c=c2");

    await expect(page.getByTestId("shelf-error")).toBeVisible();
    await expect(page.getByTestId("shelf-error")).toContainText(COPY.shelfError);
    await expect(goalBar(page)).toHaveCount(0);
  });
});

test.describe("FR-13 a challenge on an address that is not a shelf", () => {
  test("shows no goal bar, and the panel does not call the challenge running", async ({
    page,
  }) => {
    await page.goto("/#a=zzz&c=c2");
    await expect(page.getByTestId("shelf-error")).toBeVisible();
    await expect(goalBar(page)).toHaveCount(0);

    // With no bar there is no Close, so the panel must not claim the challenge is under way.
    await openChallenges(page);
    await expect(challengeRow(page, CHALLENGE_NAME.c2)).not.toContainText("Running.");
  });
});

test.describe("FR-13 challenge c1", () => {
  test("Start keeps the shelf and the URL, and counts the draws", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");
    await setMode(page, "Drug-like");
    expect(await readStorage(page, STORAGE.mode)).toBe("druglike");

    await startChallenge(page, CHALLENGE_NAME.c1);

    expect(await hashOf(page)).toBe(`#a=${ADDR.paracetamol}`);
    await expect(goalBar(page)).toContainText(C1_GOAL_LINE);
    await expect(goalBar(page)).toContainText("Draws used: 0 of 10");
    await expect(modeRadio(page, "Drug-like")).toBeDisabled();
    await expect(modeRadio(page, "Any shelf")).toBeDisabled();

    // Random uses mode Any shelf, so it needs no engine.
    const before = await addressText(page);
    await page.getByTestId("random").click();
    await expect(page.getByTestId("address")).not.toHaveText(before, {
      timeout: ENGINE_TIMEOUT,
    });
    // About 9 % of uniform shelves hold a ring, so draw 1 may already solve c1. Both are correct.
    await expect(goalBar(page)).toContainText(/Draws used: 1 of 10|Ring found in 1 draws\./);
    expect(await hashOf(page)).toMatch(/^#a=[0-9a-z]{20}$/);

    // The app does not write the c1 mode to localStorage.
    expect(await readStorage(page, STORAGE.mode)).toBe("druglike");
  });

  test("a reload ends c1 and gives the mode control back", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");
    await startChallenge(page, CHALLENGE_NAME.c1);
    await expect(modeRadio(page, "Any shelf")).toBeDisabled();

    await page.reload();

    await expect(goalBar(page)).toHaveCount(0);
    await expect(modeRadio(page, "Any shelf")).toBeChecked();
    await expect(modeRadio(page, "Any shelf")).toBeEnabled();
  });

  test("Close ends c1 and gives the saved mode back", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await setMode(page, "Any shelf");
    await startChallenge(page, CHALLENGE_NAME.c1);

    await goalBar(page).getByRole("button", { name: "Close", exact: true }).click();

    await expect(goalBar(page)).toHaveCount(0);
    await expect(modeRadio(page, "Any shelf")).toBeChecked();
    await expect(modeRadio(page, "Any shelf")).toBeEnabled();
    expect(await hashOf(page)).toBe(`#a=${ADDR.paracetamol}`);
  });

  test("a c1 fragment is ignored", async ({ page }) => {
    await page.goto(`/#a=${ADDR.ring}&c=c1`);

    await expect(page.getByTestId("address")).toHaveText(ADDR.ring);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.ring);
    await expect(goalBar(page)).toHaveCount(0);
  });

  test("Start on c1 while c2 is active removes the key c", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await startChallenge(page, CHALLENGE_NAME.c2);
    expect(await hashOf(page)).toBe(`#a=${ADDR.empty}&c=c2`);

    await startChallenge(page, CHALLENGE_NAME.c1);

    expect(await hashOf(page)).toBe(`#a=${ADDR.empty}`);
    await expect(goalBar(page)).toContainText(C1_GOAL_LINE);
    await expect(goalBar(page)).toContainText("Draws used: 0 of 10");
  });
});
