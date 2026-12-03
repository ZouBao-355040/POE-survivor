# v0.5.41 第二階段實戰驗收

起點為 PR #2 的 `ad448d0`（v0.5.40）。熱修有 296 個 Node 測試、16 張探索地圖與公開雙指測試。[熱修 CI](https://github.com/ZouBao-355040/POE-survivor/actions/runs/47202011314) · [熱修部署](https://github.com/ZouBao-355040/POE-survivor/actions/runs/47202009465)

| 驗收項目 | 遊戲入口與遷移 | 可重現數值與測試 |
|---|---|---|
| 🟢 引擎模組化 | 主頁每 20 ms 傳入方向與技能欄給 `advancePlayableField`。開局、拾取、城鎮結算、區域、背包、裝備與任務操作由 `campaign-commands`、`inventory-commands` 及各引擎子系統執行。 | `campaign-commands.test` 從岸邊預置箱至城門，連升 1→3，+2 點、+24 最大生命，箱子只可開一次。`check-entry-dom --field/--town` 走實際頁面事件。 |
| 🟢 渲染隔離 | 灰盒繪圖、縮放、投影與 UI 攝影機在 `greybox-view.mjs`、`play.mjs`。引擎的戰鬥圈使用固定世界單位，狀態推進只接受模擬時間與命令。角色存檔使用外部注入的儲存介面。 | 深度凍結遊戲狀態，以兩組攝影機實際繪圖後逐值相同。`coast-layout.test` 檢查不同縮放、方向、畫面外命中及 20/50 Hz 跟隨。 |
| 🟢 統一詞綴 | `applyLoadout`、`compileAttack`、`stepWorld`、`trialBudget`、`ailmentStats` 接受職業、裝備、天賦、技能、輔助、地圖、藥劑、Buff、Debuff 與球來源。以來源取代／移除、技能區域來源、標籤、條件、優先權及有效期限處理重算。 | `modifiers.test` 驗 all/any/exclude、衝突與循環。`combat-event-integration.test` 驗水銀及動量首步 0.148 m，逐一失效。`phase-two-interactions.test` 驗地圖多兩群、群大小 ×1.5，下一區回到原值；卸下裝備後承傷 25→40。 |
| 🟢 統一數值 | `Character.snapshot → applyLoadout → rangerHooks → resolveAttackImpact`。點傷只經一次效用，轉傷保留類型歷史，increased/reduced 相加、more/less 相乘。命中、防禦、資源、異常各自按順序結算。 | `stat-unification.test` 驗七職業等級 1/2/99/100 及舊檔超限值，每級 +12 生命、+6 魔力、+2 命中；`ailment-field.test` 驗九種異常實際施加、免疫、下一刻扣血、凍結 3 秒、感電 50%、Sap 後攻擊 50→40。 |
| 🟢 通用轉換 | `resolveStats` 解析依賴、門檻、取整、上限及禁止；`convertDamage` 與 `damageTakenAs` 分別處理攻擊者轉化及防禦端轉移。保留來源逐一取整，回復及偷取遵守可用資源上限。 | `conversion-parity`、`resource-parity`、`skill-cost`、`reservation`、`passive-tree` 等測試涵蓋血魔法、異靈之體、心靈昇華、異能魔力、霸體；`phase-two-interactions` 以可配置路徑檢驗鋼鐵意志對實際虛空匕首傷害的比例。命中每 100 轉攻速、閃避每 10 轉暴擊在真正施放時計算，來源移除後復原。 |
| 🟢 戰鬥事件 | `rangerHooks` 與 `stepWorld` 提供施放、嘗試、擊中、暴擊、格擋、承傷、異常、擊殺、資源與球事件。來源、擁有者、目標、技能、時間、ID 與因果鏈供規則訂閱。 | `events.test`、`combat-event-integration`、`phase-two-interactions` 驗初始狂怒命中＋擊殺回 5 生命、1 顆球加 4% 攻速及到期。格擋不觸發幻影射手；連鎖兩次擊中同一施放根事件；砲塔擊殺歸屬圖騰且玩家不獲直接命中回復。不同技能後續命中不會改寫致死點燃的來源。 |
| 🟢 可重現亂數 | `?seed=1437` 指定新局，`gameRandom` 隔離 combat/area/loot/craft/vendor 五條流，城鎮存檔保留演算法、種子及各流狀態。離鎮前先存，再抽下一區。渲染不抽玩法亂數。 | `random-replay.test` 先造裝、產生 10 群，再輸入 500 個實戰 tick。讀檔重播與連續執行均 6 擊殺、31 金、1 件地面物品，詞綴與狀態相同。錯誤演算法／越界流會被拒絕，缺欄位舊檔可讀，換種子改變怪群。 |
| 🟢 跨系統驗證 | 實戰事件、轉化、暴擊、九種異常、球、攻速、偷取、補償、地圖休眠、掉落及拾取共用遊戲引擎。 | 狂怒把裝備物傷轉火、暴擊點燃、擊殺、得球、加速並偷取。40 物傷半數轉火，75% 火抗後承受 25，由盾／魔／血各付 5/8/12，4 秒後回 6 血及 2.5 魔。畫面外傳奇怪深眠 2 秒，中毒喚醒第一刻剩 0.6 生命，於原處掉落且只入帳一次。 |

## 規則與範圍

天賦資料取自 [GGG 的 3.30.0 匯出](https://github.com/grindinggear/skilltree-export/blob/3.30.0/data.json)。主線仍為遊俠，七職業測試驗證底層數值與舊檔。章節怪物門檻、資源回復速度、灰盒比例尺、戰鬥圈與首章裝備池沿用本作設計。角色的配裝與技能描述會標示尚未支援的天賦效果。

元素異常按減傷後的對應傷害與目標門檻計算。凍結基本時長上限 3 秒；易碎上限為 6 個百分點；點燃基礎每秒為合格火焰點傷的 90%。這些規則有公開資料，未逐條與原作伺服器比對。[凍結](https://www.poewiki.net/wiki/Freeze) · [易碎及 Secrets of Suffering](https://www.poewiki.net/wiki/Brittle) · [點燃](https://www.poewiki.net/wiki/Ignite)

替代異常用共同詞綴來源注入同一個實戰施放入口，首章未新增 Secrets of Suffering 裝備、掉落或天賦。資源保留與承受轉移也可經同一數值來源驗證，未新增光環或裝備系列。存檔為城鎮檢查點；重播測試自該檢查點再次套用相同命令。

## 回歸與重跑

1. 執行 `node --test`、`node --test engine/*.test.mjs`。兩個入口各通過 323/323，沒有略過。
2. 執行 `node scripts/check-entry-dom.mjs --field`、`node scripts/check-entry-dom.mjs --town` 及 `node scripts/check-exploration-campaign.mjs`。探索 16 張圖、回報 8 個任務、取得 2 額外天賦點。
3. 執行 `node scripts/build-browser-release.mjs`。在根目錄啟動 `python3 -m http.server 8123 --bind 127.0.0.1`，執行 `node scripts/browser-smoke.mjs`，另以 `--source` 驗證開發模組。預設種子為 1437；可用 `GAME_URL` 指定公開入口。
4. Chromium 涵蓋 1280×800 桌面與 850×390 觸控橫向、新角及舊城鎮存檔。雙指測試使用 CDP 真實觸控事件，按住移動時逐一按八個技能鍵並核對耗魔。桌面擊敗西拉克，確認黃金與原地可拾裝備、保留的預置輔助箱、進城連升至 3 級取得 2 點天賦，沒有獎勵選單。

## 舊分支與提交

`engine-stat-unification` #168 的失敗涉及風舞者、偷取、配裝、像素模組解析及瀏覽器逾時；`e5cf040` 的 #169 後來通過。自 PR #2 的最新主線逐塊移植角色與配裝計算，保留手機熱修、舊存檔及灰盒。分支里程碑依序為 `cec612e`、`dbec158`、`7473a8c`、`a08c23b`、`2037e12`、`2bffd7e` 與 `1bb8e8f`。
