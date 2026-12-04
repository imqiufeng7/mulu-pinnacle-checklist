// 瀏覽器封鎖 localStorage（例如隱私模式、沙箱 iframe）時，面板仍要能使用
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { openPage, closeBrowser } from "./helpers.mjs";

after(closeBrowser);

test("localStorage 被封鎖時仍能顯示預設清單並切換模式、分頁與勾選", async () => {
  const { page, context, errors } = await openPage({ blockStorage: true });
  assert.ok(await page.locator(".tab-btn").count() >= 6);
  assert.ok(await page.locator(".task-row").count() > 0);
  await page.getByRole("button", { name: "回程再檢查" }).click();
  assert.equal(await page.evaluate(() => mode), "return");
  await page.locator(".tab-btn", { hasText: "總表" }).click();
  await page.locator(".sum-sub-row").first().locator(".check input").nth(1).click();
  assert.equal(await page.locator("#lbl-return-frac").textContent(), "1/" + await page.evaluate(() => trip.items.length));
  assert.deepEqual(errors.map(e => e.message), []);
  await context.close();
});

test("記住的模式與分頁在重新整理後仍保留", async () => {
  const { page, context, errors } = await openPage();
  await page.getByRole("button", { name: "回程再檢查" }).click();
  await page.locator(".tab-btn", { hasText: "Day 3" }).click();
  await page.reload();
  assert.equal(await page.evaluate(() => mode), "return");
  assert.equal(await page.evaluate(() => activeTab), "day3");
  assert.deepEqual(errors, []);
  await context.close();
});

test("localStorage 無法寫入時會提醒一次，匯入仍能成功套用", async () => {
  const { page, context, errors } = await openPage();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await page.locator(".task-row input[type=checkbox]").first().click();
  await page.locator(".toast.toast-error", { hasText: "無法寫入" }).waitFor();
  const exported = await page.evaluate(() => { const p = JSON.parse(JSON.stringify({ trip, checks, mode: "return" })); p.trip.pretrip[0].name = "已匯入"; return JSON.stringify(p); });
  await page.getByRole("button", { name: "匯入備份" }).click();
  await page.locator(".modal-textarea").fill(exported);
  await page.locator("#modal-confirm-btn").click();
  assert.equal(await page.evaluate(() => trip.pretrip[0].name), "已匯入");
  assert.equal(await page.evaluate(() => mode), "return");
  assert.deepEqual(errors, []);
  await context.close();
});
