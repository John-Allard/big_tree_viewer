import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function readScale(page: Page) {
  return page.evaluate(() => {
    const svg = window.__BIG_TREE_VIEWER_CANVAS_TEST__!.buildCurrentSvgForTest()!;
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    const fills = [...doc.querySelectorAll("path[fill], rect[fill]")]
      .filter(element => /^rgba\((249,249,127|255,230,25|253,154,82|127,198,78|52,178,201),/.test(element.getAttribute("fill") ?? ""))
      .map(element => ({
        color: element.getAttribute("fill"),
        width: Number(element.getAttribute("width")),
        height: Number(element.getAttribute("height")),
        path: element.getAttribute("d"),
      }))
      .filter(band => band.height !== 16);
    const labels = [...doc.querySelectorAll('text[fill="#263241"]')].map(text => text.textContent);
    const ages = [...doc.querySelectorAll('text[fill="#475569"], text[fill="#6b7280"]')]
      .map(text => text.textContent).filter(text => /^\d/.test(text ?? ""));
    return { fills, labels, ages };
  });
}

test("geologic stripe style and opacity survive saving and reopening a session", async ({ page }) => {
  await page.goto(`/?${new URLSearchParams({ btv_newick: "(A:180,B:180)Root;" })}`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.evaluate(() => {
    window.__BIG_TREE_VIEWER_APP_TEST__!.setShowTimeStripes(true);
    window.__BIG_TREE_VIEWER_APP_TEST__!.setTimeStripeStyle("geologic-periods");
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined, configurable: true });
  });
  await expect.poll(async () => (await readScale(page)).fills.length).toBe(5);
  await page.getByRole("button", { name: /Visual Options/ }).click();
  await page.getByRole("button", { name: "Scale labels settings", exact: true }).click();
  const opacity = page.getByRole("slider", { name: "Band opacity", exact: true });
  await opacity.fill("37");
  await page.getByRole("button", { name: "Close Scale labels settings" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save Session", exact: true }).click();
  const file = await readFile((await (await downloading).path())!);
  await page.evaluate(() => window.__BIG_TREE_VIEWER_APP_TEST__!.setTimeStripeStyle("dashed"));
  await expect.poll(async () => (await readScale(page)).fills.length).toBe(0);

  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Load Session", exact: true }).click();
  await (await choosing).setFiles({
    name: "periods.btvsession", mimeType: "application/octet-stream", buffer: file,
  });
  await expect(page.getByText("Loaded session from periods.btvsession.")).toBeVisible();
  await expect.poll(async () => (await readScale(page)).fills.length).toBe(5);
  await page.getByRole("button", { name: "Scale labels settings", exact: true }).click();
  await expect(opacity).toHaveValue("37");
  expect((await readScale(page)).fills[0].color).toBe("rgba(249,249,127,0.37)");
});

for (const view of ["rectangular", "circular", "fan", "spiral"] as const) {
  test(`${view} geologic bands replace stripes without changing numeric ticks`, async ({ page }, testInfo) => {
    const tips = Array.from({ length: view === "spiral" ? 1000 : 4 }, (_, i) => `Tip${i}:180`);
    await page.route("**/chronogram.nwk", route => route.fulfill({ body: `(${tips.join(",")})Root;` }));
    await page.goto(`/?btv_newick_url=/chronogram.nwk&btv_view=${view}`);
    await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
    await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.fitView());
    const before = await readScale(page);
    expect(before.ages.length).toBeGreaterThan(0);
    await page.getByRole("button", { name: /Visual Options/ }).click();
    await page.getByRole("button", { name: "Scale labels settings", exact: true }).click();
    const opacity = page.getByRole("slider", { name: "Band opacity", exact: true });
    await expect(opacity).toHaveCount(0);
    await page.getByRole("combobox", { name: "Stripe style", exact: true }).selectOption("geologic-periods");
    await expect(opacity).toHaveValue("22");
    await page.getByText("Geologic period key", { exact: true }).click();
    await expect(page.locator(".geologic-period-key li")).toHaveCount(5);
    await expect(page.getByRole("link", { name: "ICS chart 2026/06" })).toBeVisible();
    const after = await readScale(page);
    expect(after.ages).toEqual(before.ages);
    expect(after.fills.map(band => band.color)).toEqual([
      "rgba(249,249,127,0.22)", "rgba(255,230,25,0.22)", "rgba(253,154,82,0.22)",
      "rgba(127,198,78,0.22)", "rgba(52,178,201,0.22)",
    ]);
    if (view === "rectangular") {
      expect(after.fills[4].width / after.fills[3].width).toBeCloseTo((180 - 143.1) / (143.1 - 66), 4);
      expect(after.labels).toContain("Cretaceous");
    } else {
      expect(after.fills.every(band => band.path && !band.path.includes("NaN"))).toBe(true);
    }
    await opacity.fill("40");
    await expect(opacity).toHaveAttribute("aria-valuetext", "40%");
    const adjusted = await readScale(page);
    expect(adjusted.fills.map(band => band.color)).toEqual(after.fills.map(band => band.color?.replace(",0.22)", ",0.4)")));
    expect(adjusted.ages).toEqual(after.ages);
    expect(adjusted.labels).toEqual(after.labels);
    const subtree = await page.evaluate(() =>
      window.__BIG_TREE_VIEWER_CANVAS_TEST__?.buildSharedSubtreePayloadForTest(0));
    expect(subtree?.visual.timeStripeStyle).toBe("geologic-periods");
    expect(subtree?.visual.figureStyles.scale.geologicBandOpacity).toBe(0.4);
    await page.getByRole("button", { name: "Close Scale labels settings" }).click();
    const reminder = page.getByRole("region", { name: "Geologic periods attribution" });
    await expect(reminder).toBeVisible();
    if (view === "rectangular") {
      await reminder.getByRole("button", { name: "Open caption" }).click();
      const caption = reminder.getByRole("textbox", { name: "Geologic periods attribution caption" });
      await expect(caption).toHaveValue(/International Commission on Stratigraphy.*CC BY 4\.0.*lightened/);
      await reminder.getByRole("button", { name: /Dismiss geologic period attribution/ }).click();
      await expect(reminder).toHaveCount(0);
      await page.getByRole("button", { name: "Scale labels settings", exact: true }).click();
      await page.getByText("Geologic period key", { exact: true }).click();
      await page.getByRole("button", { name: "Show attribution reminder" }).click();
      await expect(caption).toBeVisible();
      await page.getByRole("button", { name: "Close Scale labels settings" }).click();
    }
    await page.screenshot({ path: testInfo.outputPath(`${view}-periods.png`) });
    await page.getByLabel("Show scale bars", { exact: true }).uncheck();
    await expect(reminder).toHaveCount(0);
    expect((await readScale(page)).fills).toHaveLength(0);
  });
}
