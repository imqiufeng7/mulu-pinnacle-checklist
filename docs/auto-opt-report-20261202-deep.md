# 自動優化報告（深度審查）— mulu-pinnacle-checklist

- 日期：2026-12-02
- 分支：`auto-opt/20261202-deep-mulu-hardening`（基底：`main` @ d01e9d2）
- 挑選理由：依序檢查 12 個儲存庫的 `auto-opt/*` 遠端分支，前 9 個已有待審分支，本儲存庫是第一個沒有的。

## 1. 模組地圖（階段 A）

整個儲存庫只有 2 個檔案（未含本次新增）：

| 檔案 / 區段 | 行數 | 用途 |
|---|---|---|
| `README.md` | 10 | 功能說明 |
| `index.html` 第 1–11 行 | 11（兩行為內嵌 base64 字型，約 53KB） | `@font-face`：Bebas Sign、Field Mono |
| `index.html` 第 12–467 行 | ~455 | CSS：色彩 token（亮／暗）、版面、元件、RWD |
| `index.html` 第 469–520 行 | ~50 | HTML 骨架：標頭、進度環、路線圖、分頁容器、頁尾按鈕 |
| `index.html` 第 522–605 行 | ~85 | `DEFAULT_TRIP` 預設資料（4 天、6 項行前待辦、56 項裝備） |
| `index.html` 第 607–625 行 | ~20 | 載入／儲存（localStorage） |
| `index.html` 第 627–685 行 | ~60 | 工具函式、站內 modal、toast |
| `index.html` 第 687–800 行 | ~115 | 標籤常數、列渲染（itemRow / pretripRow） |
| `index.html` 第 802–920 行 | ~120 | 面板渲染（行前／單日／總表）、render、進度計算 |
| `index.html` 第 922–1127 行 | ~200 | 編輯動作（增刪改、排序、勾選）、重置、匯出／匯入 |

無建置流程、無相依套件、無既有測試、無 lint 設定。

## 2. 各模組審查紀錄（階段 B）

所有區段都逐行讀過（內嵌字型的 base64 內容除外，只確認是 woff2 data URI）。

### 載入／儲存 + 匯入匯出（嚴重度由高到低）
1. **高｜跨站腳本（XSS）**：`itemRow`、`pretripRow`、`renderTabs`、`renderDayPanel`、`summarySubRow` 都把 `item.id`／`d.id`／`t.id` 未跳脫地拼進 `onclick="...('${id}')"`；`item.source` 拼進 `class` 屬性。匯入一段 id 為 `x');window.__pwned=1;('` 的備份文字，點一下勾選就會執行任意腳本（已用 Playwright 實測重現，`window.__pwned === 1`）。備份文字常透過訊息互傳，屬實際可行的攻擊面。→ **已修**
2. **中｜匯入不是原子操作且誤報成功**：原 `importState` 在 `trip` 不合法時跳過、但仍覆蓋 `checks`／`mode` 並顯示「匯入成功」；貼上 `{}`、`[]` 也顯示成功。若 `trip` 缺 `pretrip`，`trip` 已被替換並寫入 localStorage，之後 render 例外被 try/catch 吃掉顯示「匯入失敗」，重新整理時啟動檢查又把它丟掉換成預設清單 → **使用者原本的資料遺失**。→ **已修**
3. **中｜項目缺 `days` 欄位整頁當掉**：啟動檢查只驗證頂層陣列，項目缺 `days` 時切到任何一天或總表就 `TypeError`。→ **已修**（隨 1 一併正規化）
4. **中｜localStorage 被封鎖時整頁空白**：`mode`／`activeTab` 的 `getItem` 與 `setMode` 的 `setItem` 沒有 try/catch（trip/checks 有），隱私模式或沙箱 iframe 下腳本在載入時就丟例外。匯入流程中的 `setItem` 失敗也會在資料已替換後才報「匯入失敗」。→ **已修**
5. **低｜任意 `mode` 值**：匯入的 `mode` 未驗證，非 outbound/return 時兩個按鈕都不亮、進度依 `ret` 計算。→ **已修**

### 總表
6. **中｜件數未加總數量**：README 寫「加總件數」，實際只算同名筆數（`entries.length`），忽略 `qty`：防水袋 ×2、水蛭襪 ×2、耳塞 ×2、垃圾袋 ×4、電解質 ×3、點心 ×3 在總表都不顯示件數。→ **已修**
7. **中｜孤兒項目無法再編輯**：取消所有天數或刪除某天後，項目不在任何分頁；刪除天數的確認文字承諾「仍可在總表找到並重新指定天數」，但總表沒有任何編輯控制。→ **已修**

### 文件骨架 / RWD
8. **中｜缺 doctype／viewport／charset**：檔案直接以 `<title>` 開頭 → quirks 模式（實測 `document.compatMode === "BackCompat"`）；手機寬度 980px（實測），`@media (max-width:520px)` 在手機上永遠不生效。缺 charset 屬防禦性問題（目前 Chromium 以 file:// 開啟時猜對 UTF-8）。→ **已修**
   - 註：程式註解提到「Artifacts 沙箱」，此檔原本可能是給會自動包外框的 Artifact 環境用；README 也說可直接開檔或 GitHub Pages，在後兩者確實需要這些標頭。

### 編輯動作 / 渲染（未修，列為建議）
9. **低｜a11y**：`.mode-switch` 標 `role="tablist"` 但子按鈕沒有 `role="tab"`／`aria-selected`；modal 沒有 `aria-labelledby`、未做焦點圈限與關閉後焦點還原；toast 沒有 `aria-live`；多數輸入框只有 placeholder 沒有 label。
10. **低｜`getItemCheck` 在渲染時寫入 `checks`**：讀取時建立空物件，不影響正確性，但會讓匯出內容含大量 `{out:false,ret:false}`。
11. **低｜效能**：每次輸入（onchange）都整頁 `innerHTML` 重繪；`itemRow` 內對每列重算 `contextIds`（O(n²)），以目前約 60 項不構成問題。
12. **低｜匯入失敗時貼上的文字會隨 modal 關閉而消失**，需重新貼上。
13. **資訊｜外部資料**：行程內容（RM15 押金、MDAC 規定、距離）未驗證，雲端沙箱也不適合查證；頁面本身已註明「以旅行社與國家公園最新公告為準」。

### 機密掃描
全檔搜尋 key/token/password/secret 類字串：無硬編碼金鑰。無網路請求、無第三方腳本。

## 3. 已做的修改（階段 C，共 6 個 commit）

| # | Commit | 檔案 | 理由 |
|---|---|---|---|
| 1 | 安全：正規化匯入與本機資料，修補備份匯入造成的跨站腳本 | `index.html`、`tests/helpers.mjs`、`tests/security.test.mjs`、`package.json`、`.gitignore` | 問題 1、3。新增 `normalizeTrip`／`normalizeChecks`：id 限 `[A-Za-z0-9_-]{1,64}`，不合法或重複時重新產生並搬移勾選；`source/after/slot` 限定選項；`days` 只保留存在的天數 |
| 2 | 修正：匯入備份改為先驗證再一次套用 | `index.html`、`tests/import.test.mjs` | 問題 2、5 |
| 3 | 修正：localStorage 被封鎖或寫入失敗時不再整頁空白 | `index.html`、`tests/storage.test.mjs` | 問題 4。`storageGet`／`storageSet` 包裝，寫入失敗提示一次 |
| 4 | 修正：總表件數改為加總「數量」欄位 | `index.html`、`tests/summary.test.mjs` | 問題 6。`parseQty` 取開頭數字，無法解析視為 1 |
| 5 | 修正：沒有天數的項目可在總表重新指定天數或刪除 | `index.html`、`tests/summary.test.mjs` | 問題 7 |
| 6 | 修正：補上 doctype、charset 與 viewport | `index.html`、`tests/document.test.mjs` | 問題 8 |

`package.json` 只新增 `npm test` 腳本與 `playwright` devDependency；沒有提交 `package-lock.json` 或 `node_modules`（已加入 `.gitignore`）。

## 4. 驗證（階段 D）

- 測試方式：Node 內建 `node:test` + Playwright（沙箱已預裝 1.63.0 與 Chromium），以 `file://` 開啟 `index.html` 實際點擊操作。
- 完整套件：`npm test` → **17 tests, 17 pass, 0 fail**（約 3.3 秒）。
- 專案沒有 lint／build 設定，無法執行；以 Playwright 的 `pageerror` 監聽確認每個測試過程都沒有 JS 例外。
- 手機（iPhone 13 模擬）截圖人工檢視：版面正常、無橫向捲動。

### 反向驗證（暫時把 `index.html` 換回修復前版本，跑該修復的測試）

| 修復 | 修復前 | 修復後 |
|---|---|---|
| 1 XSS／正規化（3 測試） | 3 fail（含 `window.__pwned` 被設定） | 3 pass |
| 2 匯入驗證（7 測試） | 7 fail | 7 pass |
| 3 localStorage（3 測試） | 2 fail、1 pass（「重新整理後保留模式與分頁」是回歸防護，原本就正確） | 3 pass |
| 4 數量加總（1 測試） | 1 fail | 1 pass |
| 5 孤兒項目（1 測試） | 1 fail | 1 pass |
| 6 文件骨架（2 測試） | 2 fail（BackCompat、viewport 980px） | 2 pass |

每次反向驗證後都還原修復版並重跑確認通過。

## 5. 會改變既有行為的地方（合併前請決定）

1. **總表件數意義改變**：從「同名筆數」改為「同名項目數量加總」。例如單一筆「防水袋 qty 2」現在顯示「× 2」；多筆同名時加總各自數量。
2. **匯入格式更嚴格**：沒有合法 `trip`（含 `items`、`dayDefs` 陣列）的備份一律拒絕，不再部分套用。合法備份若沒有 `checks` 欄位，勾選紀錄會被清空（原本保留舊勾選）。
3. **既有本機資料在載入時會被正規化**：不合法的 id 會被換掉（一般使用者透過介面產生的 id 都合法，不受影響）；指向不存在天數的 `days` 參照會被移除；未知的來源／去向／位置會改回預設值。
4. **localStorage 無法寫入時**會在載入時跳出一次紅色提示。
5. **手機版面**：加上 viewport 後，原本寫好但從未生效的 `max-width:520px` 樣式現在會套用，手機上的排版會和以前（縮小的桌面版）不同。

## 6. 建議但未動手

- 問題 9 的無障礙改善（tab 角色、modal 焦點管理、`aria-live`、輸入框 label）。
- 改用事件委派（`data-action` + `addEventListener`）取代字串拼接的 `onclick`，從架構上避免注入；本次以資料正規化防堵，改動較小。
- 匯出改為下載 `.json` 檔，降低複製貼上截斷風險。
- 若要在 GitHub Actions 跑測試，需要 CI 設定與安裝 Playwright 瀏覽器（依規定未修改 CI）。

## 7. 沒有審查到的範圍

- 內嵌字型 base64 內容未解碼檢查（只確認為 woff2 data URI）。
- 只在 Chromium 測試；Safari／Firefox（尤其 iOS Safari 的 localStorage 行為與 `color-mix()` 支援）未實測。
- GitHub Pages 實際部署狀態與回應標頭未驗證（沙箱限制外部網站）。
- 行程內容的事實正確性（費用、法規、距離）未查證。

## 8. 如何採用

1. 檢視分支：`git fetch origin auto-opt/20261202-deep-mulu-hardening && git log main..FETCH_HEAD`
2. 本機測試：`npm install`（會安裝 Playwright；首次需 `npx playwright install chromium`）後執行 `npm test`。
3. 6 個 commit 彼此獨立排序（後者依賴前者的程式位置），可整批合併，或對第 5 節不同意的項目以 `git revert` 個別撤回。
