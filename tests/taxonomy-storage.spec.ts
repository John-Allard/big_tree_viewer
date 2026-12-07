import { expect, test, type Page } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

const taxonomyUrl = "https://ftp.ncbi.nlm.nih.gov/pub/taxonomy/taxdmp.zip";

async function waitForTaxonomyCheck(page: Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyCached !== null);
  const closeTutorial = page.getByRole("button", { name: "Close tutorial prompt" });
  if (await closeTutorial.isVisible()) {
    await closeTutorial.click();
  }
  await page.getByRole("button", { name: "Taxonomy" }).click();
}

async function browserCacheContainsArchive(page: Page): Promise<boolean> {
  return await page.evaluate(async () => await new Promise<boolean>((resolve, reject) => {
    const request = indexedDB.open("big-tree-viewer-taxonomy", 3);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("archives", "readonly");
      const getRequest = transaction.objectStore("archives").get("ncbi-taxdmp-zip");
      getRequest.onerror = () => reject(getRequest.error);
      getRequest.onsuccess = () => resolve(getRequest.result !== undefined);
      transaction.oncomplete = () => db.close();
    };
  }));
}

test("taxonomy setup offers one download action and a quiet existing-file alternative", async ({ page }) => {
  let downloadRequested = false;
  await page.route(taxonomyUrl, async (route) => {
    downloadRequested = true;
    await route.abort();
  });
  await waitForTaxonomyCheck(page);

  await expect(page.getByRole("button", { name: "Download Taxonomy" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" })).toBeVisible();
  expect(downloadRequested).toBe(false);
});

test("canceling the fallback picker does not block a subsequent taxonomy download", async ({ page }) => {
  await page.route(taxonomyUrl, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/zip",
      body: "PK\u0003\u0004test-taxonomy",
    });
  });
  await waitForTaxonomyCheck(page);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded === true);
  await page.evaluate(() => {
    Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
    Object.defineProperty(window, "showSaveFilePicker", { configurable: true, value: undefined });
    const nativeInputClick = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function click(): void {
      if (this.type === "file") {
        window.setTimeout(() => this.dispatchEvent(new Event("cancel")), 0);
        return;
      }
      nativeInputClick.call(this);
    };
  });

  await page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyLoading === false);

  await expect(page.getByRole("button", { name: "Download Taxonomy" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" })).toBeEnabled();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Taxonomy" }).click();
  await downloadPromise;
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return state?.taxonomyCached === true && state?.taxonomyLoading === false;
  });
  await expect(page.getByRole("button", { name: "Remap Taxonomy" })).toBeEnabled();
});

test("canceling the native existing-file picker restores taxonomy controls", async ({ page }) => {
  await waitForTaxonomyCheck(page);
  await page.evaluate(() => {
    Object.defineProperty(window, "showOpenFilePicker", {
      configurable: true,
      value: async () => {
        throw new DOMException("The user aborted a request.", "AbortError");
      },
    });
  });

  await page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyLoading === false);

  await expect(page.getByRole("button", { name: "Download Taxonomy" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" })).toBeEnabled();
});

test("selecting an existing taxonomy file does not request another archive", async ({ page }) => {
  let downloadRequested = false;
  await page.route(taxonomyUrl, async (route) => {
    downloadRequested = true;
    await route.abort();
  });
  await waitForTaxonomyCheck(page);
  await page.evaluate(() => {
    const pickerWindow = window as Window & {
      showOpenFilePicker?: (options: unknown) => Promise<Array<{
        kind: "file";
        name: string;
        getFile: () => Promise<File>;
      }>>;
    };
    Object.defineProperty(pickerWindow, "showOpenFilePicker", {
      configurable: true,
      value: async () => [{
        kind: "file",
        name: "taxdmp.zip",
        getFile: async () => new File(["PK\u0003\u0004test-taxonomy"], "taxdmp.zip", { type: "application/zip" }),
      }],
    });
  });

  await page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyCached === true);

  await expect(page.getByText("Taxonomy data is ready.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remap Taxonomy" })).toBeEnabled();
  expect(downloadRequested).toBe(false);
  expect(await browserCacheContainsArchive(page)).toBe(false);
});

test("fallback taxonomy picker accepts a selection after focus returns and maps without downloading", async ({ page }) => {
  const archive = Buffer.from(zipSync({
    "nodes.dmp": strToU8("1\t|\t1\t|\tno rank\t|\n2\t|\t1\t|\tgenus\t|\n3\t|\t2\t|\tspecies\t|\n"),
    "names.dmp": strToU8("1\t|\troot\t|\t\t|\tscientific name\t|\n2\t|\tDemo\t|\t\t|\tscientific name\t|\n3\t|\tDemo alba\t|\t\t|\tscientific name\t|\n"),
  }));
  let downloads = 0;
  await page.route(taxonomyUrl, route => {
    downloads++;
    return route.abort();
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
  });
  await page.goto(`/?${new URLSearchParams({ btv_newick: "(Demo_alba:1,Demo_alba:1);" })}`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  const taxonomy = page.locator('[data-tour="taxonomy"]');
  await taxonomy.getByRole("button", { name: /Taxonomy/ }).first().click();
  const chosen = page.waitForEvent("filechooser");
  await taxonomy.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  const chooser = await chosen;
  await chooser.element().evaluate(() => new Promise<void>(resolve => {
    window.dispatchEvent(new Event("focus"));
    window.setTimeout(resolve, 0);
  }));
  await expect(taxonomy.getByRole("combobox", { name: "Taxonomy source" })).toBeDisabled();
  await chooser.setFiles({ name: "taxdmp.zip", mimeType: "application/zip", buffer: archive });
  await expect(taxonomy.getByText("Taxonomy data is ready.")).toBeVisible();
  await taxonomy.getByRole("button", { name: "Run Taxonomy Mapping" }).click();
  await expect(taxonomy.getByRole("status")).toHaveText(/^Mapped 2 of 2 tips with NCBI Taxonomy(?: in low-memory mobile mode)?\.$/);
  expect(downloads).toBe(0);
});

test("a retained taxonomy file handle is reused after reload", async ({ page }) => {
  let downloadRequested = false;
  await page.route(taxonomyUrl, async (route) => {
    downloadRequested = true;
    await route.abort();
  });
  await waitForTaxonomyCheck(page);
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle("taxdmp.zip", { create: true });
    const writable = await handle.createWritable();
    await writable.write(new Blob(["PK\u0003\u0004linked-taxonomy"], { type: "application/zip" }));
    await writable.close();
    Object.defineProperty(window, "showOpenFilePicker", {
      configurable: true,
      value: async () => [handle],
    });
  });

  await page.getByRole("button", { name: "Already have taxdmp.zip? Choose it" }).click();
  await expect(page.getByText("Taxonomy data is ready.")).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyCached === true);
  const taxonomyToggle = page.locator("button.section-toggle").filter({ hasText: "Taxonomy" });
  if (await taxonomyToggle.getAttribute("aria-expanded") !== "true") {
    await taxonomyToggle.click();
  }

  await expect(page.getByText("Taxonomy data is ready.")).toBeVisible();
  expect(downloadRequested).toBe(false);
  expect(await browserCacheContainsArchive(page)).toBe(false);
});

for (const source of [
  { id: "ncbi", url: taxonomyUrl, file: "taxdmp.zip", ready: "Taxonomy data is ready." },
  { id: "catalogue-of-life", url: "https://download.checklistbank.org/col/latest_txtree.zip",
    file: "catalogue-of-life-texttree.zip", ready: "Catalogue of Life data is ready." },
] as const) {
  for (const action of ["load saved file", "choose replacement", "download replacement"] as const) {
    test(`${source.id} can ${action} when a saved taxonomy file is awaiting permission`, async ({ page }) => {
      const savedFile = `saved-${source.file}`;
      let downloads = 0;
      await page.route(source.url, route => {
        downloads += 1;
        return route.fulfill({ contentType: "application/zip", body: Buffer.from("replacement archive") });
      });
      await page.addInitScript(() => {
        Object.defineProperty(window, "showOpenFilePicker", { configurable: true, value: undefined });
        Object.defineProperty(window, "showSaveFilePicker", { configurable: true, value: undefined });
        let permission: PermissionState = "prompt";
        Object.defineProperties(FileSystemFileHandle.prototype, {
          queryPermission: { configurable: true, value: async () => permission },
          requestPermission: { configurable: true, value: async () => (permission = "granted") },
        });
      });
      await page.goto(`/?${new URLSearchParams({ btv_newick: "(Demo_alba:1,Demo_rubra:1);" })}`);
      test.skip(!(await page.evaluate(() => typeof navigator.storage?.getDirectory === "function")),
        "This saved-file fixture needs origin-private file handles.");
      await page.evaluate(async ({ id, name }) => {
        const modulePath = "/src/lib/taxonomyCache.ts";
        const { linkTaxonomyArchiveFile } = await import(modulePath);
        const root = await navigator.storage.getDirectory();
        const handle = await root.getFileHandle(name, { create: true });
        await linkTaxonomyArchiveFile(id, handle);
      }, { id: source.id, name: savedFile });
      await page.reload();
      const taxonomy = page.locator('[data-tour="taxonomy"]');
      const toggle = taxonomy.locator(".section-toggle");
      if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
      await taxonomy.getByRole("combobox", { name: "Taxonomy source" }).selectOption(source.id);

      const loadSaved = taxonomy.getByRole("button", { name: "Load Saved Taxonomy File", exact: true });
      const chooseDifferent = taxonomy.getByRole("button", { name: "Choose a different taxonomy file", exact: true });
      const downloadLatest = taxonomy.getByRole("button", { name: "Download latest taxonomy", exact: true });
      await expect(taxonomy.getByText(`Saved file: ${savedFile}`, { exact: true })).toBeVisible();
      await expect(loadSaved).toBeEnabled();
      await expect(chooseDifferent).toBeEnabled();
      await expect(downloadLatest).toBeEnabled();
      expect(downloads).toBe(0);

      if (action === "load saved file") {
        await loadSaved.click();
        await expect(taxonomy.getByRole("status")).toHaveText(`Using taxonomy file ${savedFile}.`);
      } else if (action === "choose replacement") {
        const chooser = page.waitForEvent("filechooser");
        await chooseDifferent.click();
        await (await chooser).setFiles({
          name: `new-${source.file}`, mimeType: "application/zip", buffer: Buffer.from("selected archive"),
        });
        await expect(taxonomy.getByRole("status")).toContainText(`Using taxonomy file new-${source.file}`);
      } else {
        const download = page.waitForEvent("download");
        await downloadLatest.click();
        await expect(taxonomy.getByRole("status")).toContainText(`Downloaded ${source.file}`);
        expect((await download).suggestedFilename()).toBe(source.file);
      }

      await expect(loadSaved).toHaveCount(0);
      await expect(taxonomy.getByText(source.ready, { exact: true })).toBeVisible();
      await expect(taxonomy.getByRole("button", { name: "Run Taxonomy Mapping", exact: true })).toBeEnabled();
      expect(downloads).toBe(action === "download replacement" ? 1 : 0);
    });
  }
}

test("explicit fallback download saves a file without creating a hidden archive copy", async ({ page }) => {
  let downloadRequests = 0;
  await page.route(taxonomyUrl, async (route) => {
    downloadRequests += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/zip",
      body: "PK\u0003\u0004test-taxonomy",
    });
  });
  await waitForTaxonomyCheck(page);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded === true);
  await page.evaluate(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
  });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Taxonomy" }).click();
  const download = await downloadPromise;
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return state?.taxonomyCached === true && state?.taxonomyLoading === false;
  });

  expect(download.suggestedFilename()).toBe("taxdmp.zip");
  expect(downloadRequests).toBe(1);
  expect(await browserCacheContainsArchive(page)).toBe(false);
  await expect(page.getByRole("button", { name: "Remap Taxonomy" })).toBeEnabled();
  await expect(page.getByText("Select that saved file next time", { exact: false })).toBeVisible();
});

test("native taxonomy download enables mapping and retains the saved file", async ({ page }) => {
  await page.route(taxonomyUrl, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/zip",
      body: "PK\u0003\u0004test-taxonomy",
    });
  });
  await waitForTaxonomyCheck(page);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded === true);
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle("taxdmp.zip", { create: true });
    Object.defineProperty(window, "showSaveFilePicker", {
      configurable: true,
      value: async () => handle,
    });
  });

  await page.getByRole("button", { name: "Download Taxonomy" }).click();
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return state?.taxonomyCached === true && state?.taxonomyLoading === false;
  });

  await expect(page.getByRole("button", { name: "Remap Taxonomy" })).toBeEnabled();
  expect(await browserCacheContainsArchive(page)).toBe(false);
});

test("an existing legacy browser archive is detected without a download prompt", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("big-tree-viewer-taxonomy", 3);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("archives", "readwrite");
      transaction.objectStore("archives").put(
        new Blob(["PK\u0003\u0004cached-taxonomy"], { type: "application/zip" }),
        "ncbi-taxdmp-zip",
      );
      transaction.onerror = () => reject(transaction.error);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
    };
  }));
  await page.reload();
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyCached === true);
  const closeTutorial = page.getByRole("button", { name: "Close tutorial prompt" });
  if (await closeTutorial.isVisible()) {
    await closeTutorial.click();
  }
  await page.getByRole("button", { name: "Taxonomy" }).click();

  await expect(page.getByText("Taxonomy data is ready.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remap Taxonomy" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Download Taxonomy" })).toHaveCount(0);
  expect(await browserCacheContainsArchive(page)).toBe(true);
});

test("an old taxonomy archive offers a refresh without downloading automatically", async ({ page }) => {
  let downloadRequested = false;
  await page.route(taxonomyUrl, async (route) => {
    downloadRequested = true;
    await route.abort();
  });
  await page.goto("/");
  await page.evaluate(async () => await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("big-tree-viewer-taxonomy", 3);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("archives", "readwrite");
      const store = transaction.objectStore("archives");
      store.put(new Blob(["PK\u0003\u0004cached-taxonomy"], { type: "application/zip" }), "ncbi-taxdmp-zip");
      store.put({
        version: 1,
        source: "ncbi",
        acquiredAt: Date.now() - (91 * 24 * 60 * 60 * 1000),
        fileName: "taxdmp.zip",
      }, "ncbi-taxdmp-metadata");
      transaction.onerror = () => reject(transaction.error);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
    };
  }));
  await page.reload();
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().taxonomyCached === true);
  const closeTutorial = page.getByRole("button", { name: "Close tutorial prompt" });
  if (await closeTutorial.isVisible()) await closeTutorial.click();
  await page.getByRole("button", { name: "Taxonomy" }).click();

  await expect(page.getByText(/Your NCBI Taxonomy archive was downloaded on/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Download Latest Version" })).toBeEnabled();
  expect(downloadRequested).toBe(false);
});
