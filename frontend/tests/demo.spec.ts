import { readFile } from "node:fs/promises";

import { Page, expect, test } from "@playwright/test";

// The demo runs every screen without Firebase or the API, so these need no setup.

test.beforeEach(async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

async function recordCount(page: Page): Promise<number> {
  const status = page.getByText(/^\d+-\d+ of [1-9]\d*$/);
  await expect(status).toBeVisible();
  return Number((await status.textContent())!.split(" of ")[1]);
}

test("opens from the login page without an account", async ({ page }) => {
  await page.getByRole("button", { name: "Exit demo" }).click();
  await page.getByRole("button", { name: "Explore the demo" }).click();
  await expect(page.getByRole("heading", { name: "Where it goes" })).toBeVisible();
});

test("no page is wider than the screen", async ({ page }) => {
  for (const path of ["/dashboard", "/records", "/users"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Loading")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test("adds, edits and deletes a record", async ({ page }) => {
  await page.goto("/records");
  const before = await recordCount(page);

  await page.getByRole("button", { name: "Add record" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Amount").fill("42.50");
  await dialog.getByLabel("Category").fill("coffee  beans");
  await dialog.getByLabel("Category").press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => recordCount(page)).toBe(before + 1);

  await page.getByRole("button", { name: /^Edit Coffee Beans/ }).click();
  await expect(dialog.getByLabel("Amount")).toHaveValue("42.5");
  await dialog.getByLabel("Amount").fill("43.75");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("$43.75")).toBeVisible();

  await page.getByRole("button", { name: /^Delete Coffee Beans/ }).click();
  await dialog.getByRole("button", { name: "Delete record" }).click();
  await expect.poll(() => recordCount(page)).toBe(before);
});

test("filters are kept in the address and applied to the export", async ({ page }) => {
  await page.getByRole("link", { name: /^Rent/ }).click();
  await expect(page).toHaveURL(/type=expense&category=Rent/);
  await expect(page.getByLabel("Category")).toHaveValue("Rent");
  await expect.poll(() => recordCount(page)).toBeLessThanOrEqual(12);
  const count = await recordCount(page);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const lines = (await readFile(await (await download).path(), "utf-8")).split("\r\n");
  expect(lines).toHaveLength(count + 1);
  expect(lines.slice(1).every((line) => line.includes(",expense,Rent,"))).toBe(true);
});

test("each role sees only what it may do", async ({ page }) => {
  await page.goto("/records");
  const add = page.getByRole("button", { name: "Add record" });
  const edit = page.getByRole("button", { name: /^Edit / });
  const remove = page.getByRole("button", { name: /^Delete / });
  const users = page.getByRole("link", { name: "Users" });

  await expect(remove).not.toHaveCount(0);
  await expect(users).toBeVisible();

  await page.getByText("analyst", { exact: true }).click();
  await expect(edit).not.toHaveCount(0);
  await expect(remove).toHaveCount(0);
  await expect(users).toHaveCount(0);

  await page.getByText("viewer", { exact: true }).click();
  await expect(edit).toHaveCount(0);
  await expect(add).toHaveCount(0);
});
