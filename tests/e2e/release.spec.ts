import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("emergency download imports into a new note and retains the newer original", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("./#/notebook");
  await page.getByRole("button", { name: "New note", exact: true }).click();
  const body = page.getByRole("textbox", { name: "Note body" });
  await body.fill("Newer version");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (this.name === "settings" || this.name === "notebookDrafts")
        throw new DOMException("Full", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await body.fill("Recovered words");
  await page
    .getByLabel("Notebook image")
    .setInputFiles("tests/fixtures/garden.png");
  await expect(page.getByText(/Save failed/).first()).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download unsaved changes" }).click();
  const bytes = await readFile(await (await download).path());
  await page.reload();
  await expect(body).toHaveText("Newer version");
  const upload = (data: Buffer) =>
    page
      .getByLabel("Emergency note file")
      .setInputFiles({
        name: "copy.json",
        mimeType: "application/json",
        buffer: data,
      });
  await upload(bytes);
  await expect(page.getByText("Saved a new recovery copy.")).toBeVisible();
  await expect(body).toContainText("Recovered words");
  await expect(body.locator("img")).toBeVisible();
  const partial = JSON.parse(bytes.toString());
  partial.missingAssets = [{ id: partial.assets[0].id, reason: "unavailable" }];
  partial.assets = [];
  partial.format += " (document only)";
  page.once("dialog", (dialog) => dialog.accept());
  await upload(Buffer.from(JSON.stringify(partial)));
  await expect(body).toContainText("[Missing image:");
  await upload(Buffer.from("{}"));
  await expect(page.getByText(/Choose a valid LifeOS emergency/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("3 notes", { exact: true })).toBeVisible();
  await page
    .locator(".note-list button")
    .filter({ hasText: "Newer version" })
    .click();
  await expect(body).toHaveText("Newer version");
});

test("planner fills the viewport and shows keyboard focus inside navigation", async ({
  page,
}, info) => {
  await page.goto("./#/rules");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.getBoundingClientRect().height >= innerHeight,
    ),
  ).toBe(true);
  if (info.project.name !== "mobile") {
    await page.keyboard.press("Tab");
    await page.locator(".groups a").first().focus();
    await expect(page.locator(".groups a").first()).toHaveCSS(
      "outline-style",
      "solid",
    );
    await page.goto("./#/money");
    await expect(page.locator(".money-panel").first()).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Spending and commitments" }),
    ).toBeVisible();
    expect(
      await page
        .locator(".money-panel")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe(
      info.project.name === "desktop"
        ? "rgb(250, 247, 243)"
        : "rgb(255, 253, 248)",
    );
  }
});
test("sound volume follows the timer into and out of the ring workspace", async ({
  page,
}) => {
  await page.goto("./#/timer");
  await page.getByRole("slider", { name: "Volume" }).press("Home");
  await page.getByRole("button", { name: "Open focus workspace" }).click();
  const dialog = page.getByRole("dialog", { name: "Focus workspace" });
  await expect(dialog.getByRole("slider")).toHaveValue("0");
  await expect(dialog.locator(".focus-total")).toContainText("0 min");
  await dialog.getByRole("slider").press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("slider", { name: "Volume" })).toHaveValue("1");
});

test("reset remains unavailable during backup validation", async ({ page }) => {
  await page.goto("./#/settings");
  await page.getByRole("button", { name: "Reset local data" }).waitFor();
  await page.evaluate(() => {
    File.prototype.text = () => new Promise<string>((resolve) => {
      window.addEventListener("finish-read", () => resolve("{}"), { once: true });
    });
  });
  await page.getByLabel("Choose backup").setInputFiles({
    name: "invalid.json", mimeType: "application/json", buffer: Buffer.from("{}")
  });
  const reset = page.getByRole("button", { name: "Reset local data" });
  await expect(reset).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-read")));
  await expect(reset).toBeEnabled();
  await expect(page.getByRole("alert")).toContainText("Cannot import");
});


test("older document-only recovery downloads import safely without image metadata", async ({ page }) => {
  await page.goto("./#/notebook");
  const noteId = "10c79b3d-6f8c-45db-9d8d-7b42c0e4d74b";
  const imageId = "26b0d5d7-4d98-4bf7-984e-47b45a83fc8b";
  const legacy = {
    format: "LifeOS emergency note recovery (document only)",
    version: 1,
    noteId,
    doc: {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Legacy recovery text" }] },
        { type: "image", attrs: { src: imageId } },
      ],
    },
  };
  const upload = (data: unknown) => page.getByLabel("Emergency note file").setInputFiles({
    name: "legacy-copy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  // Missing metadata is not permitted for a purported complete export.
  await upload({ ...legacy, format: "LifeOS emergency note recovery" });
  await expect(page.getByText(/Choose a valid LifeOS emergency/)).toBeVisible();
  await expect(page.getByText("0 notes", { exact: true })).toBeVisible();
  // Cancellation must not create a record.
  page.once("dialog", dialog => dialog.dismiss());
  await upload(legacy);
  await expect(page.getByText("Import canceled.", { exact: true })).toBeVisible();
  await expect(page.getByText("0 notes", { exact: true })).toBeVisible();
  // Explicitly accept the missing image placeholder.
  page.once("dialog", dialog => dialog.accept());
  await upload(legacy);
  await expect(page.getByText("Saved a new recovery copy.", { exact: true })).toBeVisible();
  const body = page.getByRole("textbox", { name: "Note body" });
  await expect(body).toContainText("Legacy recovery text");
  await expect(body).toContainText("[Missing image: " + imageId + "]");
  await expect(body.locator("img")).toHaveCount(0);
  await page.reload();
  await expect(body).toContainText("Legacy recovery text");
  await expect(body).toContainText("[Missing image: " + imageId + "]");
  await expect(page.getByText("1 note", { exact: true })).toBeVisible();
});
