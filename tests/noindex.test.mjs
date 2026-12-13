// 2026-12-13 個人用打包面板不要被 Google 收錄：網頁要掛「請勿收錄」標記，但功能照常
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../" + (process.env.NOINDEX_FILE || "index.html"), import.meta.url), "utf8");

test("2026-12-13 個人用面板不要被 Google 收錄：<head> 裡有 noindex", () => {
  const head = html.split(/<\/head>/i)[0];
  assert.ok(/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(head), "應該要有 <meta name=robots content=noindex>");
});
