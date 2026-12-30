// FR-16 Same-origin requests only (T-16), and no Content-Security-Policy
// message in the console. One test walks flows F-1 to F-6.
import { expect, test } from "@playwright/test";
import {
  ADDR,
  CHALLENGE_NAME,
  ENGINE_TIMEOUT,
  ORIGIN,
  SMILES,
  addressText,
  goToAddressField,
  goalBar,
  gotoAddress,
  search,
  setMode,
  setToken,
  startChallenge,
  waitForEngine,
  watchConsole,
} from "./helpers";

test("FR-16 flows F-1 to F-6 send no request to another origin", async ({ page }) => {
  test.setTimeout(120_000);

  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  const seen = watchConsole(page);

  // F-1 open a shared link.
  await gotoAddress(page, ADDR.paracetamol);
  await waitForEngine(page);
  await expect(page.getByTestId("pubchem-link")).toBeVisible();

  // F-2 random, both modes.
  await setMode(page, "Any shelf");
  const uniform = await addressText(page);
  await page.getByTestId("random").click();
  await expect(page.getByTestId("address")).not.toHaveText(uniform, {
    timeout: ENGINE_TIMEOUT,
  });
  await setMode(page, "Drug-like");
  const drawn = await addressText(page);
  await page.getByTestId("random").click();
  await expect(page.getByTestId("address")).not.toHaveText(drawn, {
    timeout: ENGINE_TIMEOUT,
  });

  // F-3 search by SMILES.
  await search(page, "c1ccccc1");
  await expect(page.getByTestId("address")).toHaveText(ADDR.benzene, {
    timeout: ENGINE_TIMEOUT,
  });

  // F-4 change one token.
  await setToken(page, 9, "[O]");
  await expect(page.getByTestId("smiles")).toHaveText(SMILES.phenol);

  // F-5 go to an address.
  await goToAddressField(page, ADDR.paracetamol);
  await expect(page.getByTestId("address")).toHaveText(ADDR.paracetamol);

  // F-6 do a challenge.
  await startChallenge(page, CHALLENGE_NAME.c2);
  await expect(goalBar(page)).toBeVisible();

  const foreign = urls.filter(
    (url) => /^https?:/.test(url) && !url.startsWith(ORIGIN),
  );
  expect(foreign, `requests to another origin: ${foreign.join(", ")}`).toEqual([]);

  const policy = seen.messages.filter((text) =>
    /content.security.policy/i.test(text),
  );
  expect(policy, `policy messages: ${policy.join(" | ")}`).toEqual([]);
  expect(seen.errors).toEqual([]);
});
