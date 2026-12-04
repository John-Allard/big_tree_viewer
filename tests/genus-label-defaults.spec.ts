import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const initialTree = "((Homo_sapiens:1,Homo_neanderthalensis:1):1,(Mus_musculus:1,Mus_spretus:1):1,(Pan_troglodytes:1,Pan_paniscus:1):1)InitialRoot;";
const newTree = "((Canis_lupus:1,Canis_latrans:1):1,('Felis catus':1,'Felis silvestris':1):1,(Ursus_arctos:1,Ursus_maritimus:1):1)NewRoot;";

async function dropFile(page: Page, name: string, buffer: Buffer): Promise<void> {
  const transfer = await page.evaluateHandle(({ name, base64 }) => {
    const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], name));
    return data;
  }, { name, base64: buffer.toString("base64") });
  await page.locator(".app-shell").dispatchEvent("drop", { dataTransfer: transfer });
  await transfer.dispose();
}

async function openSmallTree(page: Page): Promise<void> {
  await page.goto(`/?btv_newick=${encodeURIComponent(initialTree)}&btv_view=rectangular`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.getByRole("button", { name: /Visual Options/ }).click();
}

async function holdGroupingIdleWork(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const callbacks = new Map<number, IdleRequestCallback>();
    let nextId = 0;
    window.addEventListener("run-grouping-idle-work", () => {
      for (const [id, callback] of callbacks) {
        callbacks.delete(id);
        callback({ didTimeout: false, timeRemaining: () => 20 });
      }
    });
    window.requestIdleCallback = (callback) => {
      callbacks.set(++nextId, callback);
      document.documentElement.dataset.groupingIdleReady = "true";
      return nextId;
    };
    window.cancelIdleCallback = (id) => { callbacks.delete(id); };
  });
}

async function runGroupingIdleWork(page: Page): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute("data-grouping-idle-ready", "true");
  await page.evaluate(() => window.dispatchEvent(new Event("run-grouping-idle-work")));
}

for (const manualOverride of [false, true]) {
  test(`a new tree is visible before automatic grouping (manual override: ${manualOverride})`, async ({ page }) => {
    await holdGroupingIdleWork(page);
    await openSmallTree(page);
    const checkbox = page.getByLabel("Show genus/group labels", { exact: true });
    await expect(page.getByTestId("tree-canvas")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-grouping-idle-ready", "true");
    await expect(checkbox).not.toBeChecked();
    if (manualOverride) {
      await checkbox.check();
      await checkbox.uncheck();
    }
    await runGroupingIdleWork(page);
    await expect(checkbox).toBeChecked({ checked: !manualOverride });
  });
}

for (const method of ["file drop", "text drop", "paste", "file input"] as const) {
  test(`${method} enables genus labels for a new binomial tree after taxonomy hid them`, async ({ page }) => {
    await openSmallTree(page);
    await page.evaluate(() => window.__BIG_TREE_VIEWER_APP_TEST__!.setMockTaxonomy());
    const checkbox = page.getByLabel("Show genus/group labels", { exact: true });
    await expect(checkbox).not.toBeChecked();
    await expect(checkbox).toBeDisabled();

    if (method === "file drop") {
      await dropFile(page, "new-tree.nwk", Buffer.from(newTree));
    } else if (method === "text drop") {
      const transfer = await page.evaluateHandle(text => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        return data;
      }, newTree);
      await page.locator(".app-shell").dispatchEvent("drop", { dataTransfer: transfer });
      await transfer.dispose();
    } else if (method === "paste") {
      await page.getByRole("button", { name: "Paste Newick", exact: true }).click();
      await page.getByPlaceholder("Paste a Newick or NEXUS tree string here").fill(newTree);
      await page.getByRole("button", { name: "Load Pasted Tree", exact: true }).click();
    } else {
      await page.locator('[data-tour="data"] input[type="file"]').setInputFiles({ name: "new-tree.nwk", mimeType: "text/plain", buffer: Buffer.from(newTree) });
    }
    await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__?.names?.includes("NewRoot"));
    await expect(checkbox).toBeEnabled();
    await expect(checkbox).toBeChecked();
    await expect.poll(() => page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.buildCurrentSvgForTest()))
      .toContain(">Canis</text>");
    const svg = await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.buildCurrentSvgForTest()!);
    expect(svg).toContain(">Felis</text>");
    await checkbox.uncheck();
    await page.getByRole("button", { name: "Fit View", exact: true }).click();
    await expect(checkbox).not.toBeChecked();
  });
}

for (const saved of [false, true]) {
  test(`dropping a session preserves its explicit genus-label setting (${saved})`, async ({ page }) => {
    await openSmallTree(page);
    await page.evaluate(() => {
      Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    });
    const checkbox = page.getByLabel("Show genus/group labels", { exact: true });
    await checkbox.setChecked(saved);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save Session", exact: true }).click();
    const path = (await (await downloadPromise).path())!;
    await checkbox.setChecked(!saved);
    await dropFile(page, "saved-tree.btvsession", await readFile(path));
    await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
    await expect(checkbox).toBeChecked({ checked: saved });
  });
}

test("launch options can explicitly disable genus labels for binomial tips", async ({ page }) => {
  await page.goto(`/?btv_newick=${encodeURIComponent(initialTree)}&btv_genus_labels=false`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.getByRole("button", { name: /Visual Options/ }).click();
  await expect(page.getByLabel("Show genus/group labels", { exact: true })).not.toBeChecked();
});

test("identifier-only tips do not enable genus labels", async ({ page }) => {
  await openSmallTree(page);
  await expect(page.getByLabel("Show genus/group labels", { exact: true })).toBeChecked();
  await dropFile(page, "identifiers.nwk", Buffer.from("(taxid=9606:1,Sequence_123:1,456:1)IdentifierRoot;"));
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__?.names?.includes("IdentifierRoot"));
  await expect(page.getByLabel("Show genus/group labels", { exact: true })).not.toBeChecked();
});

test("gene-family groups appear only when enabled and are distinguished from tip names", async ({ page }) => {
  await openSmallTree(page);
  const geneTree = "((WNT3A_Homo_sapiens:1,WNT3A_Mus_musculus:1):1,(WNT5A_Homo_sapiens:1,Canis_lupus:1):1)GeneRoot;";
  await dropFile(page, "genes.nwk", Buffer.from(geneTree));
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__?.names.includes("GeneRoot"));
  const groupToggle = page.getByLabel("Show genus/group labels", { exact: true });
  await expect(groupToggle).not.toBeChecked();
  await groupToggle.check();
  await page.getByLabel("Show tip labels", { exact: true }).uncheck();
  await expect(page.locator("label").filter({ has: groupToggle })).toHaveAttribute("title", "Show a label for each group of tips that share the first part of their name before a space or underscore, such as a genus or another kind of identifier.");
  await expect(page.getByText("(Tip-name prefixes)", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Genus/group labels settings", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Genus/group labels settings", exact: true })).toBeVisible();
  const svg = await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.buildCurrentSvgForTest());
  expect(svg).toContain(">WNT3A</text>");
});

const accessionTree = "((RS_GCF_000001.1:1,RS_GCF_000002.1:1):1,(GB_GCA_000003.1:1,GB_GCA_000004.1:1):1,Canis_lupus:2)AccessionRoot;";

test("loading a large mostly GB accession tree clears the previous tree's grouping default", async ({ page }) => {
  await openSmallTree(page);
  const toggle = page.getByLabel("Show genus/group labels", { exact: true });
  await expect(toggle).toBeChecked();
  // One contiguous GB group: repeated-group detection alone would not turn it off.
  const tips = Array.from({ length: 8192 }, (_, index) => `${index < 7168 ? "gb_gca" : "rs_gcf"}_${index}.1:1`);
  await page.locator('[data-tour="data"] input[type="file"]').setInputFiles({
    name: "large-accessions.nwk",
    mimeType: "text/plain",
    buffer: Buffer.from(`(${tips.join(",")})LargeAccessionRoot;`),
  });
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__?.names.includes("LargeAccessionRoot"));
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect(toggle).toBeChecked();
});

test("accession prefixes do not look like genera, even with a binomial tip present", async ({ page }) => {
  await openSmallTree(page);
  await dropFile(page, "accessions.nwk", Buffer.from(accessionTree));
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__?.names?.includes("AccessionRoot"));
  const groupToggle = page.getByLabel("Show genus/group labels", { exact: true });
  await expect(groupToggle).not.toBeChecked();
  const svg = await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.buildCurrentSvgForTest());
  expect(svg).toMatch(/>RS[ _]GCF[ _]000001\.1<\/text>/);
  expect(svg).not.toMatch(/>(RS|GB)<\/text>/);
  await groupToggle.check();
  await page.getByRole("button", { name: "Reset Defaults", exact: true }).click();
  await expect(groupToggle).not.toBeChecked();
});

test("an explicit launch option still enables accession prefix grouping", async ({ page }) => {
  await page.goto(`/?btv_newick=${encodeURIComponent(accessionTree)}&btv_genus_labels=true`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.getByRole("button", { name: /Visual Options/ }).click();
  await expect(page.getByLabel("Show genus/group labels", { exact: true })).toBeChecked();
});

const coverageCases = [
  { name: "one prefix for the whole tree", prefixes: ["Canis", "Canis", "Canis", "Canis"], expected: false },
  { name: "50% in one block", prefixes: ["Canis", "Canis", "Canis", "Felis", "Felis", "Ursus"], expected: false },
  { name: "50% split across blocks", prefixes: ["Canis", "Canis", "Felis", "Felis", "Canis", "Ursus"], expected: false },
  { name: "50% in each of two genera", prefixes: ["Canis", "Canis", "Felis", "Felis"], expected: false },
  {
    name: "49% split across blocks and occasional non-genus labels",
    prefixes: Array.from({ length: 100 }, (_, i) => i < 98
      ? i % 2 === 0 ? "Canis" : i < 50 ? "Felis" : "Ursus"
      : i === 98 ? "Undescribed" : "RS_GCF"),
    expected: true,
  },
  {
    name: "50% across more tips than fit in one idle chunk",
    prefixes: Array.from({ length: 5000 }, (_, i) => ["Canis", "Felis", "Canis", "Ursus"][i % 4]),
    expected: false,
  },
];

for (const { name, prefixes, expected } of coverageCases) {
  test(`automatic group labels: ${name}`, async ({ page }) => {
    await holdGroupingIdleWork(page);
    const newick = `(${prefixes.map(prefix => `${prefix}_alpha:1`).join(",")})CoverageRoot;`;
    await page.route("**/group-coverage.nwk", route => route.fulfill({ body: newick }));
    await page.goto("/?btv_newick_url=/group-coverage.nwk&btv_view=rectangular");
    await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
    await page.getByRole("button", { name: /Visual Options/ }).click();
    const toggle = page.getByLabel("Show genus/group labels", { exact: true });
    await expect(toggle).not.toBeChecked();
    await runGroupingIdleWork(page);
    await expect(toggle).toBeChecked({ checked: expected });
    if (!expected) {
      await toggle.check();
      await expect(toggle).toBeChecked();
      await page.getByRole("button", { name: "Reset Defaults", exact: true }).click();
      await expect(toggle).not.toBeChecked();
    }
  });
}

test("automatic grouping still draws a minority descriptor and sample-code blocks", async ({ page }) => {
  const newick = "((Canis_lupus:1,Canis_latrans:1):1,(Felis_catus:1,Felis_silvestris:1):1,(Ursus_arctos:1,Ursus_maritimus:1):1,(Undescribed_isolate_a:1,Undescribed_isolate_b:1):1,(SC1_sample_a:1,SC1_sample_b:1):1);";
  await page.goto(`/?btv_newick=${encodeURIComponent(newick)}&btv_view=rectangular`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.getByRole("button", { name: /Visual Options/ }).click();
  await expect(page.getByLabel("Show genus/group labels", { exact: true })).toBeChecked();
  const svg = await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.buildCurrentSvgForTest());
  expect(svg).toContain(">Undescribed</text>");
  expect(svg).toContain(">SC1</text>");
});
