// 匯入備份：格式不符時不得改動既有資料，且不得誤報成功
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { openPage, importViaUi, closeBrowser } from "./helpers.mjs";

after(closeBrowser);

async function snapshot(page) {
  return page.evaluate(() => ({ trip: JSON.stringify(trip), checks: JSON.stringify(checks), mode }));
}

for (const bad of ["{}", "[]", "\"hello\"", "123", JSON.stringify({ checks: { shoes: { out: true } } }), JSON.stringify({ trip: { items: "x", dayDefs: [] } })]) {
  test(`格式不符的備份（${bad.slice(0, 30)}）不會覆蓋資料並顯示錯誤`, async () => {
    const { page, context, errors } = await openPage();
    await page.locator(".task-row input[type=checkbox]").first().click();
    const before = await snapshot(page);
    await importViaUi(page, bad);
    await page.locator(".toast.toast-error").waitFor();
    assert.deepEqual(await snapshot(page), before);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test("匯出再匯入可完整還原，且不合法的 mode 會退回預設值", async () => {
  const { page, context, errors } = await openPage();
  await page.locator(".task-row input[type=checkbox]").first().click();
  const before = await snapshot(page);
  const exported = await page.evaluate(() => JSON.stringify({ trip, checks, mode }));
  await importViaUi(page, exported);
  await page.locator(".toast:not(.toast-error)").waitFor();
  assert.deepEqual(await snapshot(page), before);

  const payload = JSON.parse(exported);
  payload.mode = "<img src=x>";
  await importViaUi(page, JSON.stringify(payload));
  assert.equal(await page.evaluate(() => mode), "outbound");
  assert.deepEqual(errors, []);
  await context.close();
});
