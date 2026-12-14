# 珍珠鴿 02 · Night Market

![Blender Cycles](Boba-02.jpg)

遊戲《特殊刑事鴿！羅東元的逆襲》的虛構夜市道具。頂上的珍奶杯是可換的遊戲彈匣。原紙雕版保留在上層資料夾。

[按這裡看有聲預覽](Boba-02.mp4)

## Claude 接手說明

從 jackywu945/paper-shooter 的 art/boba-bird 分支讀取 art/boba-bird/blender/。在這個目錄用 python -m http.server 8000 啟動靜態伺服器，再開啟 http://localhost:8000/demo.html 試按「發射珍珠」和「換珍奶」。需連網載入 Three.js r160。這是獨立展示，尚未更動遊戲主程式、計分或連線同步。

- Boba-02.blend 使用 Blender 4.3.2，含完整可編輯場景與 Cycles 燈光。時間軸 1 至 46 格、每秒 30 格，預設停在滿杯。
- Boba-02.glb 包含 BobaBird02、CupEmpty、CupFull，合計 28,476 個三角面。Refill 動畫長 1.5 秒。GLB 保留 PBR 材質，簡化細分與程序紋理，預覽請使用環境照明。
- pearl.js 匯出 bobaFX。參考 demo.html 傳入 THREE、場景及 GLTFLoader 的載入結果。使用者首次點擊時呼叫 unlock()。每幀以秒為單位呼叫 update(dt)。pop() 播放一顆珍珠與 Pop.wav，refill() 播放換杯動畫與 Refill.wav。換杯期間兩者均回傳 false，結束後可再次觸發。移除展示時呼叫 dispose()。
- 動畫在 GLB 內，聲音和飛行珍珠由 JS 處理。整合時請一起保留兩個 WAV 檔。