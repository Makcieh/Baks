import { buildStarterSeed } from "../src/db/seed-data";
import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

test.beforeEach(async ({ page }, info) => {
  // Never write to a configured inventory when running smoke tests.
  const response = await page.request.get("/api/health");
  expect(await response.json()).toMatchObject({ configured: false, mode: "local-only" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "My boxes" })).toBeVisible();
  if (!info.title.startsWith("empty album")) {
    await page.getByRole("button", { name: "Open settings" }).click();
    const fixture = { version: 3, exportedAt: new Date().toISOString(), ...buildStarterSeed("BAKS") };
    await page.getByLabel("Import backup").setInputFiles({
      name: "test.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)),
    });
    await page.getByText("Restore backup", { exact: true }).click();
    await expect(page.getByText("Review backup")).toHaveCount(0);
    await page.getByLabel("Close settings").click();
    await expect(page.getByText("1 of 19", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("1 of 19", { exact: true })).toBeVisible();
  }
});

test("explore album, create a box, manage items, search, and delete", async ({ page }, info) => {
  await page.screenshot({ path: info.outputPath("album.png"), fullPage: true });
  await page.getByRole("link", { name: "New Box" }).click();
  await page.getByRole("combobox", { name: "Area", exact: true }).selectOption({ label: "Gaming Room" });
  await expect(page.getByLabel("QR code", { exact: true })).toHaveValue(/^BAKS-GAM-/);
  await page.getByLabel("Box name").fill("Camera gear");
  await page.getByRole("button", { name: "Create box" }).click();
  await expect(page.getByRole("heading", { name: "Camera gear" })).toBeVisible();
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Item name").fill("Spare batteries");
  await page.getByLabel("Quantity", { exact: true }).fill("4");
  await page.getByLabel("Notes").fill("Rechargeable");
  await page.getByRole("button", { name: "Save item" }).click();
  const checked = page.getByLabel("Check Spare batteries");
  await checked.click();
  await expect(checked).toBeChecked();
  await expect(page.getByText("1 of 1 checked · 4 units")).toBeVisible();
  await page.reload();
  await expect(checked).toBeChecked();
  await page.getByRole("button", { name: "Actions for Spare batteries" }).click();
  await page.getByRole("button", { name: "Edit Spare batteries" }).click();
  await page.getByLabel("Quantity", { exact: true }).fill("3");
  await page.getByRole("button", { name: "Save item" }).click();
  await expect(page.getByText("1 of 1 checked · 3 units")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder(/Search items, box codes/).fill("Rechargeable");
  await page.getByPlaceholder(/Search items, box codes/).press("Enter");
  await page.getByRole("link", { name: /Spare batteries/ }).click();
  await page.getByRole("button", { name: "Delete box" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
  await expect(page.getByText("Camera gear")).toHaveCount(0);
});

test("manual and image scans resolve real labels, with printable sheets", async ({ page }, info) => {
  await page.goto("/scan");
  await page.getByLabel("Box code or link").fill("unknown");
  await page.getByRole("button", { name: "Open box" }).click();
  await expect(page.getByText(/No box matches/)).toBeVisible();
  await page.getByLabel("Box code or link").fill("baks-bed-04");
  await page.getByRole("button", { name: "Open box" }).click();
  await expect(page.getByRole("heading", { name: "Tech Cables & Adapters" })).toBeVisible();
  await page.getByLabel("QR format").selectOption("url");
  const download = page.waitForEvent("download");
  await page.getByText("Download PNG").click();
  const file = info.outputPath("code.png");
  await (await download).saveAs(file);
  await page.getByText("Print label").click();
  await expect(page.getByText("1 label selected")).toBeVisible();
  await expect(page.getByRole("img", { name: "QR for Tech Cables & Adapters" })).toBeVisible();
  await page.getByRole("checkbox", { name: /Select all/ }).check();
  await expect(page.locator(".print-sheet")).toHaveCount(3);
  await expect(page.locator(".sticker img")).toHaveCount(19);
  const pdf = await page.pdf({ format: "A4", path: info.outputPath("labels.pdf") });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(3);
  const letter = await page.pdf({ format: "Letter" });
  expect(letter.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(3);
  await page.goto("/scan");
  await expect(page.getByText("Tech Cables & Adapters")).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles(file);
  await expect(page.getByRole("heading", { name: "Tech Cables & Adapters" })).toBeVisible();
});

test("mobile album, new location and duplicate QR protection", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: info.outputPath("mobile.png"), fullPage: true });
  await page.getByRole("button", { name: "Next box" }).click();
  await expect(page.getByText("2 of 19")).toBeVisible();
  await page.getByRole("link", { name: "Add box" }).click();
  await page.getByLabel("Storage location").selectOption("");
  await page.getByLabel("Location name").fill("Test rack");
  await page.getByLabel("Box name").fill("Test box");
  await page.getByLabel("QR code", { exact: true }).fill("BAKS-BED-01");
  await page.getByRole("button", { name: "Create box" }).click();
  await expect(page.getByText(/already used/)).toBeVisible();
});

test("production shell opens local data offline", async ({ page, context }) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("link", { name: "View contents" }).click();
  await expect(page.getByRole("heading", { name: "Tech Cables & Adapters" })).toBeVisible();
  // A phone camera opens the QR link in a fresh tab, independently of the album navigation.
  const scan = await context.newPage();
  await scan.goto("/b/BAKS-BED-01");
  await expect(scan.getByRole("heading", { name: "Winter Knit Sweaters" })).toBeVisible();
  await scan.close();
  await page.goto("/b/BAKS-BED-01");
  await expect(page.getByRole("heading", { name: "Winter Knit Sweaters" })).toBeVisible();
  await page.goto("/inventory");
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
});

test("all boxes can be selected on mobile and selection survives a reload", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const names = new Set<string>();
  for (let i = 1; i <= 19; i++) {
    await expect(page.getByText(i + " of 19", { exact: true })).toBeVisible();
    const title = await page.locator("article h2").innerText();
    names.add(title);
    await expect(page.getByRole("button", { name: title, exact: true })).toHaveAttribute("aria-pressed", "true");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    if (i < 19) await page.getByRole("button", { name: "Next box" }).click();
  }
  expect(names.size).toBe(19);
  await page.reload();
  await expect(page.getByText("19 of 19")).toBeVisible();
});

test("customize a box, mark a photo, move it and filter labels", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("link", { name: "Add box" }).click();
  await page.getByLabel("Box name").fill("Spare lenses");
  await page.getByRole("button", { name: "Basket", exact: true }).click();
  await page.getByRole("button", { name: "Plum" }).click();
  await page.getByRole("combobox", { name: "Size" }).selectOption("Large");
  await page.locator('input[type=file][aria-label="Add location photo"]').setInputFiles("public/icons/icon-192.png");
  await page.getByRole("button", { name: "Mark box position" }).click({ position: { x: 70, y: 83 } });
  await expect(page.getByText("Clear marker")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("custom.png"), fullPage: true });
  await page.getByRole("button", { name: "Create box" }).click();
  await expect(page.getByRole("heading", { name: "Spare lenses" })).toBeVisible();
  await expect(page.getByText(/Basket.*Plum.*Large/)).toBeVisible();
  await page.reload();
  await expect(page.getByAltText("Storage location")).toBeVisible();
  await page.getByRole("button", { name: "Edit box" }).click();
  await expect(page.getByText("Clear marker")).toBeVisible();
  await page.getByLabel("Storage location").selectOption("");
  await page.getByLabel("Location name").fill("Behind books");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/Behind books/)).toBeVisible();
  await page.getByText("Print label").click();
  await expect(page.locator(".sticker")).toContainText("Behind books");
  await page.getByLabel("Include storage locations").uncheck();
  await expect(page.locator(".sticker")).not.toContainText("Behind books");
  await page.goto("/inventory?q=plum%20basket");
  await page.getByLabel("Filter by size").selectOption("Large");
  await expect(page.getByText("Spare lenses")).toBeVisible();
  await page.getByLabel("Filter by color").selectOption("Ocean");
  await expect(page.getByText("Spare lenses")).toHaveCount(0);
});

test("capture a box photo", async ({ page }) => {
  await page.getByRole("link", { name: "New Box" }).click();
  await page.getByText("Take photo").first().click();
  await page.getByText("Capture photo").click({ timeout: 10000 });
  await expect(page.getByAltText("Uploaded preview")).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
});

test("empty album creates custom areas and colors and renames them", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("main").getByRole("link", { name: "Add box" }).click();
  await page.getByLabel("Box name").fill("First aid");
  await page.getByText("+ Add color", { exact: true }).click();
  await page.getByLabel("Color name", { exact: true }).fill("Mulberry");
  await page.getByLabel("Pick color").fill("#a23586");
  await page.getByText("Save color").click();
  await expect(page.getByRole("button", { name: "Mulberry" })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Area name").fill("Loft");
  await page.getByText("Save area").click();
  await page.getByLabel("Location name").fill("Left shelf");
  await expect(page.getByLabel("QR code", { exact: true })).toHaveValue("BAKS-LOF-01");
  await page.getByText("Create box").click();
  await expect(page.getByRole("heading", { name: "First aid" })).toBeVisible();
  await page.getByLabel("Open settings").click();
  await expect(page.getByText("Box code prefix")).toBeHidden();
  await page.getByText("Custom colors (1)").click();
  await page.getByLabel("Rename Mulberry").click();
  await page.getByLabel("Color name", { exact: true }).fill("Berry");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Rename Berry")).toBeVisible();
  await page.getByText("Areas (1)").click();
  await page.getByLabel("Rename Loft").click();
  await page.getByLabel("Area name").fill("Attic studio");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Rename Attic studio")).toBeVisible();
  await page.screenshot({ path: info.outputPath("settings.png") });
  await page.getByLabel("Close settings").click();
  await page.goto("/inventory");
  await page.getByLabel("Filter by color").selectOption("Berry");
  await page.getByLabel("Sort by").selectOption("color");
  await expect(page.getByText("First aid")).toBeVisible();
  await expect(page.getByText(/Attic studio.*Left shelf/)).toBeVisible();
  await expect(page.getByText("BAKS-LOF-01")).toBeVisible();
});

test("swipe previews items without deleting and tap opens move and remove", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("View contents").click();
  const card = page.getByRole("button", { name: /^Actions for / });
  await expect(card).toBeVisible();
  await page.screenshot({ path: info.outputPath("cards.png") });
  const first = await card.getAttribute("aria-label");
  const rect = (await card.boundingBox())!;
  await page.mouse.move(rect.x + 210, rect.y + 100);
  await page.mouse.down();
  await page.mouse.move(rect.x + 55, rect.y + 101, { steps: 8 });
  await page.mouse.up();
  await expect(card).not.toHaveAttribute("aria-label", first!);
  await expect(card).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("2 of 5", { exact: true })).toBeVisible();
  await card.click();
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await page.locator("select[name=destination]").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Move item" }).click();
  await expect(page.getByText("1 of 4", { exact: true })).toBeVisible();
  await card.click();
  await page.getByText("Remove", { exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("1 of 3", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /^Check / })).toHaveCount(3);
});

test("empty album shares only the root URL and never posts inventory in local mode", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/?box=private-id");
  await expect(page.getByText(/Name your first box/)).toBeVisible();
  await page.getByLabel("Open settings").click();
  await expect(page.getByText(/sample inventory|sample data/i)).toHaveCount(0);
  await expect(page.getByText("Areas (0)")).toBeVisible();
  await page.getByText("Share app", { exact: true }).click();
  await expect(page.getByLabel("App link")).toHaveValue(new URL("/", baseURL).href);
  await expect(page.getByAltText("Scan to open Baks")).toBeVisible();
  const requests: string[] = [];
  page.on("request", req => { if (req.method() === "POST") requests.push(req.url()); });
  await page.getByText("Areas (0)").click();
  await page.getByText("Add area", { exact: true }).click();
  await page.getByLabel("Area name").fill("Private area");
  await page.getByText("Save area").click();
  await expect(page.getByLabel("Rename Private area")).toBeVisible();
  const session = page.waitForResponse(r => r.url().endsWith("/api/session"));
  await page.reload();
  await session;
  await expect(page.getByText(/Name your first box/)).toBeVisible();
  expect(requests).toEqual([]);
});

test("mobile favorites, loan, expiry, capacity and quantity", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Favorite box" }).click();
  await page.getByText("View contents").click();
  await page.getByText("Edit box", { exact: true }).click();
  await page.getByLabel(/Box capacity/).fill("12");
  await page.getByText("Save changes", { exact: true }).click();
  await expect(page.getByText("10 / 12 units")).toBeVisible();
  await page.getByLabel("Increase quantity").click();
  await expect(page.getByText("11 / 12 units")).toBeVisible();
  await page.getByLabel("Favorite item").click();
  await expect(page.getByLabel("Favorite item")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Actions for/ }).click();
  await page.getByRole("button", { name: "Lend", exact: true }).click();
  await expect(page.getByLabel("On loan")).toBeChecked();
  await page.getByLabel("Borrower").fill("Mina");
  await page.getByLabel(/Return date/).fill("2020-01-01");
  await page.getByLabel(/Expiration date/).fill("2020-01-02");
  await page.getByText("Save item").click();
  await expect(page.getByText("10 / 12 units")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Favorites (2)")).toBeVisible();
  await page.getByRole("button", { name: "Reminders (2)" }).click();
  await expect(page.getByText(/Expired/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("reminders.png") });
  await page.getByText(/Mina.*Overdue/).click();
  await page.getByRole("button", { name: /^Actions for/ }).click();
  await page.getByText("Mark returned").click();
  await expect(page.getByText("11 / 12 units")).toBeVisible();
  await page.getByLabel("Decrease quantity").click();
  await expect(page.getByText("10 / 12 units")).toBeVisible();
});

test("recover a box, export and import into a clean device", async ({ page, browser, baseURL }, info) => {
  await page.getByText("View contents").click();
  await page.getByLabel("Delete box").click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
  await page.getByLabel("Open settings").click();
  await page.getByText("Recently removed (1)").click();
  await page.getByRole("button", { name: "Restore Tech Cables & Adapters" }).click();
  await expect(page.getByText("Recently removed (0)")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download backup", exact: true }).click();
  const path = info.outputPath("backup.json");
  await (await download).saveAs(path);
  const other = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  try {
    await other.goto("/");
    await other.getByLabel("Open settings").click();
    await other.getByLabel("Import backup").setInputFiles(path);
    await expect(other.getByText("Review backup")).toBeVisible();
    await other.getByText("Restore backup", { exact: true }).click();
    await expect(other.getByText("Review backup")).toHaveCount(0);
    await other.getByLabel("Close settings").click();
    await other.reload();
    await expect(other.getByText("1 of 19", { exact: true })).toBeVisible();
    await expect(other.getByText("5 items", { exact: true })).toBeVisible();
  } finally { await other.close(); }
});

test("empty album guide, skip, replay and About on mobile", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("Give your box a home")).toBeVisible();
  await page.screenshot({ path: info.outputPath("welcome.png") });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Find it again in seconds")).toBeVisible();
  await page.getByText("Back", { exact: true }).click();
  await page.getByText("Skip guide").click();
  await page.reload();
  await expect(page.getByText("Start your album")).toBeVisible();
  await page.getByLabel("Open settings").click();
  await page.getByText("About Baks", { exact: true }).click();
  await expect(page.getByText("Version 0.9.0")).toBeVisible();
  await page.getByText("Getting started & help", { exact: true }).click();
  await page.getByText("Where is my inventory saved?").click();
  await expect(page.getByText(/Anyone using the same profile/)).toBeVisible();
  await page.getByRole("button", { name: "Replay guide" }).last().click();
  const dialog = page.getByRole("dialog", { name: "Baks guide" });
  await dialog.getByText("Next", { exact: true }).click();
  await dialog.getByText("Next", { exact: true }).click();
  await expect(dialog.getByText("Keep a copy you control")).toBeVisible();
  await dialog.getByText("Done", { exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByLabel("Close settings").click();
  await page.getByRole("main").getByRole("link", { name: "Add box" }).click();
  await expect(page.getByRole("heading", { name: "New box" })).toBeVisible();
});
