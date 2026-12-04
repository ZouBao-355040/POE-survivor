# 第一階段世界架構驗收 · v0.5.42

基準為 v0.5.41（3677cf1）。以遊戲每 20 ms 的模擬步進、實際入口及 Chromium 橫向觸控模擬驗證。下列比例皆為本作設計。

| 目錄 | 實戰入口與規則 | 測試及觀測 |
| --- | --- | --- |
| 14　比例、移動、攝影機 | `field-space.mjs`、`coast-layout.mjs`、`stepWorld`、`drawGreybox`。18 個戰鬥場地共用格網與圓形碰撞。小於 960 × 540 的軸將地圖置中並以空背景補足。平滑跟隨位於固定步進，與裝置繪製頻率無關。 | `world-architecture.test.mjs` 的「all 18 combat spaces」與「orthographic input」。1280×800／30 Hz、850×390／60 Hz、390×850／120 Hz 經 200 個模擬步，水平首秒 4 m，最終 (4, −6.32) m。三組箭矢都命中 8 m 處的目標，造成 7 點傷害。攝影機 20／50 Hz 一致。排序及腳底以下畫面邊界見 `coast-layout.test.mjs`。 |
| 15　拓樸、探索及獎勵 | `beginExploration`、`openExplorationChest`、`pickFieldEntry` 與遊戲的「打開探索寶箱」。沿用 85×65、六次轉折、五格寬路徑。三處死巷各放置一個固定箱。所有區域用同一地形查詢決定碰撞、牆、可達探索格。 | 「every authored chapter landmark」及「three preplaced Coast dead ends」實走、開箱、撿取，合計 2 顆點金石及 1 顆富豪石；重開同箱無效。允許八方向走的格網最短路至競技場，4 m/s 下估算為 42.085 秒。入口、支線、傳送點、首領及通關另經全章 16 圖回歸，完成 8 個任務、2 點額外天賦。 |
| 16　戰鬥圈與繪圖剔除 | `partitionEnemies` 在實際戰鬥查詢前分級，`stepWorld` 保留未完成的敵方施法並在喚醒時順延。活躍圈 2400×1350，候選畫面 1160×740。延用十群與 30% 升級，升級群魔法／稀有暫定 80%／20%。 | `coast-layout.test` 的屏外投射、連鎖、分裂、經驗及掉落；`combat-event-integration.test` 的延後中毒死亡；`world-architecture.test` 的稀有光環使同群移動 0.100→0.115 m、喚醒中的施法倒數；`phase-one-view.test` 檢查地板、牆、文字、實體及四類飛行物／技能候選界線。`browser-field-acceptance.mjs` 固定配置、真實 Canvas、850×390 觸控模擬、50 步。64→1024 隻時，64 隻進戰鬥迴圈、960 隻休眠，兩次都繪出 32 隻、942 次世界繪圖呼叫（不含一次清底）。 |
| 17　小地圖、中央地圖與觸控 | `greybox-view.mjs` 由已探索地形描繪實際牆界；未開探索箱、傳送點、玩家、王與界外方向提示獨立於世界剔除。`map-settings.mjs` 與 `play.mjs` 維持暫停及 input 即時更新。 | `phase-one-view.test` 分別比對底色、牆線、地標及中央 zoom；測試 JSON 損壞與儲存權限錯誤。既有 `browser-smoke.mjs` 驗重載及恢復 10／55／90／100%。`browser-field-acceptance` 先觀測實際生命低於最大值，再開選單調整牆線並推進 4 秒，生命、魔力和模擬時間不變；關閉後恢復。`browser-multitouch` 驗左指持續移動、右指切圖與八鍵施放耗魔。 |

本地候選 v0.5.42 的 14–17 項均已通過。兩個 Node 入口各通過 333/333、零略過。來源與正式打包的桌面／觸控瀏覽器完整命令各自結束碼為 0。兩次均觀測到受傷 55/57，開選單時為 56/57、魔力 47/47、模擬時間 00:04。

## 接續時的差異審查

先在本機保存全部未提交及未追蹤程式，再與 3677cf1 比對。初稿已有共用場地、固定支線寶箱與攝影機邊界。後續未提交差異將地形細化成真正可碰撞的格網、統一戰鬥分級、凍結未完成施法，並加入界外 Boss 方向、視覺界線與專項測試。這些項目經重新跑測採用。中斷期間把教學測例內西拉克的 X 改為 17，會避開原本的遠距離情況；已恢復整個測例到基準原文。序章對外保留完整怪物名單，休眠戳記在戰鬥查詢前分流；剛跨過階段門檻的西拉克只結算一次，深眠期間不推進攻擊。第二階段的詞綴、數值轉換、事件及亂數模組均沿用基準。

## 重跑與範圍

使用 `node --test`、`node --test engine/*.test.mjs`、`node scripts/check-entry-dom.mjs --field`、`--town`、`node scripts/check-exploration-campaign.mjs`。建包指令為 `node scripts/build-browser-release.mjs`。在根目錄開本機 HTTP 伺服器，分別執行 `node scripts/browser-smoke.mjs --source` 與 `node scripts/browser-smoke.mjs`。瀏覽器驗證包含 v0.5.39 城鎮存檔遷移、角色成長、直接掉落及場地回程。

效能數據是模擬數量與繪圖呼叫計數。未量測實體手機的 GPU、幀率、耗電或溫度。隨機地圖生成、完整怪物詞綴庫及正式美術留待其他階段。
