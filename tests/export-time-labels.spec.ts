import { expect, test } from "@playwright/test";

test("high-resolution PNG recovers period and time-scale labels without replacing visible labels", async ({ page }) => {
  await page.goto(`/?${new URLSearchParams({ btv_newick: "(A:1530,B:1530)Root;", btv_view: "circular" })}`);
  await page.waitForFunction(() => window.__BIG_TREE_VIEWER_APP_TEST__?.getState().treeLoaded);
  await page.evaluate(() => {
    const app = window.__BIG_TREE_VIEWER_APP_TEST__!;
    app.setTimeStripeStyle("geologic-periods");
    app.setScaleTickIntervalInput("100");
    app.setShowCircularCenterRadialScaleBar(true);
    window.__BIG_TREE_VIEWER_CANVAS_TEST__!.setCircularCamera({ scale: 0.07 });
  });
  await page.waitForFunction(() => Number(window.__BIG_TREE_VIEWER_RENDER_DEBUG__?.circular?.tipBandAnchorRadiusPx) < 160);
  const recorded = await page.evaluateHandle(() => {
    const labels: Array<{ text: string; color: string; font: string }> = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof fillText>) {
      if (!this.canvas.isConnected && this.canvas.width >= 3000 && (this.fillStyle === "#263241" || this.fillStyle === "#6b7280")) {
        labels.push({ text: args[0], color: this.fillStyle, font: this.font });
      }
      Reflect.apply(fillText, this, args);
    };
    return labels;
  });
  await page.getByRole("button", { name: "Export View", exact: true }).click();
  await page.getByLabel("Width px").fill("3600");
  const toggle = page.getByRole("checkbox", { name: "Show additional labels at export resolution" });
  const exportLabels = async (enabled: boolean) => {
    await toggle.setChecked(enabled);
    await recorded.evaluate(labels => { labels.length = 0; });
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await (await download).path();
    return recorded.jsonValue();
  };
  const baseline = await exportLabels(false);
  const enhanced = await exportLabels(true);
  for (const color of ["#263241", "#6b7280"]) {
    const before = baseline.filter(label => label.color === color);
    const after = enhanced.filter(label => label.color === color);
    expect(after).toEqual(expect.arrayContaining(before));
    expect(after.length).toBeGreaterThan(before.length);
  }
  await page.evaluate(() => {
    const app = window.__BIG_TREE_VIEWER_APP_TEST__!;
    app.setFigureStyleForTest("scale", "showGeologicPeriodLabels", false);
    app.setFigureStyleForTest("scale", "showScaleBarLabels", false);
  });
  await expect(toggle).toHaveCount(0);
});
