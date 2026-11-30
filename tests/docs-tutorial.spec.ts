import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

test("metadata guide presents the workflow with responsive images", async ({ page }) => {
  await page.goto("/#metadata");

  await expect(page.getByRole("heading", { name: "Using metadata" })).toBeVisible();
  await expect(page.getByText(/must match a tree label exactly/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Choose an overlay" })).toBeVisible();
  await expect(page.getByText("Matched branches", { exact: true })).toBeVisible();
  await expect(page.getByText("Matched subtrees", { exact: true })).toBeVisible();
  await expect(page.getByText("Tip data table", { exact: true })).toBeVisible();
  await expect(page.getByText(/Horizontal bars:.*trait_value/)).toBeVisible();

  const images = page.locator(".metadata-guide-page img");
  await expect(images).toHaveCount(10);
  for (let index = 0; index < await images.count(); index += 1) {
    const image = images.nth(index);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  const imageState = await images.evaluateAll((elements) => elements.map((image) => ({
    complete: (image as HTMLImageElement).complete,
    width: (image as HTMLImageElement).naturalWidth,
    height: (image as HTMLImageElement).naturalHeight,
  })));
  expect(imageState.every((image) => image.complete && image.width > 0 && image.height > 0)).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("API documentation presents launch parameters without text overflow", async ({ page }, testInfo) => {
  await page.goto("/#about");
  await expect(page.getByRole("heading", { name: "A browser-based viewer for very large phylogenies", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "API" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Share sessions" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Start tutorial" })).toBeVisible();
  await page.getByRole("link", { name: "API" }).click();

  await expect(page.getByRole("heading", { name: "Launch API" })).toBeVisible();
  await expect(page.getByText("btv_newick").first()).toBeVisible();
  await expect(page.getByText(/rectangular.*radial.*spiral/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Large trees with postMessage" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Compact taxonomy handoff" })).toBeVisible();
  await expect(page.getByText("big-tree-viewer-compact-taxonomy").first()).toBeVisible();
  await expect(page.getByText("Metadata-driven branch colors")).toBeVisible();

  const table = page.getByRole("table", { name: "Useful URL options" });
  await expect(table.locator("thead th")).toHaveText(["Option", "Values", "Description"]);
  await expect(table.locator("tbody tr")).toHaveCount(29);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await table.evaluate((element) => {
      const overflowingText: string[] = [];
      for (const code of element.querySelectorAll("code")) {
        const cell = code.closest("th, td")!.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(code);
        for (const bounds of range.getClientRects()) {
          if (bounds.left < cell.left - 1 || bounds.right > cell.right + 1) {
            overflowingText.push(code.textContent ?? "");
          }
        }
      }
      return {
        overflowingText,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(overflow.overflowingText, `Text overflow at ${width}px`).toEqual([]);
    expect(overflow.pageOverflow, `Page overflow at ${width}px`).toBeLessThanOrEqual(1);
    await table.evaluate((element) => element.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: testInfo.outputPath(`api-options-${width}.png`) });
  }
});

test("desktop download page recommends the current platform and lists every build", async ({ page }) => {
  await page.goto("/#desktop");

  await expect(page.getByRole("heading", { name: "Desktop app" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recommended for this computer" })).toBeVisible();
  await expect(page.locator(".desktop-download-button")).toHaveAttribute(
    "href",
    /releases\/latest\/download\/Big-Tree-Viewer-(?:macOS-universal\.dmg|Windows-x64\.exe|Linux-x86_64\.AppImage)$/,
  );
  await expect(page.getByRole("link", { name: "Download Big Tree Viewer for macOS" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download Big Tree Viewer for Windows" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Download Big Tree Viewer for Linux Debian package" })).toBeVisible();
});

test("documentation describes comparison, measurements, annotations, and optional kingdom ribbons", async ({ page }) => {
  await page.goto("/#about");
  await expect(page.getByText("Tree comparison", { exact: true })).toBeVisible();
  await expect(page.getByText("Node annotations", { exact: true })).toBeVisible();
  await expect(page.getByText(/optional kingdom ribbons/)).toBeVisible();
  await expect(page.getByText(/strain, gene family, or other identifier/)).toBeVisible();

  await page.goto("/#faq");
  await expect(page.getByRole("heading", { name: "How does tree comparison work?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How do genus/group labels work?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What tree statistics and distance measurements are available?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How are support values, node heights, and node-height intervals displayed?" })).toBeVisible();
});

test("published agent skill checksum matches the downloadable ZIP", async ({ page }) => {
  const zipPath = path.resolve(import.meta.dirname, "../public/agentic-ai/bigtreeviewer-agent-skill.zip");
  const checksum = createHash("sha256").update(await fs.readFile(zipPath)).digest("hex");
  await page.goto("/#agentic-ai");
  await expect(page.getByText(new RegExp(`expected: ${checksum}`))).toBeVisible();
});

test("share sessions page generates a launch link and QR code", async ({ page }) => {
  await page.goto("/#share");

  await expect(page.getByRole("heading", { name: "How to share your tree session" })).toBeVisible();
  await expect(page.getByAltText("Big Tree Viewer interface with the Save Session button highlighted in the Data panel.")).toBeVisible();
  await expect(page.getByText("Dropbox", { exact: true })).toBeVisible();
  await expect(page.getByText("OSF", { exact: true })).toBeVisible();
  await expect(page.getByText("Google Drive", { exact: true })).toBeVisible();
  await expect(page.getByText(/Not suitable for direct BTV session links/)).toBeVisible();

  await page.getByLabel("Static session file URL").fill("https://example.org/tree.btvsession");
  const expected = "https://bigtreeviewer.net/?btv_session_url=https%3A%2F%2Fexample.org%2Ftree.btvsession";
  await expect(page.getByLabel("Share link")).toHaveValue(expected);
  await expect(page.getByLabel("QR code for the Big Tree Viewer session link")).toBeVisible();

  await page.getByLabel("Static session file URL").fill("https://www.dropbox.com/scl/fi/token/tree.btvsession?rlkey=abc&dl=0");
  await expect(page.getByLabel("Share link")).toHaveValue(
    "https://bigtreeviewer.net/?btv_session_url=https%3A%2F%2Fdl.dropboxusercontent.com%2Fscl%2Ffi%2Ftoken%2Ftree.btvsession%3Frlkey%3Dabc%26dl%3D1",
  );

  await page.getByLabel("Static session file URL").fill("https://drive.google.com/file/d/file-id/view?usp=sharing");
  await expect(page.getByText(/Google Drive links may not open directly/)).toBeVisible();
  await page.getByLabel("Static session file URL").fill("https://example.org/tree.btvsession");
  await page.evaluate(() => {
    window.open = (url) => {
      document.body.dataset.testLink = String(url);
      return null;
    };
  });
  await page.getByRole("button", { name: "Test in new tab" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-test-link", expected);
});

test("about page start tutorial link opens the guided tutorial in the viewer", async ({ page }) => {
  await page.goto("/#about");
  await page.getByRole("link", { name: "Start tutorial" }).click();

  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Load a tree");
  await expect(page.locator('[data-tour="data"]')).toHaveClass(/tour-highlight/);
  await expect(page).not.toHaveURL(/#tutorial$/);
});

test("tutorial prompt and tour are suppressed on mobile-sized viewports", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.removeItem("big-tree-viewer-tutorial-completed");
    window.localStorage.removeItem("big-tree-viewer-tutorial-dismissed");
  });
  await page.reload();

  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial" })).toHaveCount(0);
  const mobilePanelLayout = await page.evaluate(() => {
    const panel = document.querySelector(".control-panel")?.getBoundingClientRect();
    const title = document.querySelector(".panel-title-block h1")?.getBoundingClientRect();
    const button = document.querySelector(".mobile-sidebar-toggle-inline")?.getBoundingClientRect();
    return panel && title && button
      ? {
        titleTopOffset: title.top - panel.top,
        buttonTopOffset: button.top - panel.top,
      }
      : null;
  });
  expect(mobilePanelLayout).not.toBeNull();
  expect(mobilePanelLayout?.titleTopOffset ?? Number.POSITIVE_INFINITY).toBeLessThan(28);
  expect(mobilePanelLayout?.buttonTopOffset ?? Number.POSITIVE_INFINITY).toBeLessThan(28);
  await expect(page.getByRole("button", { name: "Hide Panel" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enter full screen" })).toBeHidden();
  await page.goto("/#tutorial");
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toHaveCount(0);
  await expect(page).not.toHaveURL(/#tutorial$/);
});

test("new-user tutorial prompt can start, advance, and persist dismissal", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    window.localStorage.removeItem("big-tree-viewer-tutorial-completed");
    window.localStorage.removeItem("big-tree-viewer-tutorial-dismissed");
  });
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial" })).toBeVisible();
  const tutorialPrompt = await page.getByRole("dialog", { name: "Big Tree Viewer tutorial" }).boundingBox();
  const viewerPanel = await page.locator(".viewer-panel").boundingBox();
  const viewerControls = await page.getByRole("toolbar", { name: "Viewer controls" }).boundingBox();
  expect(tutorialPrompt).toBeTruthy();
  expect(viewerPanel).toBeTruthy();
  expect(viewerControls).toBeTruthy();
  expect((tutorialPrompt?.x ?? 0) + ((tutorialPrompt?.width ?? 0) / 2)).toBeCloseTo(
    (viewerPanel?.x ?? 0) + ((viewerPanel?.width ?? 0) / 2),
    0,
  );
  expect(tutorialPrompt?.x ?? 0).toBeGreaterThan(
    (viewerControls?.x ?? 0) + (viewerControls?.width ?? 0),
  );
  await page.getByRole("button", { name: "Start tutorial" }).first().click();

  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Load a tree");
  await expect(page.locator('[data-tour="data"]')).toHaveClass(/tour-highlight/);
  const dataTarget = await page.locator('[data-tour="data"]').boundingBox();
  const firstCard = await page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" }).boundingBox();
  expect(dataTarget).toBeTruthy();
  expect(firstCard).toBeTruthy();
  expect(firstCard?.x ?? 0).toBeGreaterThan((dataTarget?.x ?? 0) + (dataTarget?.width ?? 0));

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Navigate the tree");
  await expect(page.locator('[data-tour="view"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Style the figure");
  await expect(page.locator('[data-tour="visual"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Map taxonomy");
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Map binomial tip names with NCBI Taxonomy or Catalogue of Life");
  await expect(page.locator('[data-tour="taxonomy"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Use the branch menu");
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Right-click or control-click");
  await expect(page.locator('[data-tour="branch-menu-demo"]')).toHaveClass(/tour-highlight/);
  await expect(page.locator('[data-tour="branch-menu-demo"]')).toContainText("Right click to open this menu");
  await expect(page.locator('[data-tour="branch-menu-demo"]')).toContainText("Color Subtree Branches");

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Display metadata");
  await expect(page.locator('[data-tour="metadata"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Compare two trees");
  await expect(page.locator('[data-tour="comparison"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Inspect tree statistics");
  await expect(page.locator('[data-tour="stats"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial step" })).toContainText("Save your work");
  await expect(page.locator('[data-tour="sessions"]')).toHaveClass(/tour-highlight/);

  await page.getByRole("button", { name: "Stop" }).click();
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Big Tree Viewer tutorial" })).toHaveCount(0);
});
