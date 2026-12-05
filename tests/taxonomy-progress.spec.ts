import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import type { TaxonomyWorkProgress } from "../src/types/taxonomy";

const nodes = strToU8("1\t|\t1\t|\tno rank\t|\n2\t|\t1\t|\tgenus\t|\n3\t|\t2\t|\tspecies\t|\n");
const names = strToU8("1\t|\troot\t|\t\t|\tscientific name\t|\n2\t|\tDemo\t|\t\t|\tscientific name\t|\n3\t|\tDemo alba\t|\t\t|\tscientific name\t|\n");
const archive = Buffer.from(zipSync({ "nodes.dmp": nodes, "names.dmp": names }));

declare global {
  interface Window {
    __taxonomyWorkerProgress?: Array<{ message: string; progress?: TaxonomyWorkProgress }>;
    __releaseTaxonomyProgress?: () => void;
  }
}

test("the taxonomy progress bar reports bytes and tips processed, not elapsed time", async ({ page }) => {
  const tipCount = 520;
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
    const NativeWorker = window.Worker;
    window.__taxonomyWorkerProgress = [];
    window.Worker = class extends NativeWorker {
      constructor(...args: ConstructorParameters<typeof Worker>) {
        super(...args);
        const queued: MessageEvent[] = [];
        let holding = false;
        this.addEventListener("message", event => {
          const { type, message, progress } = event.data;
          if (event.isTrusted && type === "taxonomy-progress") {
            window.__taxonomyWorkerProgress!.push({ message, progress });
          }
          if (holding) {
            event.stopImmediatePropagation();
            queued.push(event);
          } else if ((message === "Matching tip names or IDs..." && progress?.completed === 128)
            || message === "Resolving ambiguities...") {
            // Hold later messages so a fast fixture's intermediate UI is observable.
            holding = true;
            window.__releaseTaxonomyProgress = () => {
              holding = false;
              while (queued.length && !holding) {
                this.dispatchEvent(new MessageEvent("message", { data: queued.shift()!.data }));
              }
            };
          }
        });
      }
    };
  });
  await page.goto("/?btv_api=1");
  const newick = `(${Array.from({ length: tipCount }, (_, index) => index % 2 ? "Demo_alba:1" : "Unknown:1").join(",")});`;
  await page.locator('input[type="file"][accept*=".btvsession"]').setInputFiles({
    name: "tree.nwk", mimeType: "text/plain", buffer: Buffer.from(newick),
  });
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  const taxonomy = page.locator('[data-tour="taxonomy"]');
  await taxonomy.getByRole("button", { name: /Taxonomy/ }).first().click();
  const chosen = page.waitForEvent("filechooser");
  await taxonomy.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  await (await chosen).setFiles({ name: "taxdmp.zip", mimeType: "application/zip", buffer: archive });
  await expect(taxonomy.getByText("Taxonomy data is ready.")).toBeVisible();
  const action = taxonomy.locator(".taxonomy-mapping-action");
  const runButton = action.getByRole("button", { name: "Run Taxonomy Mapping" });
  const relativeTop = (element: Element) => element.getBoundingClientRect().top
    - element.closest('[data-tour="taxonomy"]')!.getBoundingClientRect().top;
  await expect(runButton).toBeEnabled();
  const buttonTop = await runButton.evaluate(relativeTop);
  await runButton.click();

  const bar = action.getByRole("progressbar", { name: "Matching tip names or IDs..." });
  await expect(bar).toHaveAttribute("value", "128");
  await expect(runButton).toHaveCount(0);
  expect(await action.evaluate(relativeTop)).toBeCloseTo(buttonTop, 0);
  await expect(bar).toHaveAttribute("max", String(tipCount));
  await expect(taxonomy.getByText("24%", { exact: true })).toBeVisible();
  const trackStyle = (element: Element) => {
    const { height, borderRadius, backgroundColor } = getComputedStyle(element);
    return { height, borderRadius, backgroundColor };
  };
  const measuredTrack = await bar.evaluate(trackStyle);
  const png = await bar.screenshot();
  const [fillRed, trackRed] = await page.evaluate(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    return [0.1, 0.55].map(fraction => context.getImageData(Math.floor(image.width * fraction), Math.floor(image.height / 2), 1, 1).data[0]);
  }, `data:image/png;base64,${png.toString("base64")}`);
  expect(fillRed).toBeLessThan(100);
  expect(trackRed).toBeGreaterThan(150);
  await page.evaluate(() => window.__releaseTaxonomyProgress!());
  await expect(taxonomy.getByRole("status")).toHaveText("Resolving ambiguities...");
  await expect(taxonomy.locator(".loading-progress + .status-line")).toHaveText("Resolving ambiguities...");
  await expect(taxonomy.getByRole("progressbar")).toHaveCount(0);
  const activity = action.locator(".loading-progress span");
  await expect(activity).toBeVisible();
  expect(await taxonomy.locator(".loading-progress").evaluate(trackStyle)).toEqual(measuredTrack);
  await expect(activity).toHaveCSS("animation-name", "loading-progress-slide");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(activity).toHaveCSS("animation-name", "none");
  await page.evaluate(() => window.__releaseTaxonomyProgress!());
  await expect(taxonomy.getByText(`Mapped 260 of ${tipCount} tips with NCBI Taxonomy.`)).toBeVisible();
  await expect(activity).toHaveCount(0);
  await expect(action.getByRole("button", { name: "Remap Taxonomy" })).toBeEnabled();
  await expect(runButton).toHaveCount(0);

  const stages = await page.evaluate(() => window.__taxonomyWorkerProgress!);
  for (const [message, total] of [["Parsing taxonomy nodes...", nodes.length], ["Parsing taxonomy names...", names.length], ["Matching tip names or IDs...", tipCount]] as const) {
    const measures = stages.filter(stage => stage.message === message).flatMap(stage => stage.progress ?? []);
    expect(measures[0]).toEqual({ completed: 0, total });
    expect(measures.at(-1)).toEqual({ completed: total, total });
    expect(measures.every((progress, index) => progress.total === total && (index === 0 || progress.completed > measures[index - 1].completed))).toBe(true);
  }
  expect(stages.find(stage => stage.message === "Resolving ambiguities...")).toEqual({ message: "Resolving ambiguities...", progress: undefined });
});

test("the mapping button is available again after mapping fails", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
  });
  await page.goto("/?btv_api=1");
  await page.locator('input[type="file"][accept*=".btvsession"]').setInputFiles({
    name: "tree.nwk", mimeType: "text/plain", buffer: Buffer.from("(Demo_alba:1,Demo_rubra:1);"),
  });
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  const taxonomy = page.locator('[data-tour="taxonomy"]');
  await taxonomy.getByRole("button", { name: /Taxonomy/ }).first().click();
  const chosen = page.waitForEvent("filechooser");
  await taxonomy.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  await (await chosen).setFiles({
    name: "taxdmp.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "unrelated.txt": strToU8("not taxonomy data") })),
  });
  const runButton = taxonomy.locator(".taxonomy-mapping-action").getByRole("button", { name: "Run Taxonomy Mapping" });
  await runButton.click();
  await expect(taxonomy.getByText(/Taxonomy archive did not contain/)).toBeVisible();
  await expect(runButton).toBeEnabled();
  await expect(taxonomy.getByRole("status")).toHaveCount(0);
  await expect(taxonomy.getByRole("progressbar")).toHaveCount(0);
});

for (const method of ["local file", "download"] as const) {
  test(`remapping uses the replacement taxonomy archive from a ${method}`, async ({ page }) => {
    const updatedArchive = Buffer.from(zipSync({
      "nodes.dmp": strToU8("1\t|\t1\t|\tno rank\t|\n2\t|\t1\t|\tgenus\t|\n3\t|\t2\t|\tspecies\t|\n4\t|\t1\t|\tgenus\t|\n5\t|\t4\t|\tspecies\t|\n"),
      "names.dmp": strToU8("1\t|\troot\t|\t\t|\tscientific name\t|\n2\t|\tDemo\t|\t\t|\tscientific name\t|\n3\t|\tDemo alba\t|\t\t|\tscientific name\t|\n4\t|\tExtra\t|\t\t|\tscientific name\t|\n5\t|\tExtra rubra\t|\t\t|\tscientific name\t|\n"),
    }));
    await page.addInitScript(() => {
      Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
      Object.defineProperty(window, "showSaveFilePicker", { configurable: true, value: undefined });
    });
    await page.route("https://ftp.ncbi.nlm.nih.gov/pub/taxonomy/taxdmp.zip", route =>
      route.fulfill({ contentType: "application/zip", body: updatedArchive }));
    await page.goto(`/?${new URLSearchParams({ btv_newick: "(Demo_alba:1,Extra_rubra:1);" })}`);
    await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
    const taxonomy = page.locator('[data-tour="taxonomy"]');
    await taxonomy.getByRole("button", { name: /Taxonomy/ }).first().click();
    const chooseFile = async (button: string, buffer: Buffer) => {
      const chosen = page.waitForEvent("filechooser");
      await taxonomy.getByRole("button", { name: button, exact: true }).click();
      await (await chosen).setFiles({ name: "taxdmp.zip", mimeType: "application/zip", buffer });
    };
    await chooseFile("Already have taxdmp.zip? Choose it", archive);
    await taxonomy.getByRole("button", { name: "Run Taxonomy Mapping", exact: true }).click();
    await expect(taxonomy.getByRole("status")).toHaveText("Mapped 1 of 2 tips with NCBI Taxonomy.");

    if (method === "local file") {
      await chooseFile("Choose a different taxonomy file", updatedArchive);
    } else {
      const download = page.waitForEvent("download");
      await taxonomy.getByRole("button", { name: "Download latest taxonomy", exact: true }).click();
      expect((await download).suggestedFilename()).toBe("taxdmp.zip");
    }
    const mappedCount = () => page.evaluate(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getTaxonomyMapForTest()?.mappedCount);
    const remapButton = taxonomy.getByRole("button", { name: "Remap Taxonomy", exact: true });
    await expect(remapButton).toBeEnabled();
    expect(await mappedCount()).toBe(1);
    await remapButton.click();
    await expect(taxonomy.getByRole("status")).toHaveText("Mapped 2 of 2 tips with NCBI Taxonomy.");
    expect(await mappedCount()).toBe(2);
  });
}
