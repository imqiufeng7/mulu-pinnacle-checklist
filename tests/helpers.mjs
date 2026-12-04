// 測試共用工具：以 Playwright 開啟 index.html，並可在頁面腳本執行前預先寫入 localStorage
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const here = path.dirname(fileURLToPath(import.meta.url));
export const pageUrl = pathToFileURL(path.join(here, "..", "index.html")).href;

let browser;
export async function getBrowser() {
  if (!browser) browser = await chromium.launch();
  return browser;
}
export async function closeBrowser() {
  if (browser) await browser.close();
  browser = undefined;
}

/**
 * 開啟頁面。
 * @param {object} opts
 * @param {Record<string,string>} [opts.storage] 預先寫入的 localStorage 內容
 * @param {boolean} [opts.blockStorage] 模擬瀏覽器封鎖 localStorage（存取即丟出例外）
 */
export async function openPage(opts = {}) {
  const b = await getBrowser();
  const context = await b.newContext({ viewport: { width: 1000, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  page.on("dialog", (d) => { errors.push(new Error("unexpected dialog: " + d.message())); d.dismiss(); });
  await page.addInitScript(({ storage, blockStorage }) => {
    if (blockStorage) {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() { throw new DOMException("blocked", "SecurityError"); },
      });
      return;
    }
    if (storage && !sessionStorage.getItem("__seeded")) {
      localStorage.clear();
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
      sessionStorage.setItem("__seeded", "1");
    }
  }, { storage: opts.storage || null, blockStorage: !!opts.blockStorage });
  await page.goto(pageUrl);
  return { page, context, errors };
}

/** 透過頁面上的「匯入備份」流程貼上文字並按下匯入 */
export async function importViaUi(page, text) {
  await page.getByRole("button", { name: "匯入備份" }).click();
  await page.locator(".modal-textarea").fill(text);
  await page.locator("#modal-confirm-btn").click();
}
