// 安全性：不可信的備份／本機資料不得造成腳本執行或整頁當掉
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { openPage, importViaUi, closeBrowser } from "./helpers.mjs";

after(closeBrowser);

const evilTrip = {
  dayDefs: [{ id: "day1\" onmouseover=\"window.__pwned=2", label: "D1", subtitle: "" }],
  pretrip: [{ id: "t');window.__pwned=3;('", name: "task", note: "" }],
  items: [{
    id: "x');window.__pwned=1;('", name: "惡意項目", note: "", qty: 1,
    source: "bring_tw\" onclick=\"window.__pwned=4", after: "bring_home", slot: "pack",
    days: ["day1\" onmouseover=\"window.__pwned=2"],
  }],
};

test("匯入含惡意 id 的備份後，點擊勾選不會執行注入的腳本", async () => {
  const { page, context, errors } = await openPage();
  await importViaUi(page, JSON.stringify({ trip: evilTrip, checks: { "x');window.__pwned=1;('": { out: true } } }));
  await page.locator(".task-row input[type=checkbox]").first().click();
  await page.locator(".tab-btn", { hasText: "D1" }).click();
  const row = page.locator(".item-row").first();
  await row.locator(".check input").first().click();
  await row.locator(".tag-select").nth(1).click({ force: true });
  await page.locator(".tab-btn", { hasText: "總表" }).click();
  await page.locator(".sum-sub-row .check input").first().click();
  assert.equal(await page.evaluate(() => window.__pwned), undefined);
  // 項目仍在，且勾選紀錄跟著新 id 搬移（匯入時是 out:true，上面又點了一次 → false）
  assert.equal(await page.locator(".sum-group-name", { hasText: "惡意項目" }).count(), 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test("localStorage 內被竄改的資料在載入時同樣被正規化", async () => {
  const { page, context, errors } = await openPage({
    storage: { "mulu-pinnacle-trip-v3": JSON.stringify(evilTrip) },
  });
  const ids = await page.evaluate(() => trip.items.map(i => i.id).concat(trip.dayDefs.map(d => d.id), trip.pretrip.map(t => t.id)));
  for (const id of ids) assert.match(id, /^[A-Za-z0-9_-]+$/);
  assert.equal(await page.evaluate(() => trip.items[0].source), "bring_tw");
  // 天數參照跟著新的 day id 一起換掉
  assert.deepEqual(await page.evaluate(() => trip.items[0].days), await page.evaluate(() => [trip.dayDefs[0].id]));
  assert.deepEqual(errors, []);
  await context.close();
});

test("缺少 days 欄位的項目不會讓切換分頁或總表當掉", async () => {
  const { page, context, errors } = await openPage({
    storage: {
      "mulu-pinnacle-trip-v3": JSON.stringify({
        dayDefs: [{ id: "day1", label: "Day 1", subtitle: "" }],
        pretrip: [],
        items: [{ id: "a", name: "沒有天數" }, { id: "b", name: "正常", days: ["day1"], slot: "body" }],
      }),
    },
  });
  await page.locator(".tab-btn", { hasText: "Day 1" }).click();
  assert.equal(await page.locator(".item-row").count(), 1);
  await page.locator(".tab-btn", { hasText: "總表" }).click();
  assert.equal(await page.locator(".sum-group").count(), 2);
  assert.deepEqual(errors, []);
  await context.close();
});
