# 珍珠鴿 / Boba Bird
《特殊刑事鴿！羅東元的逆襲》夜市紙雕風外觀提案。獨立素材，尚未掛入正式遊戲。

![預覽](preview.png)

## 給 Claude 的接手說明

只需複製 boba-bird.js。沿用 index.html 已有的 Three.js r160，載入此傳統 script 後呼叫 `const model = makeBobaBird(THREE);`，回傳獨立 THREE.Group，正前方為局部 -Z，上方為 +Y。無外部模型或貼圖。建立一次並重用。請在獨立分支調整展示位置，確認第一人稱視野，保留原版與連線行為。此檔只提供造型。

下載同資料夾的 preview.html 和 boba-bird.js 後，連網開啟 HTML 可拖曳旋轉、雙擊復位。