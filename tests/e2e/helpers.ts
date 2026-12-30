// Shared helpers for the Chemical Babel end-to-end suite.
// Elements are found by the data-testid table of PRD section 5, plus roles and
// accessible names. Copy strings are the copy tables of PRD section 5.
import { expect, type Locator, type Page, type Route } from "@playwright/test";

declare global {
  interface Window {
    /** Set by the FR-1 timing init script: performance.now() of the first SMILES text. */
    __smilesAt?: number | null;
  }
}

export const ORIGIN = "http://localhost:4173";

/** The engine is a 7.4 MB WebAssembly download plus compile. */
/** The engine is a 2.4 MB download plus a WebAssembly compile: about 1 s idle, under 2 s with four
 *  pages at once, and slower on a shared CI runner. 30 s leaves room without hiding a real failure. */
export const ENGINE_TIMEOUT = 30_000;

/** Every engine asset: the worker's script fetch and its .wasm fetch. */
const RDKIT_ROUTE = "**/rdkit/**";
const RDKIT_SCRIPT = "**/rdkit/2026.9.2/RDKit_minimal.js";

/** Addresses used by the suite (PRD sections 3, 11). */
export const ADDR = {
  paracetamol: "0z3se6e9yl94yj5ynxjb",
  aspirin: "33kvjak3q2800fr5xz0g",
  benzene: "3bm135vway789uwy9cwz",
  phenol: "037xmdmztpqzyux32l7j",
  ethanol: "3b6pvvf57uoh7g7fcvod",
  aminoMethanol: "0alhkt55lcdkdiw9qhul",
  empty: "27ze5m24y4v4psdvgl07",
  icosane: "2v7v996at19b3wtxvybw",
  ring: "2kyb6blm55i8wuxkh10v",
  highest: "3ewfdnca0n6ld1ggvfgf",
  aboveHighest: "3ewfdnca0n6ld1ggvfgg",
} as const;

/** SMILES of decode(), as the shelf shows them. */
export const SMILES = {
  paracetamol: "CC(=O)NC1=CC=C(O)C=C1",
  aspirin: "CC(=O)OC1=CC=CC=C1C(=O)O",
  benzene: "C1=CC=CC=C1",
  phenol: "C1=CC=CC=C1O",
  ethanol: "CCO",
  aminoMethanol: "NCO",
  icosane: "CCCCCCCCCCCCCCCCCCCC",
  ring: "C1CC1",
} as const;

/** The copy tables of PRD section 5. */
export const COPY = {
  lede:
    "A library of 1,267,650,600,228,229,401,496,703,205,376 molecule strings. Each string has one shelf.",
  searchHint: "Search ignores stereochemistry and isotopes.",
  searchInvalid: "RDKit cannot read this text as SMILES.",
  searchFragments:
    "This input has more than one molecule. Each shelf holds one molecule.",
  searchAtoms:
    "This molecule has an atom that the library cannot write. The library has neutral B, C, N, O, P, S, F, Cl, Br, and I atoms only.",
  searchLength:
    "This molecule needs more than 20 tokens. It is too large for the library.",
  searchMismatch: "The library has no string of 20 tokens for this molecule.",
  searchEngineFailed:
    "The chemistry engine is not available. Search needs the engine.",
  addressError:
    "This is not an address of the library. An address has 20 characters from 0 to 9 and a to z. The highest address is 3ewfdnca0n6ld1ggvfgf.",
  shelfError:
    "There is no shelf at this address. An address has 20 characters from 0 to 9 and a to z.",
  emptyShelf:
    "This shelf is empty. Its string has no atom token. The library has 672,749,994,932,560,009,201 empty shelves.",
  validNote:
    "Each atom on this shelf obeys the bond limits of the library. This does not mean that the molecule is stable or that a chemist can make it.",
  engineLoading: "Loading the chemistry engine (2.4 MB).",
  engineFailed:
    "The chemistry engine did not load. The address, the tokens, and the SMILES still work.",
  engineStopped: "The chemistry engine stopped. Reload the page.",
  about1:
    "The library holds each string of 20 tokens from an alphabet of 32 SELFIES tokens. That is 1,267,650,600,228,229,401,496,703,205,376 strings. The app computes each shelf from its address. It stores nothing.",
  about5:
    "The properties are computed estimates from RDKit. The app gives no synthesis route and no prediction of biological activity, toxicity, or safety. Do not use it for medical or laboratory decisions.",
  about6:
    "This app uses RDKit (BSD 3-Clause License). Its decoder is derived from selfies (Apache License 2.0), copyright the selfies authors, changed for a fixed alphabet.",
} as const;

/** Goal text of each challenge (PRD section 5). */
export const GOAL_TEXT = {
  c1: "Find a ring in 10 draws",
  c2: "Make a molecule with a ring",
  c3: "Make a molecule with TPSA 60 or more, cLogP -1 or less, and 6 or more heavy atoms",
  c4: "Make a molecule with cLogP 4 or more and weight 200 or less",
  c5: "Make a molecule that passes the drug-like rules",
  c6: "Make paracetamol",
} as const;

/** The c1 goal-open copy of section 5 is its own line, not the capitalised panel goal text. */
export const C1_GOAL_LINE = "Goal: find a ring in 10 draws.";

export const CHALLENGE_NAME = {
  c1: "Ten draws",
  c2: "Close a ring",
  c3: "Polar",
  c4: "Greasy",
  c5: "Drug-like",
  c6: "Paracetamol",
} as const;

export const STORAGE = {
  mode: "chemical-babel.mode",
  best: "chemical-babel.best",
} as const;

/** An address is 20 characters of lowercase base 36. */
export const isValidAddress = (text: string): boolean =>
  /^[0-9a-z]{20}$/.test(text);

// --- navigation -------------------------------------------------------------

export const gotoAddress = (page: Page, address: string, query = ""): Promise<unknown> =>
  page.goto(`/#a=${address}${query}`);

export const hashOf = (page: Page): Promise<string> =>
  page.evaluate(() => location.hash);

// --- engine control ---------------------------------------------------------

/** FR-4: the engine never loads. Call before goto. */
export const blockEngine = async (page: Page): Promise<void> => {
  await page.route(RDKIT_ROUTE, (route) => route.abort());
};

/**
 * Keeps the engine in the Loading state until release(). A held request also
 * blocks the load event, so navigate with { waitUntil: "domcontentloaded" }.
 */
export async function holdEngine(page: Page): Promise<{ release: () => Promise<void> }> {
  const held: Route[] = [];
  let released = false;
  await page.route(RDKIT_ROUTE, async (route) => {
    if (released) {
      await route.continue();
      return;
    }
    held.push(route);
  });
  return {
    async release() {
      released = true;
      for (const route of held.splice(0)) {
        await route.continue().catch(() => undefined);
      }
    },
  };
}

/**
 * FR-17: the resolved module's get_mol throws for one SMILES. The engine runs
 * in a worker, so the module is patched by appending a wrapper to the script
 * itself. overloadTable must travel with it: embind dispatch reads it.
 */
export async function breakEngineFor(page: Page, smiles: string): Promise<void> {
  await page.route(RDKIT_SCRIPT, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const patch = `
;(function () {
  var original = initRDKitModule;
  initRDKitModule = function () {
    return original.apply(null, arguments).then(function (mod) {
      var getMol = mod.get_mol;
      mod.get_mol = Object.assign(function () {
        if (arguments[0] === ${JSON.stringify(smiles)}) {
          throw new Error("engine call failed on purpose");
        }
        return getMol.apply(mod, arguments);
      }, { overloadTable: getMol.overloadTable });
      return mod;
    });
  };
})();
`;
    await route.fulfill({ response, body: body + patch });
  });
}

/** engine-status is empty: the engine is Ready. Use it on a shelf with no drawing. */
export const waitForEngineIdle = (page: Page): Promise<void> =>
  expect(page.getByTestId("engine-status")).toHaveText("", {
    timeout: ENGINE_TIMEOUT,
  });

/** Engine Ready on a shelf that has a molecule: the drawing is on screen too. */
export async function waitForEngine(page: Page): Promise<void> {
  await expect(page.getByTestId("drawing")).toBeVisible({ timeout: ENGINE_TIMEOUT });
  await waitForEngineIdle(page);
}

/** Collects console output and uncaught page errors. */
export function watchConsole(page: Page): { messages: string[]; errors: string[] } {
  const messages: string[] = [];
  const errors: string[] = [];
  page.on("console", (message) => {
    messages.push(`${message.type()}: ${message.text()}`);
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return { messages, errors };
}

// --- shelf ------------------------------------------------------------------

export const shelfCard = (page: Page): Locator =>
  page.getByRole("region", { name: "Shelf" });

export const addressText = async (page: Page): Promise<string> =>
  ((await page.getByTestId("address").textContent()) ?? "").trim();

/**
 * Looks a property up by its row header and returns its one cell.
 * props is a <table> with <th scope="row"> row headers (FR-5).
 */
export const propRow = (page: Page, header: string): Locator =>
  page
    .getByTestId("props")
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name: header, exact: true }) })
    .getByRole("cell");

// --- tokens -----------------------------------------------------------------

/** Token N is 1-based. Token buttons never carry their token as visible text. */
export const tokenAt = (page: Page, position: number): Locator =>
  page.getByTestId("tokens").getByRole("button").nth(position - 1);

export const tokenLabel = (position: number, token: string): string =>
  `Token ${position}: ${token}. Change.`;

export const tokenByLabel = (page: Page, position: number, token: string): Locator =>
  page.getByRole("button", { name: tokenLabel(position, token), exact: true });

/** A picker tile's accessible name is the exact token. */
export const pickerTile = (page: Page, token: string): Locator =>
  page.getByTestId("token-picker").getByRole("button", { name: token, exact: true });

/** Reads the focused element's accessible name, never its text. */
export const focusedLabel = (page: Page): Promise<string> =>
  page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");

/** Changes one token with the mouse and waits for the new address. */
export async function setToken(
  page: Page,
  position: number,
  token: string,
): Promise<void> {
  const before = await addressText(page);
  await tokenAt(page, position).click();
  await expect(page.getByTestId("token-picker")).toBeVisible();
  await pickerTile(page, token).click();
  await expect(page.getByTestId("token-picker")).toBeHidden();
  await expect(page.getByTestId("address")).not.toHaveText(before);
}

// --- controls ---------------------------------------------------------------

export const modeRadio = (page: Page, label: "Drug-like" | "Any shelf"): Locator =>
  page.getByTestId("mode").getByRole("radio", { name: label, exact: true });

/** The app saves the mode on change, so a saved value needs a real change. */
export async function setMode(
  page: Page,
  label: "Drug-like" | "Any shelf",
): Promise<void> {
  const other = label === "Drug-like" ? "Any shelf" : "Drug-like";
  if (await modeRadio(page, label).isChecked()) {
    await modeRadio(page, other).check();
  }
  await modeRadio(page, label).check();
  await expect(modeRadio(page, label)).toBeChecked();
}

/** Presses Random and waits for a different address. Returns the new address. */
export async function pressRandom(page: Page): Promise<string> {
  const before = await addressText(page);
  await page.getByTestId("random").click();
  await expect(page.getByTestId("address")).not.toHaveText(before, {
    timeout: ENGINE_TIMEOUT,
  });
  return addressText(page);
}

export async function expectNotBusy(button: Locator): Promise<void> {
  await expect(button).not.toHaveAttribute("aria-busy", "true");
  await expect(button).toBeEnabled();
}

export async function search(page: Page, input: string): Promise<void> {
  await page.getByTestId("search-input").fill(input);
  await page.getByTestId("search-button").click();
}

export async function goToAddressField(page: Page, input: string): Promise<void> {
  await page.getByTestId("address-input").fill(input);
  await page.getByTestId("go-button").click();
}

// --- challenges -------------------------------------------------------------

/** Opens the Challenges panel the way a visitor does: a click on its summary. */
export async function openChallenges(page: Page): Promise<Locator> {
  const panel = page.getByTestId("challenges");
  if (!(await panel.evaluate((d) => (d as HTMLDetailsElement).open))) await panel.locator("summary").click();
  await expect(panel).toHaveJSProperty("open", true);
  return panel;
}

export const challengeRow = (page: Page, name: string): Locator =>
  page.getByTestId("challenges").getByRole("listitem").filter({ hasText: name });

export async function startChallenge(page: Page, name: string): Promise<void> {
  await openChallenges(page);
  await challengeRow(page, name).getByRole("button", { name: "Start" }).click();
}

export const goalBar = (page: Page): Locator => page.getByTestId("goal-bar");

export const readStorage = (page: Page, key: string): Promise<string | null> =>
  page.evaluate((name) => localStorage.getItem(name), key);
