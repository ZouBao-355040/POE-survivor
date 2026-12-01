# POE-survivor 永久開發規範

- 以 PoE 1 為玩法基準；保留繁體中文與手機橫向操作。
- 禁止新增以程式硬畫的角色、怪物、裝備或地圖美術。正式美術使用 assets/ 下的外部圖檔；既有程式圖僅作缺圖或載入失敗時的佔位。像素圖使用 nearest-neighbor（Canvas imageSmoothingEnabled=false、CSS image-rendering:pixelated）。美術不得改變碰撞、傷害或遊戲規則。
- 地圖逐步改為 PoE 區域拓樸：入口、出口、分岔、窄口、任務與傳送點；以探索和預先配置的怪群為主，不再以無限追怪或倒數補怪為核心。怪群依區域配置，清除後不無限重生。原作資料與本作設計數值須區分。
- 每次修改必須執行 `node --test engine/*.test.mjs`、相關探索與入口回歸及瀏覽器 smoke test；更新版本號與入口後執行 `node scripts/build-browser-release.mjs`，確認資源被打包及版本目錄可正常載入。測試或打包未執行、失敗時不得宣稱交付完成。
- 保留既有存檔相容性，避免無關改動；記錄改動、測試結果及未完成事項。外部素材須有合法使用授權。
