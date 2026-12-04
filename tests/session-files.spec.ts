import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { gunzipSync, strFromU8, strToU8, zipSync } from "fflate";

async function waitForViewer(page: Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(
    window.__BIG_TREE_VIEWER_APP_TEST__
    && window.__BIG_TREE_VIEWER_CANVAS_TEST__
    && window.__BIG_TREE_VIEWER_APP_TEST__.getState().treeLoaded,
  ));
}

async function loadTreeFromPaste(page: Page, newick: string): Promise<void> {
  await page.getByRole("button", { name: "Paste Newick" }).click();
  await page.getByPlaceholder("Paste a Newick or NEXUS tree string here").fill(newick);
  await page.getByRole("button", { name: "Load Pasted Tree" }).click();
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return Boolean(state?.treeLoaded) && !Boolean(state?.loading);
  });
}

test("bundled example loads its embedded taxonomy mapping without downloading taxonomy data", async ({ page }) => {
  const requestedUrls: string[] = [];
  page.on("request", (request) => requestedUrls.push(request.url()));

  await waitForViewer(page);
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return Boolean(state?.taxonomyEnabled) && Number(state?.taxonomyMappedCount ?? 0) > 0;
  });

  const result = await page.evaluate(() => ({
    tipCount: window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__?.leafNodes.length ?? 0,
    taxonomy: window.__BIG_TREE_VIEWER_APP_TEST__?.getTaxonomyMapForTest?.() ?? null,
  }));
  expect(result.tipCount).toBe(50033);
  expect(result.taxonomy?.version).toBe(8);
  expect(result.taxonomy?.mappedCount).toBe(50033);
  expect(result.taxonomy?.totalTips).toBe(50033);
  expect(requestedUrls.some((url) => url.endsWith("/example_tree.btvsession"))).toBe(true);
  expect(requestedUrls.some((url) => url.endsWith("/example_tree.nwk"))).toBe(false);
  expect(requestedUrls.some((url) => url.includes("taxdmp.zip") || url.includes("ncbi.nlm.nih.gov"))).toBe(false);
});

test("session file saves and reloads tree data, metadata, settings, and canvas state", async ({ page }) => {
  await waitForViewer(page);
  await page.evaluate(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined, configurable: true });
  });
  await loadTreeFromPaste(page, "((A_species:1,B_species:1)CladeOne:1,C_species:2)Root;");

  await page.evaluate(async () => {
    const app = window.__BIG_TREE_VIEWER_APP_TEST__;
    const canvas = window.__BIG_TREE_VIEWER_CANVAS_TEST__;
    const internal = window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__;
    const firstLeaf = internal?.leafNodes?.[0];
    if (!app || !canvas || typeof firstLeaf !== "number") {
      throw new Error("Test controls unavailable.");
    }
    app.importMetadataTextForTest("name,group\nA_species,Alpha\nB_species,Beta\n", "groups.csv");
    app.setMetadataTipTableEnabled(true);
    app.setMetadataTipTableMode("categorical");
    app.setMetadataTipTableCellStyle("text");
    app.setMetadataTipTableColumns([{ column: "group", label: "Study group" }]);
    app.setFigureStyleForTest("bootstrap", "decimalPlaces", 1);
    app.setFigureStyleForTest("nodeHeight", "decimalPlaces", 3);
    app.setFigureStyleForTest("bootstrap", "polarOrientation", "radial");
    app.setFigureStyleForTest("nodeHeight", "polarOrientation", "tangential");
    app.setFigureStyleForTest("taxonomy", "labelVisibilityThreshold", 0.25);
    app.setViewMode("circular");
    app.setShowTipLabels(false);
    app.setAlignTipLabels(true);
    app.setShowGenusLabels(true);
    app.setMockTaxonomy();
    canvas.setManualBranchColor(firstLeaf, "#ff0000");
    canvas.setTaxonomyRootColor("A-phy", "#00aa44");
  });
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    const camera = window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getCamera();
    return state?.viewMode === "circular" && camera?.kind === "circular";
  });
  await page.evaluate(async () => {
    const canvas = window.__BIG_TREE_VIEWER_CANVAS_TEST__;
    if (!canvas) {
      throw new Error("Canvas test controls unavailable.");
    }
    const camera = canvas.getCamera();
    if (!camera || camera.kind !== "circular") {
      throw new Error("Circular camera unavailable.");
    }
    canvas.setCircularCamera({
      scale: Number(camera.scale) * 1.4,
      translateX: Number(camera.translateX) - 25,
      translateY: Number(camera.translateY) + 15,
    });
  });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save Session" }).click();
  const download = await downloadPromise;
  const savedPath = await download.path();
  expect(savedPath).toBeTruthy();

  const savedBytes = await readFile(savedPath as string);
  expect(savedBytes[0]).toBe(0x1f);
  expect(savedBytes[1]).toBe(0x8b);
  const session = JSON.parse(strFromU8(gunzipSync(savedBytes)));
  expect(session.format).toBe("big-tree-viewer-session");
  expect(session.version).toBe(1);
  expect(session.tree?.newick).toContain("A_species");
  expect(session.metadata?.text).toContain("A_species,Alpha");
  expect(session.settings?.viewMode).toBe("circular");
  expect(session.settings?.showTipLabels).toBe(false);
  expect(session.settings?.alignTipLabels).toBe(true);
  expect(session.settings?.metadataTipTableEnabled).toBe(true);
  expect(session.settings?.metadataTipTableMode).toBe("categorical");
  expect(session.settings?.metadataTipTableCellStyle).toBe("text");
  expect(session.settings?.metadataTipTableColumns).toEqual([{ column: "group", label: "Study group" }]);
  expect(session.settings?.figureStyles?.bootstrap?.decimalPlaces).toBe(1);
  expect(session.settings?.figureStyles?.nodeHeight?.decimalPlaces).toBe(3);
  expect(session.settings?.figureStyles?.bootstrap?.polarOrientation).toBe("radial");
  expect(session.settings?.figureStyles?.nodeHeight?.polarOrientation).toBe("tangential");
  expect(session.settings?.figureStyles?.taxonomy?.labelVisibilityThreshold).toBe(0.25);
  expect(session.canvas?.camera?.kind).toBe("circular");
  expect(Number(session.canvas?.viewportWidth ?? 0)).toBeGreaterThan(0);
  expect(Number(session.canvas?.viewportHeight ?? 0)).toBeGreaterThan(0);
  expect(session.canvas?.manualBranchColors?.length).toBe(1);
  expect(session.canvas?.taxonomyRootColors).toEqual([["A-phy", "#00aa44"]]);

  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Load Session" }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(savedPath as string);

  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return Boolean(state?.treeLoaded) && !Boolean(state?.loading) && state?.metadataRowCount === 2;
  });
  await page.waitForFunction(() => {
    const colors = window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getCurrentBranchColors() ?? [];
    return colors.includes("#ff0000");
  });

  const restored = await page.evaluate(() => ({
    app: window.__BIG_TREE_VIEWER_APP_TEST__?.getState() ?? null,
    camera: window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getCamera() ?? null,
    branchColors: window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getCurrentBranchColors() ?? null,
    taxonomyRootColors: window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getTaxonomyRootColors() ?? [],
  }));
  expect(restored.app?.viewMode).toBe("circular");
  expect(restored.app?.showTipLabels).toBe(false);
  expect(restored.app?.alignTipLabels).toBe(true);
  expect(restored.app?.metadataTipTableEnabled).toBe(true);
  expect(restored.app?.metadataTipTableMode).toBe("categorical");
  expect(restored.app?.metadataTipTableCellStyle).toBe("text");
  expect(restored.app?.figureStyles?.bootstrap?.decimalPlaces).toBe(1);
  expect(restored.app?.figureStyles?.nodeHeight?.decimalPlaces).toBe(3);
  expect(restored.app?.figureStyles?.bootstrap?.polarOrientation).toBe("radial");
  expect(restored.app?.figureStyles?.nodeHeight?.polarOrientation).toBe("tangential");
  expect(restored.app?.figureStyles?.taxonomy?.labelVisibilityThreshold).toBe(0.25);
  expect(restored.app?.metadataTipTableColumns).toEqual([{ column: "group", label: "Study group" }]);
  expect(restored.app?.metadataRowCount).toBe(2);
  expect(restored.camera?.kind).toBe("circular");
  expect(restored.branchColors).toContain("#ff0000");
  expect(restored.taxonomyRootColors).toEqual([["A-phy", "#00aa44"]]);
});

test("Load Settings reuses the saved taxonomy and colors without replacing the revised tree", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));
  const oldTree = "((A_species:1,B_species:1)AB:1,(C_species:1,123:1)Other:1)Original;";
  await page.goto(`/?${new URLSearchParams({ btv_newick: oldTree })}`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  const snapshot = () => page.evaluate(() => {
    const app = window.__BIG_TREE_VIEWER_APP_TEST__!;
    const canvas = window.__BIG_TREE_VIEWER_CANVAS_TEST__!;
    const names = window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__!.names!;
    const taxonomy = app.getTaxonomyMapForTest();
    const colors = canvas.getCurrentBranchColors()!;
    return {
      taxonomy: taxonomy?.tipRanks.map(({ node, ...tip }) => ({ name: names[node], ...tip })) ?? null,
      mappedCount: taxonomy?.mappedCount ?? 0,
      sourceVersion: taxonomy?.sourceVersion,
      taxonomyEnabled: app.getState().taxonomyEnabled,
      ranks: app.getState().taxonomyRankDisplayModes,
      maxDepth: app.getState().maxDepth,
      colors: Object.fromEntries(names.map((name, node) => [name, colors?.[node]])),
      overrides: canvas.getTaxonomyRootColors(),
      collapsed: canvas.getCollapsedNodeModes().map(([node, mode]) => [names[node], mode]),
    };
  });
  await page.evaluate(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined, configurable: true });
    const app = window.__BIG_TREE_VIEWER_APP_TEST__!;
    const canvas = window.__BIG_TREE_VIEWER_CANVAS_TEST__!;
    const { names, leafNodes } = window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__!;
    const tipRanks = leafNodes.filter(node => names![node] !== "123").map(node => ({ node, ranks: {
      phylum: names![node] === "C_species" ? "C-phy" : "A-phy", family: `${names![node][0]}-fam`,
    } }));
    app.setTaxonomyMapForTest({ sourceVersion: "original-taxonomy", totalTips: 4, mappedCount: 3, activeRanks: ["phylum", "family"], tipRanks });
    app.setTaxonomyBranchColoringEnabled(true);
    app.setTaxonomyRankDisplayModeForTest("phylum", "ribbon");
    app.setTaxonomyRankDisplayModeForTest("family", "hidden");
    app.setTaxonomyColorRootRankForTest("phylum");
    canvas.setTaxonomyRootColor("A-phy", "#00aa44");
    canvas.setManualBranchColor(names!.indexOf("B_species"), "#d90000");
    canvas.setManualSubtreeColor(names!.indexOf("Other"), "#223344");
    canvas.setCollapsedNodeMode(names!.indexOf("Other"), "minimize");
  });
  await expect.poll(async () => (await snapshot()).colors.B_species).toBe("#d90000");
  const original = await snapshot();
  expect(original.taxonomyEnabled).toBe(true);
  expect(original.colors.A_species).toBe("#00aa44");
  expect(original.ranks).toMatchObject({ phylum: "ribbon", family: "hidden" });
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save Session", exact: true }).click();
  const bytes = await readFile((await (await downloading).path())!);
  const saved = JSON.parse(strFromU8(gunzipSync(bytes)));
  expect(saved.tree.newick).toContain("123:1");
  saved.settings.customCladeRibbons = [{ id: "ab", node: 1, label: "My clade", color: "#558857", placement: "outside", enabled: true }];

  const loadSettings = async () => {
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Load Settings", exact: true }).click();
    await (await choosing).setFiles({ name: "old-settings.btvsession", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(saved)) });
  };

  await loadTreeFromPaste(page, "((123:4,C_species:4)Other:2,(B_species:3,A_species:3)AB:3)Revised;");
  await expect.poll(async () => (await snapshot()).mappedCount).toBe(0);
  await loadSettings();
  await expect(page.getByText("Loaded settings and reused saved taxonomy from old-settings.btvsession.")).toBeVisible();
  const revised = await snapshot();
  expect(revised).toMatchObject({ ...original, maxDepth: 6,
    colors: { A_species: original.colors.A_species, B_species: original.colors.B_species, Other: original.colors.Other } });
  expect(await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.getSubtreeRibbonHitboxes())).toEqual(
    expect.arrayContaining([expect.objectContaining({ label: "My clade", node: 4 })]),
  );

  await loadTreeFromPaste(page, "((123:4,B_species:4)NewClade:5,(C_species:7,A_species:7)NewOther:2)ChangedTopology;");
  await loadSettings();
  await expect(page.getByText(/reused saved taxonomy.*Branch-specific state was skipped/)).toBeVisible();
  expect(await snapshot()).toMatchObject({ maxDepth: 9, taxonomy: original.taxonomy, overrides: original.overrides, collapsed: [] });
  expect(await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.getSubtreeRibbonHitboxes())).toEqual([]);
  expect(requests.some(url => /taxdmp\.zip|ncbi\.nlm\.nih\.gov|checklistbank\.org/.test(url))).toBe(false);

  await page.route("**/taxdmp.zip", route => route.abort());
  await loadTreeFromPaste(page, "((123:4,B_species:4)NewClade:5,(C_species:7,D_species:7)NewOther:2)ChangedTips;");
  await loadSettings();
  await expect(page.getByText(/Couldn't map the remaining tips/)).toBeVisible();
  expect(await snapshot()).toMatchObject({ maxDepth: 9, mappedCount: 2, overrides: original.overrides, taxonomyEnabled: true, collapsed: [] });
});

test("Load Settings maps new tips and retains automatic and manual top-level colors even without shared tips", async ({ page }) => {
  const tree = "((Alpha_antiqua:1,Alpha_vetus:1)A:1,(shared_beta:1,Beta_vetus:1)B:1)Original;";
  await page.goto(`/?${new URLSearchParams({ btv_newick: tree })}`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.evaluate(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined, configurable: true });
    const app = window.__BIG_TREE_VIEWER_APP_TEST__!;
    const canvas = window.__BIG_TREE_VIEWER_CANVAS_TEST__!;
    const { names, leafNodes } = window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__!;
    app.setTaxonomyMapForTest({ totalTips: 4, mappedCount: 4, activeRanks: ["phylum"], tipRanks: leafNodes.map(node => {
      const isAlpha = names![node].startsWith("Alpha");
      return { node, ranks: { phylum: isAlpha ? "Alpha phylum" : "Beta phylum" }, taxIds: { phylum: isAlpha ? 10 : 20 } };
    }) });
    app.setTaxonomyBranchColoringEnabled(true);
    app.setTaxonomyRankDisplayModeForTest("phylum", "ribbon");
    canvas.setTaxonomyRootColor("Alpha phylum", "#00aa44");
  });
  const colors = () => page.evaluate(() => {
    const { names, leafNodes } = window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__!;
    const colors = window.__BIG_TREE_VIEWER_CANVAS_TEST__!.getCurrentBranchColors();
    return Object.fromEntries(leafNodes.map(node => [names![node], colors?.[node]]));
  });
  await expect.poll(async () => (await colors()).Alpha_antiqua).toBe("#00aa44");
  const original = await colors();
  expect(original.Beta_vetus).not.toBe("#0f172a");
  const save = async () => {
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save Session", exact: true }).click();
    return readFile((await (await downloading).path())!);
  };
  const oldSession = await save();
  const groups = [[10, "Alpha"], [20, "Beta"], [30, "Gamma"]] as const;
  const rows: Array<[number, number, string, string]> = [[1, 1, "no rank", "root"]];
  for (const [id, name] of groups) {
    rows.push([id + 4, 1, "kingdom", `${name} kingdom`], [id, id + 4, "phylum", `${name} phylum`], [id + 1, id, "genus", name],
      [id + 2, id + 1, "species", `${name} nova`], [id + 3, id + 1, "species", `${name} alba`]);
  }
  const archive = Buffer.from(zipSync({
    "nodes.dmp": strToU8(rows.map(([id, parent, rank]) => `${id}\t|\t${parent}\t|\t${rank}\t|\n`).join("")),
    "names.dmp": strToU8(rows.map(([id, , , name]) => `${id}\t|\t${name}\t|\t\t|\tscientific name\t|\n`).join("")),
  }));
  let downloads = 0;
  await page.route("**/taxdmp.zip", async route => {
    downloads++;
    await route.fulfill({ body: archive, contentType: "application/zip", headers: { "access-control-allow-origin": "*" } });
  });
  const load = async (button: "Load Session" | "Load Settings", bytes: Buffer) => {
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: button, exact: true }).click();
    await (await choosing).setFiles({ name: "styled.btvsession", mimeType: "application/octet-stream", buffer: bytes });
  };
  const checkColors = async () => {
    const revised = await colors();
    expect(revised.Beta_nova).toBe(original.Beta_vetus);
    expect(revised.Alpha_nova).toBe(original.Alpha_antiqua);
    expect(revised.Gamma_nova).not.toBe(original.Beta_vetus);
    expect(revised.Gamma_nova).not.toBe(original.Alpha_antiqua);
  };

  await loadTreeFromPaste(page, "((Gamma_nova:2,Gamma_alba:2)C:1,(Beta_nova:2,shared_beta:2)B:1,(Alpha_nova:2,Alpha_alba:2)A:1)Partial;");
  await load("Load Settings", oldSession);
  await expect(page.getByText(/mapped taxonomy for the current tree/)).toBeVisible();
  await expect(page.getByText(/Reused 1 saved assignment and mapped 5 additional tips/)).toBeVisible();
  await checkColors();

  await loadTreeFromPaste(page, "((Gamma_nova:2,Gamma_alba:2)C:1,(Beta_nova:2,Beta_alba:2)B:1,(Alpha_nova:2,Alpha_alba:2)A:1)Disjoint;");
  await load("Load Settings", oldSession);
  await expect(page.getByText(/mapped taxonomy for the current tree/)).toBeVisible();
  await expect(page.getByText(/Reused 0 saved assignments and mapped 6 additional tips/)).toBeVisible();
  await checkColors();
  expect(await page.evaluate(() => window.__BIG_TREE_VIEWER_APP_TEST__!.getState().taxonomyRankDisplayModes))
    .toMatchObject({ phylum: "ribbon", kingdom: "hidden" });
  expect(downloads).toBe(1);
  const newSession = await save();
  await load("Load Session", newSession);
  await expect(page.getByText("Loaded session from styled.btvsession.")).toBeVisible();
  await checkColors();
  await page.evaluate(() => window.__BIG_TREE_VIEWER_APP_TEST__!.setTaxonomyColorPaletteForTest("okabeIto"));
  await expect.poll(async () => (await colors()).Beta_nova).not.toBe(original.Beta_vetus);
});

test("radial sessions restore rotation noise as zero and preserve intentional fractional degrees", async ({ page }) => {
  const newick = "((A:1,B:1)Clade:1,C:2)Root;";
  await page.goto(`/?${new URLSearchParams({ btv_newick: newick, btv_view: "radial" })}`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.evaluate(() => {
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined, configurable: true });
  });

  const rotation = page.getByRole("spinbutton", { name: "Rotation degrees", exact: true });
  const save = async () => {
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save Session", exact: true }).click();
    const path = (await (await downloading).path())!;
    return JSON.parse(strFromU8(gunzipSync(await readFile(path))));
  };
  const session = await save();
  expect(session.settings.circularRotationDegrees).toBe(0);

  const restore = async (degrees: number, filename: string, treeLabel = session.tree.label) => {
    session.settings.circularRotationDegrees = degrees;
    session.tree.label = treeLabel;
    session.canvas.camera.rotation = degrees * Math.PI / 180;
    session.canvas.camera.rotationCos = Math.cos(session.canvas.camera.rotation);
    session.canvas.camera.rotationSin = Math.sin(session.canvas.camera.rotation);
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Load Session", exact: true }).click();
    await (await choosing).setFiles({
      name: filename, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(session)),
    });
    await expect(page.getByText(`Loaded session from ${filename}.`)).toBeVisible();
  };
  await restore(-3.5e-14, "rotation-noise.btvsession");
  await expect(rotation).toHaveValue("0");
  await expect(page.getByTitle("Reset rotation to zero degrees.")).toBeDisabled();
  expect((await save()).settings.circularRotationDegrees).toBe(0);

  await restore(-12.345, "fractional-rotation.btvsession");
  await expect(rotation).toHaveValue("-12.345");
  expect((await save()).settings.circularRotationDegrees).toBe(-12.345);
  const subtree = await page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__?.buildSharedSubtreePayloadForTest(1));
  expect(subtree?.visual.circularRotationDegrees).toBe(-12.345);

  await restore(-0.6108652381980153, "legacy-subtree.btvsession", "shared subtree");
  await expect(rotation).toHaveValue("0");
  const repaired = await save();
  expect(repaired.settings.circularRotationDegrees).toBe(0);
  expect(repaired.canvas.camera.rotation).toBe(0);

  await restore(-0.61, "intentional-subdegree.btvsession", "shared subtree");
  await expect(rotation).toHaveValue("-0.61");
});

test("session save opens native picker before async session preparation", async ({ page }) => {
  await waitForViewer(page);
  await page.evaluate(() => {
    const testWindow = window as typeof window & {
      __saveSessionEvents?: Array<{ type: string; status?: string; size?: number }>;
    };
    testWindow.__saveSessionEvents = [];
    Object.defineProperty(window, "showSaveFilePicker", {
      configurable: true,
      value: async () => {
        testWindow.__saveSessionEvents?.push({
          type: "picker",
          status: document.querySelector(".status-line")?.textContent ?? "",
        });
        return {
          createWritable: async () => ({
            write: async (blob: Blob) => {
              testWindow.__saveSessionEvents?.push({ type: "write", size: blob.size });
            },
            close: async () => {
              testWindow.__saveSessionEvents?.push({ type: "close" });
            },
          }),
        };
      },
    });
  });

  await page.getByRole("button", { name: "Save Session" }).click();
  await expect(page.getByText("Session saved.")).toBeVisible();
  const events = await page.evaluate(() => (
    (window as typeof window & {
      __saveSessionEvents?: Array<{ type: string; status?: string; size?: number }>;
    }).__saveSessionEvents ?? []
  ));

  expect(events[0]).toMatchObject({ type: "picker", status: "" });
  expect(events.some((event) => event.type === "write" && Number(event.size) > 0)).toBe(true);
  expect(events.at(-1)?.type).toBe("close");
});
