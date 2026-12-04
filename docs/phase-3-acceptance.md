# 第三階段驗收紀錄

起點 fc5586a，既有 333 項引擎測試全部通過。遊俠的公開入口與存檔流程保留。

## v0.5.43 驗收矩陣

五個新增的測試檔含 24 項案例。原 333 項測試檔與有效斷言自基準起沒有變動。此表的數值為預期值，對應測試以相等或明訂浮點誤差比對實際值。[規則來源與平衡界線](phase-3-combat-mechanics.md)

| 目錄 | 實作位置（engine/） | 通過的實戰與數值證據 |
|---|---|---|
| 02 角色 | character、player-loadout、equipment-bases、inventory-commands、passive-tree | stat-unification 的 all classes、live loadout 驗七職業 1→100 級生命 +1188、魔力 +594、命中 +198，0/101 直接建立報錯，舊高等進度自然成長封頂。campaign-character、passive-tree 驗起點；phase-three-core 的 town equip command 驗城鎮與戰場裝備一致。 |
| 03 攻擊 | combat、conversion、skill、hit、ranger、modifiers | phase-three-core 的 skill conversion 實測 77.5／65。hit 的 attack critical confirmation 與 spell ignores evasion、phase-two-interactions 的 Frenzy converts 與既有武器／點傷／標籤測例均通過。 |
| 04 防禦 | defence、dot、game-loop、elemental-ailments、player-loadout | phase-three-core 的 Divine Shield 對 100 點轉移後物理測得 13 實傷與 87 預防。defence、defence-gear 驗普通格擋歸零、側身格擋承受 65%、壓抑半傷、持續傷害不套用擊中防禦。 |
| 05 資源 | player-leech、recovery、resources、reservation、combat-recovery | phase-three-core 的 three resource pools、phase-three-utilities 的 F、phase-two-interactions 的 incoming conversion，加上 player-leech、combat-recovery、recovery 及特殊天賦回歸，驗證三資源分配、回復、充能、保留及付款失敗。 |
| 06 能量球 | charges、ranger、passive-effects、skill、projectile-catalog | phase-three-charges 的 A、replaced endurance effect、equipped charge-spending support。場上成功耗一顆狂怒球生命 50→53，無球時施放失敗，最後一顆自然到期回復 0。 |
| 07 狀態與主動技能 | buffs、status-effects、combat-utilities、ranger、game-loop、passive-effects | phase-three-status 的八個案例及 phase-three-utilities 四個案例。兩個近戰來源在 0／0.1／0.5 秒盛怒依序 3／3／6。15% 詛咒阻礙加 30% 詛咒緩速令每步 0.10→0.055 m，覆蓋 30% 強阻礙時為 0.04 m，詛咒到期回到 0.10 m。 |
| 08 異常 | ailment-trigger、ailment-spread、elemental-ailments、bleed、poison、ignite、game-loop | phase-three-ailments 的四例及 ailment-field、ailments、world-architecture 與第一階段分級回歸。擴散冰凍使鄰怪一擊傷害 10→0，免疫或到期回到 10。擴散者自身不變成新載體。 |

## A–F 跨系統實戰

| 案例 | 入口與測試名稱（縮寫） | 實測 |
|---|---|---|
| A 能量球 | rangerHooks.onImpact、onFire 和 Charges；A: equipped charge limits | 狂怒 1/3/5 顆時傷害 104/112/180，滿球攻速倍率 1.70；移除裝備降至 3 顆，1.12；到期傷害 100。 |
| B 增益 | 擊殺後 stepWorld；landed kill grants strongest Onslaught | 不同到期時間的猛攻與秘能波動使移動步長依序 0.28/0.24/0.20 m，施速 1.6/1.4/1.0。 |
| C 減益 | 雷雲脈動及雙向攻擊；Thundercloud blind、strongest exposure、hexes and marks | 命中 80→64、閃避 500→400，到期回復；元素曝曬使 100 冰傷依序打 118/110/100。 |
| D 異常 | 真實投射物命中及世界更新；D: a converted critical arrow | 100 物理轉火，暴擊 150，點燃 135/秒。鄰怪死亡一次，同一個根事件給 +1 暴擊球及 +3 生命。 |
| E 防禦與資源 | 敵人近身擊中及 80 個世界步；incoming conversion precedes resistance | 40 物理經 50% 轉火、75% 火抗後承受 25，分攤為護盾 5、魔力 8、生命 12。四秒補償生命 6、魔力 2.5。移除來源後承受 40。 |
| F 保留與技能 | 綁定主動技能、實際施放；F: a socket-command aura、browser-combat-mechanics | 100 魔力保留 25，76 魔技能失敗、5 魔技能成功、取消後回滿 100。橫向瀏覽器 221 魔力保留 56，可用 165，取消後回魔。 |

## 里程碑實測

| 項目 | 實戰實作 | 測例與實測 |
|---|---|---|
| 07 致盲 | ranger、game-loop、enemy-arrows、combat、status-effects、BuffPool | phase-three-status 的 Thundercloud blind。在命中 80、閃避 500 的場景，實際攻擊將致盲者命中降至 64，反向攻擊將其閃避降至 400。脈動失效後回到 80 與 500。 |
| 07 曝曬 | ranger、elemental-ailments、coast-layout | strongest exposure 以 100 點法術實際打出 118 冰、115 火。強曝曬到期後打出 110 冰，最後回到 100。既有元素之相交替命中斷言保留。 |

第一個本機里程碑的兩項新測試及既有天賦回歸合計 17/17。以下列出後續通過的目錄回歸與六組交互作用。

第二個本機里程碑，狀態、原天賦與既有戰鬥事件測試 25/25。具來源的擊殺效果在戰場移動步中依序產生 0.28、0.24、0.20 m；施速乘數 1.6、1.4、1，回魔量 0.65、0.65、0.5。威嚇使 100 攻擊變 110，法術仍為 100；癱瘓加阻礙使一個移動步從 0.10 降為 0.04 m。三層盛怒使 100 攻擊變 103。20 層護體使 100 擊中造成 80，六秒後回到 100。不同來源即使宣告相同效果 ID，仍分開到期。

## 06 能量球及構築 A

charges、ranger、game-loop、passive-effects。phase-three-charges 的 A 案例實際施放、擊中、換裝、消耗及到期：1／3／5 顆狂怒球造成 104／112／180 傷害；5 顆時攻速 1.70 倍；卸裝後限制降至 3 顆，攻速 1.12，到期傷害回到 100。另一測例驗 5 顆耐力球把 100 火焰擊中降為 80；替代基礎效果後承受 100，保留的球數為 5；1 顆最小球不能消耗。5 顆暴擊球使實際施放的暴擊率為基礎的 3.5 倍。兩項構築加既有球、戰鬥事件與裝備測試均通過。前一里程碑另跑全套 338/338。

## 05、07 保留、光環、詛咒、印記與竭盡

combat-utilities、reservation、ranger、game-loop、projectile-catalog 與 playable-field。phase-three-utilities 三個戰場案例均通過。F 保留 25/100，第二次嘗試合計 115 失敗，原保留仍為 25。76 魔技能無法施放，5 魔技能使 75→70，取消光環後可回滿 100。提升 50% 光環效果時，4 m 內的 100 攻擊打 115、6 m 外打 100。詛咒與印記共享預設一個上限，升為兩個可並存；印記移至新目標，兩者受傷回到 100 與 120。10 威力的戰吼有 8 秒冷卻、提供兩次 ×1.5 近戰擊中，弓箭不消耗。這四項是本作可購買的代表性灰盒技能，技能名稱、價格、範圍、效果量與次數屬本作設計。含原有商品／投射物與保留測試共 24/24。

## 02–05 角色、攻防、資源

phase-three-core 與兩組既有算序回歸 9/9。Character、equipment-bases、player-loadout 的半敏捷附加力量將 14 力量改為 30；禁用力量固有加成後最大生命為 50，移除來源回復 57；無視能力需求仍受等級門檻限制。combat 的技能轉換和裝備轉換同時生效，100 物理原傷的閃電、冰、火、額外混沌在抗性後合計 77.5，卸裝後 65。player-leech、LeechPool 在三種滿資源保留個別實例，每次上限 5%，受傷後 0.05 秒各回復其最大值的 0.1%。既有測試保留瞬間偷取、代理歸屬、總回復上限及特殊天賦。神聖之盾使用轉移後物理量與最終物理傷害的正差。100 轉移後物理經護甲、承受倍率、法壓及側身格擋後受 13、預防 87。第一、二階段的原斷言仍適用。[預防傷害與 GGG 開發者說明](https://www.poewiki.net/wiki/Prevented_damage)

## 08 異常與構築 D

ailment-trigger、ailment-spread、elemental-ailments、bleed、poison、ignite、ranger、game-loop。phase-three-ailments 與既有場上九異常測試 8/8。單支 100 物傷箭經轉火、暴擊，擊中為 150、點燃每秒 135；鄰近 3 生命敵人死於擴散，整段只出現一次擊中、一次死亡、同根事件、+1 暴擊球、+3 生命。距離 3 m 的敵人維持 500。死亡傳播保留原到期時間，免疫者無點燃。詞綴允許冰傷點燃時，100 冰的暴擊經 50% 冰抗扣 75，點燃經 75% 火抗在 0.02 秒扣 0.675。原有螢幕外、深眠、甦醒後死亡不重複掉落、九種異常、迴避及免疫測試保留。

腎上腺素與迷蹤加入後，phase-three-status 共 7/7。低血戰吼的 2 秒是本作代表來源；100 物理攻擊打 200、承受 50 物理打 45、0.02 秒移動 0.10 m，到期回到 100／50／0.08 m。重複獲得不延長腎上腺素。固定或凍結的敵人、拉弓中的射手佔據圓形身位；步行怪沿用原章節可讓行設計。0.05 秒接近固定敵人，迷蹤移動 0.20 m，到期後只移動 0.05 m 即接觸。地形牆仍阻擋。嘗試讓所有行走敵人堵路曾阻斷教學和章節，已依原有進度斷言修正；教學入口及 16 圖實走再度通過。

## 發布候選驗證

| 指令或入口 | v0.5.43 實測結果 |
|---|---|
| node --test | 357/357，失敗、略過、取消皆為 0。 |
| node --test engine/*.test.mjs | 357/357，原 333 項加 24 項第三階段案例。 |
| node scripts/check-entry-dom.mjs --field、--town | 真實入口擊敗西拉克、預置箱與首領直接掉落、拾取及丟棄、NPC 買賣、任務、傳送門保留地面物件均通過。 |
| node scripts/check-exploration-campaign.mjs | 16 張地圖全部通過；暮光海灘 61 秒、40 殺、44 次射擊，首領完成。 |
| node scripts/build-browser-release.mjs | 版本化入口指向 releases/v0.5.43/play.mjs，84 個引擎模組逐檔與來源一致。 |
| node scripts/browser-smoke.mjs --source、node scripts/browser-smoke.mjs | 桌面與 850×390 橫向觸控模擬、v0.5.39 舊存檔、背包、商店、任務、門、中央地圖、四滑桿與重載通過。持續移動時八個快捷鍵均完成施放與扣魔。兩入口在炙熱鹽沼實測最大魔力 221、保留 56、可用 165，取消後讀取 189/221。 |
| 手機戰鬥分級、暫停 | 50 步抽樣，64 隻活躍怪；增加 960 隻休眠怪後仍為 32 個繪製物件、942 次 Canvas 呼叫。鄰近可攻擊敵人時，設定選單暫停 4 秒。 |

本次未做實體手機測試。未逐件驗證所有 PoE 天賦、技能與傳奇專屬規則，逐幀伺服器取整亦未取得官方可重現資料。公開部署與 CI 的狀態可由同版 PR 及 GitHub Actions 查閱。
