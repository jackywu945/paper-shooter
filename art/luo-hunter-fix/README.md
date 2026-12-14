# 羅東元與女獵人模型修正版

兩個角色各有遊戲版 GLB、近拍版 GLB 和可編輯的 Blender 4.3.2 近拍場景。每份 GLB 都含完整骨架、動畫和貼圖。Blender 場景含鏡頭、燈光和材質，動作可在 Action Editor 切換。遊戲版沿用原始拓樸與單一網格 primitive。近拍版有獨立飾件材質，匯入時請讀取所有 primitives。

| 角色 | 遊戲版 | 近拍版 | Blender 場景 |
|---|---|---|---|
| 羅東元 | [luo-Game.glb](luo-Game.glb) · 24,000 三角面 | [luo-HD.glb](luo-HD.glb) · 99,232 三角面 | [luo-HD.blend](luo-HD.blend) |
| 女獵人 | [hunter-Game.glb](hunter-Game.glb) · 20,016 三角面 | [hunter-HD.glb](hunter-HD.glb) · 88,600 三角面 | [hunter-HD.blend](hunter-HD.blend) |

## 羅東元

以原版 `art/luo-3d/luo_dongyuan_3d.glb` 為基礎，保留既有腳部修正。

- 兩版都修整輪廓、跨 UV 接縫的法線及混合骨骼權重。待機首尾的右小腿與右腳旋轉原本相差約 0.84° 與 0.73°。在 `idle`、`ridle`、`walk`、`rwalk` 兩端各四個取樣點漸進校正，使首尾姿勢吻合。其餘七段保留原始動畫資料。
- HD 另做曲面細分、虹膜、瞳孔與眼神光，補上繁體「羅東元」姓名章、縫線和扣件。眼部隨 Head 骨骼運動。
- 保留 **54 根骨骼、11 段動作**。骨名、骨架階層和動作數量均未改。Blender 的 Action 名稱在下列每個 GLB 名稱後加上 `_LuoDongYuan`。

GLB 動作依原始順序排列

1. `walk`
2. `idle`
3. `slash`
4. `slash2`
5. `hit`
6. `death`
7. `rwalk`
8. `ridle`
9. `rdeath`
10. `raim`
11. `rfire`

## 女獵人

以 Tripo 綁定版 `huntress_tripo_rig.glb` 為基礎。

- 在 `run.001` 跑步時，左手和臉部會向外拉出細長三角形。原網格有 8 個頂點記錄（4 個空間位置，含 UV 接縫重複點）完全綁在 `neutral_bone`。將左手 6 筆改綁 `mixamorig:LeftHand`、臉部 2 筆改綁 `mixamorig:Head`，保留 `neutral_bone`。這是共用蒙皮修復，全部動作均套用，未改寫動畫曲線。
- 兩版均處理輪廓、法線接縫與關節混合權重。HD 另加曲面細分、眼部細節、分層羽飾、金屬鑲邊、綠松石髮飾、項鍊、肩飾及腰飾。
- 保留 **66 根骨骼、7 段動作**。骨名、骨架階層和動作數量均未改，骨數含 `neutral_bone`。

下表用 JSON 雙引號標示完整名稱，引號本身不屬於名稱。原始的英文長名稱已截短，第 6 段的 `both` 後保留一個半形空格。請勿依顯示文字自行補字或去掉空格。

| 序號 | GLB 動作名稱 | Blender Action |
|---|---|---|
| 1 | `"run.001"` | `"run.001_Armature"` |
| 2 | `"角色持長矛 往前刺擊.001"` | `"角色持長矛 往前刺擊.001_Armature"` |
| 3 | `"角色持長矛攻擊.001"` | `"角色持長矛攻擊.001_Armature"` |
| 4 | `"wait.001"` | `"wait.001_Armature"` |
| 5 | `"A heavily armored knight swinging a one-handed mace with the ri"` | `"A heavily armored knight swinging a one-handed mace with the ri"` |
| 6 | `"A young female warrior holds an invisible long spear with both "` | `"A young female warrior holds an invisible long spear with both "` |
| 7 | `"A heavily armored knight walking forward slowly and menacingly."` | `"A heavily armored knight walking forward slowly and menacingly."` |

## 單位、座標與身高

兩個角色均以綁定姿勢、套用場景節點縮放後的可見網格量測，包含鞋、頭髮與飾品，排除燈光和攝影機。動畫當下的高度會隨姿勢變動。

| 格式 | 單位 | 上方 | 臉部正前方 |
|---|---|---|---|
| GLB | 1 單位 = 1 公尺 | +Y | +Z |
| Blender | 公制，Unit Scale 1.0 | +Z | −Y |

| 角色 | Game 包圍盒高度 | HD 包圍盒高度 | 根節點 |
|---|---:|---:|---|
| 羅東元 | 1.7495 m | 1.7495 m | LuoDongYuan 已套用 1.75 倍縮放，勿重複縮放 |
| 女獵人 | 0.9752 m | 0.9869 m | Armature 維持原比例 1.0，HD 高度包括新增羽毛 |

女獵人沿用來源模型的近 1 公尺比例。接回遊戲時沿用角色既有的身高換算，勿直接當成 1.75 公尺。若要兩版眼睛等高，請共用相同倍率，避免按包含羽毛的高度個別正規化。

## 驗證與整合範圍

逐一比對兩版 GLB 的節點、骨骼、綁定和動畫清單。Blender 已確認兩個角色的骨骼名稱集合與來源一致。Three.js r160 逐段抽測每段 11 個時間點，共 396 次姿勢檢查。沒有在正式關卡驗證動作混合、碰撞、多人同步或效能。本資料夾只交付角色資產，未改動遊戲讀取的 `nm/luo3.json` 或遊戲程式。Blender 中的程序紋理與次表面散射依賴場景材質，GLB 呈現可能不同。

女獵人 Blender 檔的金屬度／粗糙度 PNG 已無損重新壓縮，解碼後 RGB 像素與原圖一致。已重新開檔確認 3 張內嵌貼圖、66 根骨骼與 7 段動作。
