// 總表：依名稱分組時要加總「數量」，且沒有天數的項目要能在總表重新指定天數
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { openPage, closeBrowser } from "./helpers.mjs";

after(closeBrowser);

function seed(items) {
  return {
    "mulu-pinnacle-trip-v3": JSON.stringify({
      dayDefs: [{ id: "day1", label: "Day 1", subtitle: "" }, { id: "day2", label: "Day 2", subtitle: "" }],
      pretrip: [],
      items,
    }),
  };
}
const base = { note: "", source: "bring_tw", after: "bring_home", slot: "pack", days: ["day1"] };

test("總表的件數以數量加總，而非只算筆數", async () => {
  const { page, context, errors } = await openPage({
    storage: seed([
      { ...base, id: "a", name: "防水袋", qty: 2 },
      { ...base, id: "b", name: "排汗襪", qty: 1 },
      { ...base, id: "c", name: "排汗襪", qty: "3" },
      { ...base, id: "d", name: "頭燈", qty: 1 },
      { ...base, id: "e", name: "雜物", qty: "一些" },
    ]),
  });
  await page.locator(".tab-btn", { hasText: "總表" }).click();
  const total = (name) => page.locator(".sum-group", { has: page.locator(".sum-group-name", { hasText: name }) }).locator(".sum-group-total");
  assert.equal((await total("防水袋").textContent()).trim(), "× 2");
  assert.equal((await total("排汗襪").textContent()).trim(), "× 4");
  assert.equal(await total("頭燈").count(), 0);
  assert.equal(await total("雜物").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("沒有任何天數的項目可在總表重新指定天數或刪除", async () => {
  const { page, context, errors } = await openPage({
    storage: seed([{ ...base, id: "orphan", name: "孤兒項目", qty: 1, days: [] }]),
  });
  await page.locator(".tab-btn", { hasText: "總表" }).click();
  const row = page.locator(".sum-group").first();
  await row.locator(".day-chip", { hasText: "Day 2" }).click();
  assert.deepEqual(await page.evaluate(() => trip.items[0].days), ["day2"]);
  await page.locator(".tab-btn", { hasText: "Day 2" }).first().click();
  assert.equal(await page.locator(".item-row").count(), 1);
  // 再把它變成孤兒，從總表刪除
  await page.locator(".item-row .day-chip", { hasText: "Day 2" }).click();
  await page.locator(".tab-btn", { hasText: "總表" }).click();
  await page.locator(".sum-sub-row .icon-btn[title='刪除項目']").click();
  await page.locator("#modal-confirm-btn").click();
  assert.equal(await page.evaluate(() => trip.items.length), 0);
  assert.deepEqual(errors, []);
  await context.close();
});
