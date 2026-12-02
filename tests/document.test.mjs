// 文件基本設定：直接開啟檔案也要以 UTF-8 解碼、標準模式渲染，手機上以裝置寬度排版
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { getBrowser, pageUrl, closeBrowser } from "./helpers.mjs";

const require = createRequire(import.meta.url);
const { devices } = require("playwright");

after(closeBrowser);

test("以 file:// 開啟時使用 UTF-8 與標準模式", async () => {
  const b = await getBrowser();
  const context = await b.newContext();
  const page = await context.newPage();
  await page.goto(pageUrl);
  assert.equal(await page.evaluate(() => document.characterSet), "UTF-8");
  assert.equal(await page.evaluate(() => document.compatMode), "CSS1Compat");
  assert.match(await page.locator("h1.title small").textContent(), /裝備打包管理面板/);
  await context.close();
});

test("手機上以裝置寬度排版，沒有橫向捲動", async () => {
  const b = await getBrowser();
  const context = await b.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  await page.goto(pageUrl);
  const { vw, sw } = await page.evaluate(() => ({ vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth }));
  assert.ok(vw <= 430, `viewport width ${vw}`);
  assert.ok(sw <= vw + 1, `scrollWidth ${sw} > ${vw}`);
  await context.close();
});
