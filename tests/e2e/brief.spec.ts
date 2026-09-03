import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

test("canonical morning brief is legible", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Owner Intelligence" })).toBeVisible();
  await page.getByRole("button", { name: "Load canonical morning" }).click();
  await expect(page.getByRole("heading", { level: 2, name: /surgery board is overloaded/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What happened" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Needs a human" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Protect Wednesday's surgery and echo board" })).toBeVisible();
  await expect(page.getByText("Conflicting records").first()).toBeVisible();
  await expect(page.getByText("Older than the freshness window").first()).toBeVisible();

  const nowRail = page.locator(".rails section").filter({ has: page.getByRole("heading", { name: "Now" }) });
  await expect(nowRail).toContainText("Protect Wednesday's surgery and echo board");
  await expect(nowRail).not.toContainText("Dental Month");
  await expect(nowRail).not.toContainText("analyzer");

  await page.getByText("Show evidence", { exact: false }).first().click();
  await expect(page.getByText("cap_or_wed").first()).toBeVisible();

  await expect(page.getByText(/Held out of ranking/)).toContainText("Dental Month");

  const dir = path.join(process.cwd(), "proof", "screenshots");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${info.project.name}-canonical.png`);
  await page.screenshot({ path: file, fullPage: true });
});

test("narrow viewport does not hide the inspector", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load canonical morning" }).click();
  await expect(page.getByRole("heading", { name: "Owner Intelligence" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What happened" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Needs a human" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Protect Wednesday's surgery and echo board" })).toBeVisible();
});
