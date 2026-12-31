// F-1 Open a shared link. Assertions: FR-1, FR-2, FR-3, FR-6 (T-4) and
// FR-4, FR-5, FR-17 (T-6). FR-15 is checked here too, because the About panel
// is part of the first page the visitor opens.
import { expect, test } from "@playwright/test";
import {
  ADDR,
  COPY,
  ENGINE_TIMEOUT,
  SMILES,
  addressText,
  blockEngine,
  breakEngineFor,
  expectNotBusy,
  gotoAddress,
  hashOf,
  holdEngine,
  propRow,
  waitForEngine,
  watchConsole,
} from "./helpers";

test.describe("FR-1 read an address", () => {
  test("shows the address, the 20 tokens, and the SMILES", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);

    await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
    await expect(page.getByTestId("tokens").getByRole("button")).toHaveCount(20);
    await expect(
      page.getByRole("button", { name: "Token 1: [C]. Change.", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Token 18: [nop]. Change.", exact: true }),
    ).toBeVisible();
  });

  test("shows the SMILES within 100 ms of DOMContentLoaded", async ({ page }) => {
    await page.addInitScript(() => {
      window.__smilesAt = null;
      const observer = new MutationObserver(() => {
        const node = document.querySelector('[data-testid="smiles"]');
        if (node && (node.textContent ?? "").trim() !== "") {
          window.__smilesAt = performance.now();
          observer.disconnect();
        }
      });
      // document.documentElement is still null when an init script runs, so observe the document.
      observer.observe(document, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    });

    await gotoAddress(page, ADDR.paracetamol);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);

    const elapsed = await page.evaluate(() => {
      const nav = performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming;
      return window.__smilesAt === null || window.__smilesAt === undefined
        ? null
        : window.__smilesAt - nav.domContentLoadedEventEnd;
    });

    expect(elapsed).not.toBeNull();
    expect(elapsed as number).toBeLessThanOrEqual(100);
  });

  test("shelf-summary names the address, the SMILES, and the heavy atoms", async ({
    page,
  }) => {
    await gotoAddress(page, ADDR.paracetamol);
    const summary = page.getByTestId("shelf-summary");
    await expect(summary).toContainText(ADDR.paracetamol);
    await expect(summary).toContainText(SMILES.paracetamol);
    await expect(summary).toContainText("11");
  });

  test("a hashchange reads the new address", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await page.evaluate((address) => {
      location.hash = `#a=${address}`;
    }, ADDR.benzene);

    await expect(page.getByTestId("address")).toHaveText(ADDR.benzene);
    await expect(page.getByTestId("smiles")).toHaveText(SMILES.benzene);
  });
});

test("FR-2 a fragment with no address opens paracetamol", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(new RegExp(`#a=${ADDR.paracetamol}$`));
  await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
  // replaceState, so there is nothing to go back to inside the app.
  expect(await hashOf(page)).toBe(`#a=${ADDR.paracetamol}`);
});

test.describe("FR-3 an invalid address in the URL", () => {
  for (const bad of ["zzzzzzzzzzzzzzzzzzzz", "abc"]) {
    test(`/#a=${bad} shows shelf-error and no console error`, async ({ page }) => {
      const seen = watchConsole(page);
      await gotoAddress(page, bad);

      await expect(page.getByTestId("shelf-error")).toBeVisible();
      await expect(page.getByTestId("shelf-error")).toContainText(COPY.shelfError);
      await expect(
        page.getByTestId("shelf-error").getByRole("button", { name: "Random" }),
      ).toBeVisible();
      await expect(page.getByTestId("drawing")).toHaveCount(0);
      await expect(page.getByTestId("props")).toHaveCount(0);
      // The app does not change the URL.
      expect(await hashOf(page)).toBe(`#a=${bad}`);

      await expect(page.getByTestId("engine-status")).toHaveText("", {
        timeout: ENGINE_TIMEOUT,
      });
      expect(seen.errors).toEqual([]);
    });
  }
});

test("the three lookup links carry the right molecule, with the SMILES encoded", async ({ page }) => {
  await gotoAddress(page, ADDR.paracetamol);
  await waitForEngine(page);

  // Each destination gets the canonical SMILES or the InChIKey of this shelf, and opens safely.
  await expect(page.getByTestId("molview-link")).toHaveAttribute(
    "href",
    "https://molview.org/?q=CC(%3DO)Nc1ccc(O)cc1",
  );
  await expect(page.getByTestId("depict-link")).toHaveAttribute(
    "href",
    /^https:\/\/www\.simolecule\.com\/cdkdepict\/depict\/cow\/svg\?smi=CC\(%3DO\)Nc1ccc\(O\)cc1&/,
  );
  for (const id of ["molview-link", "pubchem-link", "depict-link"]) {
    await expect(page.getByTestId(id)).toHaveAttribute("target", "_blank");
    await expect(page.getByTestId(id)).toHaveAttribute("rel", /noopener/);
    await expect(page.getByTestId(id)).toHaveAttribute("rel", /noreferrer/);
  }

  // A raw '#' ends a URL, and the far end would then draw a different, smaller molecule in silence.
  // B#B is the shelf of the all-zero address, so this pins the encoding on a real triple bond.
  await gotoAddress(page, "00000000000000000000");
  await expect(page.getByTestId("smiles")).toHaveText("B#B");
  await expect(page.getByTestId("molview-link")).toHaveAttribute(
    "href",
    "https://molview.org/?q=B%23B",
  );
});

test("FR-6 the empty shelf shows the tokens and the empty copy", async ({ page }) => {
  await gotoAddress(page, ADDR.empty);

  await expect(page.getByTestId("tokens").getByRole("button")).toHaveCount(20);
  await expect(page.getByTestId("smiles")).toHaveText("");
  await expect(page.getByTestId("empty-shelf")).toBeVisible();
  await expect(page.getByTestId("empty-shelf")).toHaveText(COPY.emptyShelf);
  await expect(page.getByTestId("drawing")).toHaveCount(0);
  await expect(page.getByTestId("props")).toHaveCount(0);
  await expect(page.getByTestId("pubchem-link")).toHaveCount(0);
});

test.describe("FR-4 load the engine after first paint", () => {
  test("shows the loading copy while the engine loads", async ({ page }) => {
    const engine = await holdEngine(page);
    await page.goto(`/#a=${ADDR.paracetamol}`, { waitUntil: "domcontentloaded" });

    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineLoading);
    await expect(page.getByTestId("engine-status").locator("progress")).toBeVisible();
    await expect(page.getByTestId("drawing")).toHaveCount(0);

    await engine.release();
    await waitForEngine(page);
  });

  test("a blocked engine keeps the text shelf, shows the failure, and Random works", async ({
    page,
  }) => {
    await blockEngine(page);
    await gotoAddress(page, ADDR.paracetamol);

    await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
    await expect(page.getByTestId("engine-status")).toContainText(COPY.engineFailed, {
      timeout: ENGINE_TIMEOUT,
    });
    await expect(
      page.getByTestId("engine-status").getByRole("button", { name: "Try again" }),
    ).toBeVisible();
    await expect(page.getByTestId("drawing")).toHaveCount(0);
    await expect(page.getByTestId("props")).toHaveCount(0);

    const before = await addressText(page);
    await page.getByTestId("random").click();
    await expect(page.getByTestId("address")).not.toHaveText(before, {
      timeout: ENGINE_TIMEOUT,
    });
    expect(await addressText(page)).toMatch(/^[0-9a-z]{20}$/);
    await expectNotBusy(page.getByTestId("random"));
  });
});

test.describe("FR-5 show the shelf", () => {
  test("paracetamol shows every property, the drawing, and the PubChem link", async ({
    page,
  }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    await expect(propRow(page, "Canonical SMILES")).toHaveText(
      "CC(=O)Nc1ccc(O)cc1",
    );
    await expect(propRow(page, "Molecular weight")).toContainText("151.2");
    await expect(propRow(page, "Molecular weight")).toContainText("g/mol");
    await expect(propRow(page, "cLogP")).toHaveText("1.35");
    await expect(propRow(page, "TPSA")).toContainText("49.3");
    await expect(propRow(page, "H-bond donors")).toHaveText("2");
    await expect(propRow(page, "H-bond acceptors")).toHaveText("3");
    await expect(propRow(page, "Rotatable bonds")).toHaveText("1");
    await expect(propRow(page, "Heavy atoms")).toHaveText("11");
    await expect(propRow(page, "Rings")).toHaveText("1");
    await expect(propRow(page, "Rule of five")).toHaveText("Passes");

    const drawing = page.getByTestId("drawing");
    await expect(drawing).toHaveAttribute("width", "320");
    await expect(drawing).toHaveAttribute("height", "240");
    await expect(drawing).toHaveAttribute("alt", "2D drawing of CC(=O)Nc1ccc(O)cc1");
    await expect(drawing).toHaveAttribute("src", /^blob:/);

    const link = page.getByTestId("pubchem-link");
    await expect(link).toHaveAttribute(
      "href",
      "https://pubchem.ncbi.nlm.nih.gov/#query=RZVAJINKPMORJF-UHFFFAOYSA-N",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAttribute("rel", /noreferrer/);

    await expect(page.getByTestId("valid-note")).toHaveText(COPY.validNote);
    await expect(page.getByTestId("props")).not.toContainText("chi");
  });

  test("icosane shows one rule-of-five violation", async ({ page }) => {
    await gotoAddress(page, ADDR.icosane);
    await waitForEngine(page);

    await expect(propRow(page, "Canonical SMILES")).toHaveText(SMILES.icosane);
    await expect(propRow(page, "Molecular weight")).toContainText("282.6");
    await expect(propRow(page, "cLogP")).toHaveText("8.05");
    await expect(propRow(page, "Rotatable bonds")).toHaveText("17");
    await expect(propRow(page, "Rings")).toHaveText("0");
    await expect(propRow(page, "Rule of five")).toHaveText("1 violation: cLogP above 5");
  });

  test("an address change redraws the shelf within 100 ms", async ({ page }) => {
    await gotoAddress(page, ADDR.paracetamol);
    await waitForEngine(page);

    const elapsed = await page.evaluate(
      ({ hash, weight }) =>
        new Promise<number>((resolve, reject) => {
          const started = performance.now();
          const done = (): boolean => {
            const rows = document.querySelectorAll('[data-testid="props"] tr');
            for (const row of Array.from(rows)) {
              const header = (row.querySelector("th")?.textContent ?? "").trim();
              const cell = row.querySelector("td")?.textContent ?? "";
              if (header === "Molecular weight" && cell.includes(weight)) {
                observer.disconnect();
                window.clearTimeout(timer);
                resolve(performance.now() - started);
                return true;
              }
            }
            return false;
          };
          const observer = new MutationObserver(() => {
            done();
          });
          const timer = window.setTimeout(() => {
            observer.disconnect();
            reject(new Error("the property table did not update"));
          }, 5000);
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
          });
          location.hash = hash;
          done();
        }),
      { hash: `#a=${ADDR.aspirin}`, weight: "180.2" },
    );

    expect(elapsed).toBeLessThanOrEqual(100);
    await expect(propRow(page, "Canonical SMILES")).toHaveText(
      "CC(=O)Oc1ccccc1C(=O)O",
    );
  });
});

test("FR-17 an engine call that throws stops the engine", async ({ page }) => {
  test.setTimeout(90_000);
  await breakEngineFor(page, SMILES.aspirin);
  await gotoAddress(page, ADDR.aspirin);

  // The failing describe call stops the engine.
  await expect(page.getByTestId("engine-status")).toContainText(COPY.engineStopped, {
    timeout: ENGINE_TIMEOUT,
  });
  await expect(
    page.getByTestId("engine-status").getByRole("button", { name: "Reload" }),
  ).toBeVisible();
  await expect(page.getByTestId("smiles")).toHaveText(SMILES.aspirin);
  await expect(page.getByTestId("drawing")).toHaveCount(0);
  await expect(page.getByTestId("props")).toHaveCount(0);

  // A later shelf gets no drawing either: the app makes no more engine calls.
  await page.evaluate((address) => {
    location.hash = `#a=${address}`;
  }, ADDR.paracetamol);
  await expect(page.getByTestId("smiles")).toHaveText(SMILES.paracetamol);
  await expect(page.getByTestId("drawing")).toHaveCount(0);
  await expect(page.getByTestId("props")).toHaveCount(0);

  // Random falls back to a uniform shelf and the busy state ends.
  const before = await addressText(page);
  await page.getByTestId("random").click();
  await expect(page.getByTestId("address")).not.toHaveText(before, {
    timeout: ENGINE_TIMEOUT,
  });
  expect(await addressText(page)).toMatch(/^[0-9a-z]{20}$/);
  await expectNotBusy(page.getByTestId("random"));

  // Reload gives a working engine again.
  await page.evaluate((address) => {
    location.hash = `#a=${address}`;
  }, ADDR.paracetamol);
  await page
    .getByTestId("engine-status")
    .getByRole("button", { name: "Reload" })
    .click();
  await waitForEngine(page);
  await expect(propRow(page, "Molecular weight")).toContainText("151.2");
});

test("FR-15 the About panel states the size, the limits, and the licences", async ({
  page,
}) => {
  await gotoAddress(page, ADDR.paracetamol);

  await expect(page.getByTestId("lede")).toHaveText(COPY.lede);

  const about = page.getByTestId("about");
  await about.locator("summary").click();
  await expect(about).toContainText("1,267,650,600,228,229,401,496,703,205,376");
  await expect(about).toContainText(COPY.about1);
  await expect(about).toContainText(COPY.about5);
  await expect(about).toContainText("Apache License 2.0");
  await expect(about).toContainText(COPY.about6);
});
