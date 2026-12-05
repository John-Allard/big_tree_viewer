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
  await taxonomy.getByRole("button", { name: "Run Taxonomy Mapping" }).click();

  const bar = taxonomy.getByRole("progressbar", { name: "Matching tip names or IDs..." });
  await expect(bar).toHaveAttribute("value", "128");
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
  const activity = taxonomy.locator(".loading-progress span");
  await expect(activity).toBeVisible();
  expect(await taxonomy.locator(".loading-progress").evaluate(trackStyle)).toEqual(measuredTrack);
  await expect(activity).toHaveCSS("animation-name", "loading-progress-slide");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(activity).toHaveCSS("animation-name", "none");
  await page.evaluate(() => window.__releaseTaxonomyProgress!());
  await expect(taxonomy.getByText(`Mapped 260 of ${tipCount} tips with NCBI Taxonomy.`)).toBeVisible();
  await expect(activity).toHaveCount(0);

  const stages = await page.evaluate(() => window.__taxonomyWorkerProgress!);
  for (const [message, total] of [["Parsing taxonomy nodes...", nodes.length], ["Parsing taxonomy names...", names.length], ["Matching tip names or IDs...", tipCount]] as const) {
    const measures = stages.filter(stage => stage.message === message).flatMap(stage => stage.progress ?? []);
    expect(measures[0]).toEqual({ completed: 0, total });
    expect(measures.at(-1)).toEqual({ completed: total, total });
    expect(measures.every((progress, index) => progress.total === total && (index === 0 || progress.completed > measures[index - 1].completed))).toBe(true);
  }
  expect(stages.find(stage => stage.message === "Resolving ambiguities...")).toEqual({ message: "Resolving ambiguities...", progress: undefined });
});
