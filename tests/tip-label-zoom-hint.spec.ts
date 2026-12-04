import { expect, test } from "@playwright/test";

for (const mode of ["rectangular", "circular", "spiral"] as const) {
  test(`${mode} tip label hint follows zoom and the checkbox`, async ({ page }) => {
    await page.setViewportSize({ width: mode === "rectangular" ? 390 : 1200, height: 800 });
    const newick = `(${Array.from({ length: 1500 }, (_, index) => `Tip_${index}:100`).join(",")});`;
    await page.route("**/tip-label-hint.nwk", route => route.fulfill({ body: newick }));
    await page.goto(`/?btv_newick_url=/tip-label-hint.nwk&btv_view=${mode}&btv_tip_labels=true`);
    await page.waitForFunction(mode => window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getRenderDebug()?.viewMode === mode, mode);
    await page.getByRole("button", { name: /Visual Options/i }).click();
    const showLabels = page.getByRole("checkbox", { name: "Show tip labels", exact: true });
    const hint = page.getByText("(Zoom in to see labels)", { exact: true });
    await expect(showLabels).toBeChecked();
    await expect(hint).toBeVisible();
    await expect(hint).toHaveAttribute("title", /too far zoomed out.*appear automatically/);
    await expect(hint).not.toHaveCSS("cursor", "help");
    await expect(showLabels).toHaveAccessibleDescription(/too far zoomed out/);
    await showLabels.uncheck();
    await expect(hint).toHaveCount(0);
    await showLabels.check();
    await expect(hint).toBeVisible();

    await page.evaluate(mode => {
      const canvas = window.__BIG_TREE_VIEWER_CANVAS_TEST__!;
      const camera = canvas.getCamera()!;
      // Rectangular and circular modes draw tip text before their full-size threshold.
      if (camera.kind === "rect") canvas.setRectCamera({ scaleY: 3.5 });
      else if (mode === "circular") canvas.setCircularCamera({ scale: (3.5 * 1500) / (100 * Math.PI * 2) });
      else canvas.setCircularCamera({ scale: 1000 });
    }, mode);
    await expect(hint).toHaveCount(0);
    await expect(showLabels).toBeChecked();
    await page.getByRole("button", { name: "Fit View", exact: true }).click();
    await expect(hint).toBeVisible();
  });
}

test("the tip label hint reflects the comparison view's own zoom threshold", async ({ page }) => {
  const newick = `(${Array.from({ length: 160 }, (_, index) => `Tip_${index}:100`).join(",")});`;
  await page.route("**/comparison-label-hint.nwk", route => route.fulfill({ body: newick }));
  await page.goto("/?btv_newick_url=/comparison-label-hint.nwk&btv_view=rectangular");
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.getByRole("button", { name: /Visual Options/i }).click();
  const hint = page.getByText("(Zoom in to see labels)", { exact: true });
  await expect(hint).toHaveCount(0);

  const toggle = page.getByRole("button", { name: /Tree Comparison$/i });
  await toggle.click();
  const panel = page.locator(".panel-section").filter({ has: toggle });
  await panel.getByRole("button", { name: "Paste Newick", exact: true }).click();
  await panel.getByPlaceholder("Paste the comparison tree in Newick or NEXUS format").fill(newick);
  await panel.getByRole("button", { name: "Load Comparison", exact: true }).click();
  const canvas = page.getByLabel("Tree comparison view");
  await expect(canvas).toBeVisible();
  await expect(hint).toBeVisible();
  await canvas.hover();
  await page.mouse.wheel(0, -900);
  await expect(hint).toHaveCount(0);
});

test("radial view draws short-branch tip names when the outer circle is offscreen", async ({ page }) => {
  const target = "RS_GCF_000001.1";
  const newick = `(${target}:1,${Array.from({ length: 4500 }, (_, index) => `Long_${index}:10`).join(",")});`;
  await page.route("**/short-radial-tip.nwk", route => route.fulfill({ body: newick }));
  await page.goto("/?btv_newick_url=/short-radial-tip.nwk&btv_view=circular&btv_tip_labels=true");
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__?.getRenderDebug()?.viewMode === "circular");
  await page.getByRole("button", { name: /Visual Options/i }).click();
  const hint = page.getByText("(Zoom in to see labels)", { exact: true });
  await expect(hint).toBeVisible();
  await page.getByRole("button", { name: /Search$/ }).click();
  const search = page.getByPlaceholder("Search tip, node, group, or taxonomy names");
  await search.fill(target);
  await search.press("Enter");
  await expect(hint).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__BIG_TREE_VIEWER_CANVAS_TEST__!.getLabelHitboxes()
    .some(hit => hit.labelKind === "tip" && /^RS[ _]GCF[ _]000001\.1$/.test(String(hit.text)))))
    .toBe(true);
});
