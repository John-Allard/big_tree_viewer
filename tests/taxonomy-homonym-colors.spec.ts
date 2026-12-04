import { expect, test, type Page } from "@playwright/test";
import { buildTaxonomyColorMap, captureTaxonomyPaletteAnchor } from "../src/components/TreeCanvas";
import type { TaxonomyMapPayload } from "../src/types/taxonomy";

async function waitForViewer(page: Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(
    window.__BIG_TREE_VIEWER_APP_TEST__
    && window.__BIG_TREE_VIEWER_CANVAS_TEST__
    && window.__BIG_TREE_VIEWER_APP_TEST__.getState().treeLoaded,
  ));
}

test("retained anchor colors feed descendant jitter and still respect manual recoloring", () => {
  const nodes = (phylum: string, names: string[], start: number) => names.map((genus, index) => ({
    node: start + index, ranks: { phylum, genus },
  }));
  const oldRows = [...nodes("A", ["A1", "A2"], 0), ...nodes("B", ["B1", "B2"], 2)];
  const original: TaxonomyMapPayload = { activeRanks: ["genus", "phylum"], totalTips: 4, mappedCount: 4, tipRanks: oldRows };
  const newRows = [...nodes("B", ["B3", "B4"], 0), ...nodes("A", ["A3", "A4"], 2)];
  const updated = { ...original, tipRanks: newRows };
  const anchor = captureTaxonomyPaletteAnchor(original, "classic", [], "auto", ["genus", "phylum"]);
  expect(anchor?.rank).toBe("phylum");
  const manual = new Map([["A", "#00aa44"]]);
  const oldColors = buildTaxonomyColorMap(original, manual, 3, "classic", [], "auto", "genus");
  const newColors = buildTaxonomyColorMap(updated, manual, 3, "classic", [], "auto", "genus", undefined, anchor);
  expect(newColors.phylum).toEqual(oldColors.phylum);
  expect(newColors.genus?.B3).toBe(oldColors.genus?.B1);
  expect(newColors.genus?.A3).toBe(oldColors.genus?.A1);
  const edited = buildTaxonomyColorMap(updated, new Map([["A", "#9b1010"]]), 3, "classic", [], "auto", "genus", undefined, anchor);
  expect(edited.phylum?.A).toBe("#9b1010");
  expect(edited.genus?.A3).not.toBe(newColors.genus?.A3);
  expect(edited.genus?.B3).toBe(newColors.genus?.B3);
});

test("homonymous taxonomy labels with different taxids get distinct branch colors", async ({ page }) => {
  await waitForViewer(page);
  await page.getByRole("button", { name: "Paste Newick" }).click();
  await page.getByPlaceholder("Paste a Newick or NEXUS tree string here").fill(
    "((A_primate:1,B_primate:1)P:1,(A_plant:1,B_plant:1)Q:1)Root;",
  );
  await page.getByRole("button", { name: "Load Pasted Tree" }).click();
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return Boolean(state?.treeLoaded) && !state?.loading;
  });

  const nodes = await page.evaluate(() => {
    const internal = window.__BIG_TREE_VIEWER_APP_TEST_INTERNAL__;
    const names = internal?.names ?? [];
    const leafNodes = internal?.leafNodes ?? [];
    const byName = new Map<string, number>();
    for (let index = 0; index < leafNodes.length; index += 1) {
      byName.set(String(names[leafNodes[index]] ?? ""), leafNodes[index]);
    }
    const primateA = byName.get("A_primate");
    const primateB = byName.get("B_primate");
    const plantA = byName.get("A_plant");
    const plantB = byName.get("B_plant");
    if (
      primateA === undefined
      || primateB === undefined
      || plantA === undefined
      || plantB === undefined
    ) {
      throw new Error("Synthetic tree tips not found.");
    }
    window.__BIG_TREE_VIEWER_APP_TEST__?.setTaxonomyMapForTest({
      mappedCount: 4,
      totalTips: 4,
      activeRanks: ["genus", "family", "order", "class", "phylum"],
      tipRanks: [
        {
          node: primateA,
          ranks: {
            genus: "Aotus",
            family: "Aotidae",
            order: "Primates",
            class: "Mammalia",
            phylum: "Chordata",
          },
          taxIds: {
            genus: 101,
            family: 1001,
            order: 10001,
            class: 100001,
            phylum: 1000001,
          },
        },
        {
          node: primateB,
          ranks: {
            genus: "Aotus",
            family: "Aotidae",
            order: "Primates",
            class: "Mammalia",
            phylum: "Chordata",
          },
          taxIds: {
            genus: 101,
            family: 1001,
            order: 10001,
            class: 100001,
            phylum: 1000001,
          },
        },
        {
          node: plantA,
          ranks: {
            genus: "Aotus",
            family: "Fabaceae",
            order: "Fabales",
            class: "Magnoliopsida",
            phylum: "Streptophyta",
          },
          taxIds: {
            genus: 202,
            family: 2002,
            order: 20002,
            class: 200002,
            phylum: 2000002,
          },
        },
        {
          node: plantB,
          ranks: {
            genus: "Aotus",
            family: "Fabaceae",
            order: "Fabales",
            class: "Magnoliopsida",
            phylum: "Streptophyta",
          },
          taxIds: {
            genus: 202,
            family: 2002,
            order: 20002,
            class: 200002,
            phylum: 2000002,
          },
        },
      ],
    });
    window.__BIG_TREE_VIEWER_APP_TEST__?.setTaxonomyBranchColoringEnabled(true);
    window.__BIG_TREE_VIEWER_APP_TEST__?.setTaxonomyRankVisibilityAutoForTest(false);
    for (const rank of ["phylum", "class", "order", "family", "genus"] as const) {
      window.__BIG_TREE_VIEWER_APP_TEST__?.setTaxonomyRankVisibilityForTest(rank, rank === "genus");
    }
    window.__BIG_TREE_VIEWER_APP_TEST__?.setViewMode("rectangular");
    return { primateA, primateB, plantA, plantB };
  });
  await page.waitForFunction(() => {
    const state = window.__BIG_TREE_VIEWER_APP_TEST__?.getState();
    return state?.taxonomyEnabled === true
      && state?.taxonomyBranchColoringEnabled === true
      && state?.taxonomyRankVisibilityAuto === false
      && state?.taxonomyRankDisplayModes?.genus === "ribbon";
  });
  const colors = await page.evaluate((tipNodes) => {
    window.__BIG_TREE_VIEWER_CANVAS_TEST__?.fitView();
    const branchColors = window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getCurrentBranchColors();
    if (!branchColors) {
      throw new Error("Branch colors unavailable.");
    }
    return {
      primateA: branchColors[tipNodes.primateA],
      primateB: branchColors[tipNodes.primateB],
      plantA: branchColors[tipNodes.plantA],
      plantB: branchColors[tipNodes.plantB],
    };
  }, nodes);

  expect(colors.primateA).toBe(colors.primateB);
  expect(colors.plantA).toBe(colors.plantB);
  expect(colors.primateA).not.toBe(colors.plantA);
});
