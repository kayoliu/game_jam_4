# 3D 模型怎麼放進 3D 版（office/3d.html）

1. 把 `.glb` 丟進這個資料夾（`office/assets/models/`）。FBX / OBJ 先用 Blender 匯出成 glTF 2.0 (.glb)。
2. 把 `models.example.json` 複製一份改名成 `models.json`，只留你有的模型。
3. 重新整理頁面。沒列在 `models.json` 的、或載入失敗的，會自動留著原本的方塊版（失敗原因看瀏覽器 Console 的 `[models]`）。

> 要透過 dev server 開（`python -m http.server 5174 --directory office`），直接雙擊 html 會被瀏覽器擋。

## models.json 欄位

### `characters`：換角色
key 是 `player`、`boss`、`coworker`（三個同事共用），或同事個別的 `aming`、`mei`、`chen`（優先於 `coworker`）。

### `replace`：換掉場景裡所有同類家具
`plant`（盆栽）、`chair`（椅子）、`trash`（垃圾桶）。

### `props`：額外放道具
`x`、`y` 是 2D 版的像素座標（畫面 1376×768，跟 game.js 的 STATIONS / OBSTACLES 同一套）。
只是裝飾，不會擋路；要擋路得去 game.js 的 OBSTACLES 加。

### 每個項目都可以用的欄位
| 欄位 | 說明 |
|---|---|
| `file` | 檔名（相對這個資料夾），或完整網址 |
| `height` | 縮放到幾單位高。預設：角色 2.45、盆栽 1.9、椅子 1.6、垃圾桶 0.8、道具 1。1 單位 = 40 像素，一般人約 2.45 |
| `scale` | 直接指定倍率（有寫就不看 `height`） |
| `rot` | 朝向修正，單位是度。角色要**面向鏡頭**才對，模型背對鏡頭就填 `180` |
| `y` | 離地高度（例如放在桌上填 `1.0`） |
| `anims` | 角色動畫名稱對照（見下） |
| `animFiles` | 角色。另外的動畫檔（Mixamo FBX），`{ 狀態: 檔名 }`，例如 `{ "walk": "anims/walking.fbx" }`；骨架要是同一套 Mixamo（`mixamorig:*`） |
| `walkSpeed` / `runSpeed` | 角色。移動多快（單位/秒）時走路 / 跑步動畫用原速播，預設 3.5 / 5.5；腳看起來在滑就調整它。主角走路 5.75、跑步 8.5（`game3d.js` 的 `TUNE.walkSpeed` / `runSpeed` ÷ 40） |

## 角色動畫
模型有內建動畫就會自動播。程式用動畫名稱裡的關鍵字（不分大小寫）找：

| 狀態 | 找名字含有 |
|---|---|
| `idle` 站著 | idle、stand |
| `walk` 走路 | walk（沒有就用 run） |
| `run` 跑步（按住 Shift） | run、sprint（沒有就用 walk） |
| `work` 打字／做事 | type、typing、work、punch、piano |
| `phone` 講電話（📞 電話站） | phone、call、talk（沒有就用 work） |
| `drink` 喝咖啡／喝水 | drink、yes、wave |
| `down` 同事崩潰 | death、die、sad、sit |

名字對不上就用 `anims` 指定，例如 `"anims": { "work": "Armature|Typing" }`。
沒有的狀態會退回 `idle`。完全沒動畫的模型也能用，只是不會擺手走路（還是會移動、轉向、發抖）。

## 模型建議
- 低面數（一個 1 萬面以內）、貼圖 1024px 以下，網頁才跑得動。
- 免費 CC0 素材：Kenney.nl、Quaternius、Poly Pizza。用 fal 生成 3D 時照專案根目錄 `fal-AI使用說明.md` 做。

## 動畫檔（`anims/`）

老闆使用 `office_boss.glb` 內建的站立與走路，另外從 Mixamo 匯入五段不含模型的 FBX：`boss_Looking_Around`（辦公室巡視）、`boss_Open_Door_Outwards`（出門預警）、`boss_Throw`（派工）、`boss_Pointing`（抓包）、`boss_Angry`（加碼或工作爆量）。來源主檔放在 `C:\3D\Character\辦公室老闆\Mixamo_20261205_v1\Animations\`；這裡只放遊戲用副本。
主角已經用 `models.json` 的 `animFiles` 接上這三個 Mixamo FBX：

| 檔案 | 狀態 | 什麼時候播 |
|---|---|---|
| `anims/walking.fbx` | `walk` | 平常移動 |
| `office_boy_anim.glb` 內建的 `Run` | `run` | 按住 Shift 跑步（手機：搖桿推到底） |
| `anims/piano_playing.fbx` | `work` | 在 💻 電腦寫程式（代替打字）。彈鋼琴是坐姿，你的椅子會滑到身體下面；印表機、交給老闆是站著 |
| `anims/phone_call.fbx` | `phone` | 在 📞 電話站接電話 |

載入時會自動：只留角色身上有的骨頭、把 Hips 換到角色的座標系（有的檔案多一層旋轉，不換會整個人躺平）、身高比例換算、水平固定在原地。
