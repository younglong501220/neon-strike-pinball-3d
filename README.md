# NEON STRIKE 3D 霓虹彈珠傳說

原創 3D 霓虹彈珠台，由 3D-006 美式復古街機（NEON STRIKE ★ 3D Pinball）改版而來，原本的倉庫 `3d-pinball` 保留不動。

線上試玩：https://younglong501220.github.io/neon-strike-pinball-3d/

## 操作
- 左擋板：A 或 ←（同時控制左上小擋板）
- 右擋板：D 或 →
- 發射：按住 S、↓ 或空白鍵蓄力，放開發射
- 暫停：P 或 Esc

## 第一張檯面：霓虹都市
- 左右兩條立體坡道，連續打中有連擊加倍
- 頂端 N-E-O-N 四條通道：全亮後獎勵倍數 +1、中央磁鐵待命
- 打倒右側三個標靶 → 中央鎖球洞亮起；鎖滿 3 顆 → 三球齊發（多球），坡道與環形軌道變成大獎，連拿 3 次大獎亮起超級大獎
- 左出口回彈、發球後 8 秒救球

## 技術
React + Vite + TypeScript，three.js 畫面、cannon-es 物理。檯面資料在 `src/game/tables/`，物理在 `src/game/sim/`，規則在 `src/game/rules/`，畫面在 `src/game/render/`。
