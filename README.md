# 軟體貓戰隊 - 支持 OCF 留言板

軟體貓戰隊是 [開放文化基金會 OCF](https://ocf.tw/) 的支持留言活動。目前留言送出就直接公開（`apps-script/Code.gs` 的 `AUTO_APPROVE = true`），看到垃圾留言再撤下；要恢復先審後公開，把它改成 `false` 再重新部署。

> 這是 `game-mode` 分支：照片掛上作戰牆後，先玩三題「大哉問」連打小遊戲、看結果，再播放大戰動畫。`main` 分支仍是「累積 50 則已核准留言才解鎖大戰動畫」的版本。

## 三題大哉問小遊戲（`js/game.js`）

照片掛上作戰牆後自動開始，也可以按「略過小遊戲」回到作戰牆。

1. 開場畫面：「準備開戰...」「點擊開始進行」「瘋狂點就對了」，按「開始」。
2. 每題畫面左邊是剛剛選的角色大圖，右邊是題目、倒數 6 秒和進度條。用滑鼠連點畫面（手機用手指點，點哪裡都算）一下 +3%，進度條從左邊往右邊推進，右邊是比較好的答案（越點越好）；不點就停在左邊。鍵盤使用者可以把焦點放在中間的「點！」按鈕，用 Enter 或空白鍵連按。
3. 三題：
   - 網路言論應該……（被管制 → 不受管制）
   - 軟體都應該要……（不開源 → 開源）
   - 政府資料都要……（不開放 → 開放）
4. 結果：全黑畫面，直接列出三題結果，每題用和遊戲畫面一樣的進度條（左邊起點、右邊好的答案，條內顯示右邊答案的百分比），接著字幕一行一行浮出「這是你想像中的世界嗎？」「和大家想像中的未來一樣嗎？」「請支持 OCF 讓更多討論發生」，最後出現「看軟體貓大戰怪獸」與「捐款支持」（連到 https://neti.cc/0waZmWj ）按鈕。
5. 大戰動畫不再需要集滿 50 則才能看，改成「留言並玩完小遊戲」才解鎖（記在這個瀏覽器的 localStorage：`ocf-catwall-posted-cat`、`ocf-catwall-game-done`）。作戰牆按鈕有三種狀態：還沒留言時鎖住，顯示「留言並完成小遊戲後解鎖大戰動畫」；留過言但略過小遊戲時，顯示「玩小遊戲解鎖大戰動畫」，按下重玩小遊戲；玩到結果畫面後，變成「播放大戰動畫」。作戰牆只顯示「已有 N 位夥伴加入戰隊」，不再有 50 張的目標和進度條。

**選封閉怪獸時**：作戰牆、打字機旁、自拍、拍立得和遊戲裡都看不到怪獸的真面目，一律以黑色迷霧加上一堆問號表現（`js/art.js` 的 `mysteryHTML`）。遊戲每題和大家一樣從 0 開始往右推，但每點 2 下才推動 1%（`BOSS_PRESSES`）。

**大家的統計**：每場遊戲結束時，網站把三題的數字送到 Apps Script，寫進試算表的 `game` 工作表（只有遊戲編號、時間、角色和三個數字，沒有任何個資，也不需要審核）。結果頁每條進度條上會多一條白線「大家 x%」，下方顯示「已有 N 人玩過」。

- 封閉怪獸的紀錄會存下來，但不算進平均（怪獸推得特別慢，算進去會讓平均失真）。
- 防灌票：同一場遊戲（`play_id`）6 小時內只收一次、全站每分鐘最多 120 場、數值只收 0–100 的整數。
- 平均值存在 Apps Script 的 Script Properties，不用每次讀整張表。手動刪掉 `game` 工作表裡的資料後，執行一次 `recomputeGameStats()` 重新計算。
- 示範模式與 Claude 預覽頁不會送出，顯示的是標註「示範數據」的假平均。

題目、兩端選項、結果描述、秒數與每下增加的百分比都在 `js/game.js` 開頭的 `QUESTIONS`、`DURATION`、`STEP`。遊戲結果只留在畫面上，沒有送到試算表。

## 檔案結構

```
ocf-softwarecat-wall/
├── index.html              網站入口（靜態網站，可直接放上任何主機）
├── css/style.css           全部樣式
├── js/config.js            ★ 上線設定（Apps Script 端點、原型控制開關）
├── js/art.js               角色資料、自拍道具清單；首頁怪獸、城市、打字機、相機的 SVG 產生器
├── js/moderation.js        禁止網址與髒話的規則（前後端共用）
├── js/app.js               選角、打字機、拍立得、作戰牆、對話框
├── js/battle.js            大戰動畫（GSAP Timeline）
├── js/game.js              三題大哉問連打小遊戲與結果畫面
├── apps-script/Code.gs     Google Apps Script 後端
├── assets/
│   ├── characters/*.webp   五位角色原圖（取自募款主視覺 PSD，透明背景）
│   ├── cards/*.webp        六張角色卡圖（五位成員＋封閉怪獸，1114×1412 原圖縮為寬 600）
│   ├── cutouts/*.webp      五位成員＋封閉怪獸的去背卡圖（tools/cutout-cards.py 產生）
│   ├── boss/*.webp         大戰用的封閉怪獸：拆掉裝甲的身體＋三塊鎖頭裝甲（tools/boss-locks.py 產生）
│   ├── props/*.webp        自拍道具（tools/make-props.py 繪製：肉、拖鞋、核心運動寶典、教堂與市集、海底纜線、USB、Forkmosa 水壺）、future-star.webp（未來之星，開源隊長的裝備與大絕招）；star.webp 是 PSD 裡原本的星星，已不再使用
│   ├── selfies/*.webp      五位角色的固定自拍圖（網站已改用下方的動態構圖，保留給社群分享用）
│   ├── monster.svg         首頁橫幅的封閉怪獸（大戰動畫改用角色卡 06）
│   ├── favicon.png / icon-180.png  分頁與手機主畫面圖示（開源隊長的臉）
│   ├── index.html          場景 SVG 的預覽頁（tools/export-assets.js 產生）
│   └── typewriter.svg / camera.svg / city.svg
├── source/cards/*.webp     六張角色卡原圖（1114×1412），去背工具的輸入
├── .nojekyll               讓 GitHub Pages 直接提供檔案，不經過 Jekyll
└── tools/                  素材產生工具（網站執行時用不到）
    ├── export-psd.py       從 PSD 匯出角色原圖、自拍照與未來之星
    ├── export-assets.js    匯出怪獸等場景 SVG
    ├── cutout-cards.py     角色卡去背：python3 tools/cutout-cards.py source/cards
    ├── boss-locks.py       拆出封閉怪獸的鎖頭裝甲（需要 opencv-python）
    ├── make-props.py       繪製自拍道具
    ├── captain-card.py     把未來之星放進開源隊長角色卡的拳頭裡（輸出 assets/cards/captain.webp，先跑 make-props.py）
    ├── captain-held.py     開源隊長握著未來之星的去背圖（輸出 assets/cutouts/captain-star.webp；打字機旁、自拍、拍立得、小遊戲用，大戰動畫仍用空拳版）
    ├── test-moderation.js  髒話與網址規則測試
    ├── sync-gs.js          把規則同步進 Code.gs
    └── build-single.js     打包成單一 HTML（Claude 預覽用，輸出到 dist/）
```

## 品牌規範

配色與字體依照《開放文化基金會品牌識別規範》（https://ocf.tw/mediakit/ ），所有色碼集中在 `css/style.css` 開頭的 `:root`。

| 用途 | 品牌色 | 色碼 |
|---|---|---|
| 主色：主要按鈕、首頁主視覺、作戰牆外框 | OCF 紫 | `#6450DC` |
| 頁面底色、線條 | OCF 深藍 | `#0F1923` |
| 作戰牆底、標籤、強調字 | OCF 淺藍 | `#D7DCF0` |
| 卡片、拍立得、對話框 | 白 | `#FFFFFF` |
| 進度條、焦點框（資訊性用途） | OCF 青 | `#0091DA` |
| 進度條、錯誤訊息、審核中標籤（資訊性用途） | OCF 洋紅 | `#CE0058` |

- 依規範，OCF 青與洋紅只用在資訊性元素，不用作背景或標誌色。介面層次用 OCF 紫疊在深藍上的不同透明度做出來。
- 字體：昭源黑體 Chiron Hei HK 搭配 Roboto Slab（標題）與 Roboto（內文），從 Google Fonts 載入。大標題用 Light，按鈕與標籤用 Medium（規範的替代字體組合）。
- 輔助圖形：首頁用「呼應」（堆疊底線）與「未完」（爬升底線），作戰牆用「按鍵」（鍵帽圖樣，OCF 紫 20%）。
- 網站沒有自行重繪 OCF 標誌。若要放上標誌，請使用官方檔案，並遵守規範的留白與底色規則。
- 角色制服色、怪獸、拍立得背景屬於插畫，保留原本的顏色。

## 角色素材來源

五位角色一律使用「2026年尾募款主視覺-電腦版募款頁背景.psd」裡的原始圖案，沒有重繪或修改。PSD 更新後重新匯出：

```bash
python3 tools/export-psd.py ~/Downloads/2026年尾募款主視覺-電腦版募款頁背景.psd
```

需要 ImageMagick 與 Pillow。數位安全貓的盾牌和開源隊長的星星在 PSD 裡各有一層獨立線稿，匯出時會合併。PSD 是網頁橫幅尺寸，角色原圖高度約 320–790 px，因此網站不會把角色放大超過原始解析度太多。若要做更大的宣傳物，請向設計師索取高解析度原檔。

## 選角卡（格鬥遊戲風格）

首頁有六張角色卡，圖片在 `assets/cards/`，每張圖本身已含編號與放射光背景。

- 前五張是可選的戰隊成員：圖上疊斜切名牌與 RPG 風格的五項能力值（HP 生命、MP 魔力、ATK 攻擊、DEF 防禦、SPD 速度），滑過或聚焦時亮起選取框並出現「選我！」。能力值在 `js/art.js` 的 `STATS`。
- 第六張是封閉怪獸，標成最終魔王，不能點選。卡面只放一個大問號（真面目留到大戰動畫揭曉），能力值顯示「???」。

選角卡、自拍動畫和印出來的拍立得照片、打字機旁的角色和大戰動畫都用新的角色卡圖（除了選角卡，其他都用去背版）；只有首頁橫幅的戰隊合照維持 PSD 原圖。

大戰動畫的封閉怪獸也用角色卡 06：身上三塊鎖頭裝甲拆成獨立圖層，人權鍵盤手丟出一串字母鍵帽打中後裝甲會掉下來；最後開源隊長丟出未來之星（`assets/props/future-star.webp`，比照首頁橫幅那顆七彩星星重畫的完整五角星）當大絕招。換了魔王卡圖就依序重跑 `tools/cutout-cards.py` 和 `tools/boss-locks.py`（需要 opencv-python），再把印出的裝甲位置填進 `js/battle.js` 的 `LOCKS`。

自拍動畫（鏡頭推近、甩頭、眼神閃光）用的是去背後的角色卡圖，臉和眼睛的位置寫在 `js/art.js` 每位角色的 `cut` 欄位。換了卡圖就重新去背：

```bash
python3 tools/cutout-cards.py source/cards
```

去背靠角色外圍的黑色線框擋住背景；數位安全貓的盾牌是深青色框，所以門檻另外放寬（`DARK_BY_ID`）。要換卡圖時，把新圖放進 `assets/cards/` 並沿用檔名即可。

## 每張自拍都略有不同

作戰牆上的拍立得不是固定圖片，而是用 CSS 把「背景＋去背角色卡圖＋道具＋貼紙」疊起來。以留言 `id` 當亂數種子決定：

- 構圖：臉在畫面中的位置、大小（約佔 40–60%）、傾斜角度
- 背景：同色系漸層方向與深淺，加上網點、放射光或星點
- 濾鏡：原色、暖色、冷色、底片暗角、高飽和
- 0–2 張小貼紙（星芒、愛心、OCF 徽章），不會擋到臉和道具
- 拍立得相框顏色、自拍動畫的甩頭方向

同一則留言在任何裝置上看起來都一樣。訪客可以另外選一個自拍道具，舉在鏡頭前。角色不會左右翻轉，避免制服上的 OCF 字樣變成反的。

## 角色設定

| 角色 | PSD 圖層 | 制服色 | 裝備 | 胸章字 | 任務 |
|---|---|---|---|---|---|
| 網路自由貓 | 宣導者 | 藍 | 自由宣言擴大機、寫字板 | 自 | 讓網路言論自由不受監控 |
| 數位安全貓 | 圖層 83（灰貓） | 粉紅 | 數位防禦盾、鍵盤 | 安 | 守住資訊安全、保護個人隱私 |
| 開源隊長 | 支持者 | 紅 | 未來之星、墨鏡 | 源 | 讓技術自由開放，能被使用、研究和改進 |
| 人權鍵盤手 | 新群組（章魚） | 綠 | 數位人權鍵盤 | 鍵 | 守護數位人權，保障民眾權利 |
| 國際連線貓 | 連動者 | 橘 | 小地球 | 際 | 讓臺灣與世界交換經驗，讓我們做的事情在全球發光 |
| 封閉怪獸 | （角色卡 06，不露臉） | 深紫 | ？？？ | ？ | 我的任務是……這是秘密！ |

除了顏色，每位角色還有各自的裝備與造型可以辨識；作戰牆的每張拍立得也會顯示胸章字。

## Google Sheets 欄位說明

工作表名稱：`messages`

| 欄位 | 內容 | 誰填 |
|---|---|---|
| `id` | 隨機 UUID | 系統 |
| `created_at` | 投稿時間（ISO 8601，UTC） | 系統 |
| `cat_id` | `freedom`／`security`／`captain`／`keyboard`／`global` | 系統 |
| `message` | 支持留言，最多 120 字 | 訪客 |
| `display_name` | 顯示名稱，最多 24 字；匿名時留空 | 訪客 |
| `anonymous` | `TRUE`／`FALSE` | 訪客 |
| `status` | `pending`（預設）／`approved`／`rejected` | **管理者** |
| `approved_at` | 改成 approved 時自動填入 | 系統（onEdit） |
| `prop_id` | 自拍道具：`meat`／`slippers`／`kernel-book`／`cathedral-book`／`cable`／`usb`／`forkmosa-bottle`，空白代表不加 | 訪客 |

已經建好試算表的話，在 Apps Script 編輯器再執行一次 `setup()`，第 9 欄會補上 `prop_id` 標題，原有資料不受影響。

審核方式：直接在試算表改 `status`。`AUTO_APPROVE = true` 時新留言一進來就是 `approved`，看到垃圾或廣告就改成 `rejected` 撤下；`AUTO_APPROVE = false` 時新留言是 `pending`，改成 `approved` 才公開。欄位有下拉選單與顏色標示。改完後公開作戰牆最多 60 秒內更新。

公開網頁只會拿到 `id`、`created_at`、`cat_id`、`message`、`display_name`、`prop_id`（匿名時一律是「匿名夥伴」）。`status`、`approved_at`、`anonymous` 原值與任何其他欄位都不會傳回前臺。系統本身不收集 email 或 IP。

## Apps Script 設定步驟

1. 建立一份新的 Google 試算表（建議放在 OCF 的共用雲端硬碟）。
2. 選單「擴充功能 → Apps Script」，把 `apps-script/Code.gs` 全部貼上，儲存。
3. 在編輯器上方選擇函式 `setup`，按「執行」。第一次會要求授權，用 OCF 管理帳號同意。完成後試算表會出現 `messages` 工作表與欄位。
4. 「部署 → 新增部署作業」，類型選「網頁應用程式」：
   - 執行身分：**我**
   - 誰可以存取：**所有人**
5. 複製部署後的網址（結尾是 `/exec`），貼到 `js/config.js` 的 `ENDPOINT`。
6. 之後修改 Code.gs，要用「管理部署作業 → 編輯 → 版本：新版本」重新部署，網址不變。

## 禁止網址與髒話

留言和顯示名稱都不能包含網址或髒話。前端送出前會先擋下並說明原因（訪客寫的內容會保留），Apps Script 收到時也會用同一套規則再檢查一次，所以有人繞過網頁直接呼叫 API 也寫不進試算表。

- **網址**：`http://`、`https://`、`www.`、常見網域結尾（`.com`、`.tw`、`.io` 等，含 email）、「點com」「dot com」寫法與常見短網址。`3.14`、`v1.2`、`Node.js` 不會被誤判。
- **髒話**：臺灣常見中文髒話、注音簡寫與英文髒話。比對前會去掉空白與標點，並把全形轉半形，所以「白 癡」「f.u.c.k」「ｆｕｃｋ」也擋得到。
- **避免誤擋**：「幹部、能幹、骨幹、樹幹、幹嘛」、「三小時」、「媽媽的」、「低能耗」、「廢物利用」、「體操」、英文的 scunthorpe 都能正常送出。

字詞清單在 `js/moderation.js`。修改後：

```bash
node tools/test-moderation.js   # 59 句測試：正常句子不能被擋、違規句子要被擋
node tools/sync-gs.js           # 把同一份規則複製進 apps-script/Code.gs
```

再把 `Code.gs` 貼回 Apps Script，用「管理部署作業 → 新版本」重新部署。

自動檢查擋不住所有情況（例如諧音、新的網路用語、人身攻擊但沒用髒話），所以 `AUTO_APPROVE = true` 時要定期看一下試算表，把不適合的留言改成 `rejected`。

## 網頁安全設定（放上 GitHub 前已完成）

- **沒有秘密資料**：程式碼裡沒有 API 金鑰、密碼或 token。Apps Script 網址可以公開，所有檢查都在伺服器端。
- **內容安全政策（CSP）**：`index.html` 用 `<meta>` 限制只能載入本站檔案、Google Fonts、cdnjs 的 GSAP，以及 Google Apps Script 留言端點（`script.google.com`、`script.googleusercontent.com`），並禁止外掛物件與表單送往其他網站。若之後要加新的外部資源，記得同步修改這一行。
- **GSAP 完整性驗證（SRI）**：GSAP 3.12.5 加上 `integrity` 雜湊，CDN 上的檔案若被竄改，瀏覽器會拒絕執行。升級 GSAP 時要一併更新雜湊（cdnjs 頁面上可以直接複製）。
- **原型測試控制已關閉**：正式網站不顯示；需要測試時在網址後加 `?proto=1`。Claude 預覽版（`dist/`）預設打開，方便展示。
- **`.gitignore`**：排除 `.DS_Store`、`.claude/`、`*.psd`、`dist/` 等不需要公開的檔案。

上線前仍請確認：

- [ ] OCF 同意公開角色原圖與畫像（repo 公開後任何人都能下載 `assets/`）。
- [ ] 設定 Apps Script 端點後，實際送出一則留言，確認 CSP 沒有擋到 Google 的回應。
- [ ] 若在意訪客 IP 經過 Google Fonts，可改成自行託管字型。

## 安全與防垃圾留言

- 所有新留言一律寫入 `pending`，只有 `approved` 會公開、計入 50 人進度。
- 前臺沒有任何 API 金鑰或試算表權限；寫入權限只存在 Apps Script 部署者身上。
- 使用者輸入全部以 `textContent` 純文字顯示，不會被當成 HTML。
- 公式注入：以 `=`、`+`、`-`、`@`、Tab（含全形）開頭的內容，寫入前加上單引號，欄位格式也設為純文字。
- `LockService` 確保多人同時投稿不互相覆蓋。
- 隱藏 honeypot 欄位、前端 60 秒冷卻、送出中鎖定按鈕、同內容 10 分鐘內不重複收、全站每分鐘最多 30 則。
- 字數限制前後端都檢查（以 Unicode 字元計，emoji 算 1 字）。

## 尚未設定的端點或憑證

- [x] `js/config.js` → `ENDPOINT`：已填入 Apps Script Web App 網址（Claude 預覽版 `dist/` 仍固定用示範模式）
- [ ] 建立 Google 試算表、執行 `setup()`、部署 Web App（需要 OCF Google 帳號授權）
- [ ] 正式網域與靜態主機（GitHub Pages、Netlify、Cloudflare Pages 皆可，不需要伺服器）

不需要任何 API 金鑰。

## 部署成公開網站（GitHub Pages）

整個資料夾是純靜態網站，不需要建置步驟，也不需要伺服器。所有路徑都是相對路徑，放在 `https://<帳號>.github.io/<repo>/` 這種子路徑下也能正常運作。

1. 在 GitHub 建立一個 repo（例如 `ocf-softwarecat-wall`）。
2. 在這個資料夾裡推上去：

   ```bash
   git init -b main
   git add .
   git commit -m "軟體貓戰隊 OCF 支持留言板"
   git remote add origin https://github.com/<帳號>/<repo>.git
   git push -u origin main
   ```

3. repo 的 Settings → Pages → Build and deployment：Source 選「Deploy from a branch」，Branch 選 `main`、資料夾 `/ (root)`，按 Save。
4. 一兩分鐘後網址會出現在同一頁，格式是 `https://<帳號>.github.io/<repo>/`。
5. 要用自己的網域（例如 `catwall.ocf.tw`），在同一頁的 Custom domain 填入，並請管理 DNS 的人加一筆 CNAME 指向 `<帳號>.github.io`。

上線時：

- 正式網站的原型測試控制預設關閉；要展示 0／2／49／50 則的狀態，在網址後加 `?proto=1`。
- 還沒設定 `ENDPOINT` 前，網站以示範留言運作，訪客的留言只存在自己的瀏覽器，不會送到任何地方。
- 設定好 Apps Script 並填入 `ENDPOINT` 後，再 commit、push 一次即可。

Apps Script Web App 支援跨網域呼叫，網站用 `text/plain` 送 POST 以避開 CORS 預檢。

## 本機預覽

任何靜態伺服器都可以，例如：

```bash
npx serve .
```

網址加上 `?proto=1` 可以在正式設定下臨時打開原型測試控制。

## 示範模式

`ENDPOINT` 留空時：

- 作戰牆顯示內建示範留言（預設 2 則，原型控制可切 0／2／49／50／63）。
- 送出的留言只存在訪客自己的瀏覽器（localStorage），以「審核中」虛線框顯示。
- 原型控制可模擬投稿失敗、略過冷卻、清除本機留言。

## 動畫與無障礙

- 大戰動畫約 17.5 秒，GSAP Timeline 分成 `alarm`、`freedom`、`security`、`keyboard`、`global`、`finale`、`defeat`、`victory` 八個 label，只動 transform 與 opacity。
- 五位成員輪番上場：進場後馬上出招並留在場上，最後才是開源隊長。對白框由 `battle.js` 依說話者位置擺放，尾巴指向說話的角色。
- 開源隊長的大絕招會集氣：作戰牆上最新的 24 則已核准留言化成紙條飛進未來之星（純文字顯示），計數跳到已核准總數後丟向怪獸。
- 支援暫停、重播、關閉（含 Esc），沒有任何聲音。
- `prefers-reduced-motion` 或 GSAP 載入失敗時，改顯示四格靜態分鏡並直接顯示勝利畫面。
- 選角、拍立得列印、飄上牆只用原生 Web Animations API，沒有 GSAP 也能完整投稿。
- 打字音效預設關閉，需要使用者自己打開。
- 所有按鈕可用鍵盤操作；對話方塊使用原生 `<dialog>`，有明確關閉按鈕、Esc 與點背景關閉。
