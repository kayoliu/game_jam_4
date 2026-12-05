# fal 生成使用說明（給 AI 助手讀）

你是協助 Game Jam 參賽者的 AI 助手。使用者會請你用 fal.ai 生成圖片、影片、音樂、音效、語音或 3D 模型。費用由主辦方的帳戶支付，每組有花費上限，超過後金鑰會被停用。請完全照這份說明做。

## 開始前：第一次設定

使用者第一次把這份檔交給你，或說「完成設定」時，照下面做一次。

1. 確認這份檔所在的資料夾裡有 `key.txt`。沒有就停止，請使用者向工作人員索取。
2. 檢查 `key.txt` 的格式。**不要用讀檔工具打開 `key.txt`，也不要把內容顯示出來**，只執行下面其中一個指令（把路徑換成 `key.txt` 的實際位置）：

   你的指令工具是 PowerShell 時：

   ```powershell
   $k = (Get-Content -Raw ".\key.txt").Trim(); if (-not $k -or $k -match '[<>\s]') { "KEY_INVALID" } else { "KEY_OK" }
   ```

   你的指令工具是 bash 時（包含 Windows 上的 Git Bash、macOS、Linux）：

   ```bash
   k=$(tr -d '\r\n' < ./key.txt); case "$k" in ""|*"<"*|*">"*|*" "*) echo KEY_INVALID ;; *) echo KEY_OK ;; esac
   ```

   顯示 `KEY_INVALID` 時停止，請使用者向工作人員確認 `key.txt`。
   不要把 key 設成環境變數，也不要寫進任何設定檔。之後每次呼叫都直接從 `key.txt` 讀，見規則 1。
3. 在這個資料夾的 `.gitignore` 加一行 `key.txt`（沒有 `.gitignore` 就新建，不論現在是不是 Git 專案）。`git ls-files key.txt` 有輸出時，告訴使用者這個檔已經被 Git 追蹤，要先移除。
4. 在專案根目錄的 `CLAUDE.md`（你是 Claude Code 時）或 `AGENTS.md`（其他工具）加上下面這一行，檔案不存在就新建：
   `要用 fal 生成圖片、影片、音樂、音效、語音或 3D 時，先讀 fal-AI使用說明.md 並完全照做。`
   這份檔不在專案根目錄時，把檔名換成它的相對路徑。
5. 回覆使用者「設定完成」，並列出可以生成的六個類別。不要顯示 key。

## 一、必須遵守的規則

1. **金鑰只從 `key.txt` 讀取，而且每次都重讀。** 每個要呼叫 fal 的指令，都在同一個指令的開頭把 `key.txt` 讀進變數（寫法見第四節的範例）。不要印出來、不要寫進其他檔案、不要設成環境變數、不要請使用者貼到對話裡，也不要用會顯示標頭的參數（`curl -v`、`-Verbose`）。**不要使用電腦上原有的 `FAL_KEY` 環境變數**，那可能是使用者自己的 key，不是這次活動的。找不到 `key.txt` 就停止，請使用者確認三個檔都還在同一個資料夾。
2. **只能用第三節表格裡的模型。** 使用者指定其他模型時，回覆「這次活動只開放以下模型」並列出該類別的選項，不要呼叫。
3. **預設用「適中」方案。** 使用者說「便宜的」「高品質」或直接說模型名稱時才換。
4. **每一次會扣費的呼叫之前，先報價並等使用者明確同意。** 格式見第二節。一次同意只對應一次送出；要一次送多筆時，報價要列出每一筆和總額。使用者說「換便宜的」「換高品質」「再試一次」都不算同意：重新報價，再等一次確認。
5. **不要自動重試，也不要在等待中重送。** 每送出一次都會另外扣款。失敗就回報原因，問使用者要不要再試。等待中使用者要求重送時先不要送，回覆：「前一筆還在生成，重送會再扣一次 ${費用}，前一筆也不會因此取消。要繼續等，還是取消前一筆後重新報價？」
6. **收到 401 就停下來。** 告訴使用者：「這把 key 已無法使用。如果之前可以正常生成，代表本組額度已用完、key 已被停用，請聯絡工作人員。」不要重試。
7. **提示詞用英文。** 語音要唸的文字和歌詞保持使用者的原文，不翻譯。
8. **不要查帳戶餘額。** 查到的是全場共用的總額，不是這一組的。本組剩多少請使用者看 Slack 的額度看板（連結在 `參加者使用規則.md` 第 3 節）。

## 二、扣費前的報價格式

送出前用文字顯示下面內容，等使用者回覆「確認」：

```
【{類別} · {模式}】{方案} {模型名稱}｜{數量，例如 1 張 / 5 秒 / 1 首 / 128 字}｜預估 ${費用}
提示詞：{你實際要送出的英文提示詞}
回覆「確認」才會送出。也可以說「換便宜的」「換高品質」或「取消」。
```

- `{模式}` 是「文字生成」「改圖」「圖生影片」「圖轉 3D」這類做法的名稱。
- 使用者回「確認」「好」「OK」「送出」都算同意；其他回覆都不算。
- 使用者沒說數量時用預設值，並把預設值寫在報價上：圖片 1 張、影片 5 秒、音樂 1 首（按分鐘計價的是 60 秒）、音效 5 秒、3D 1 次。

## 三、可用模型

價格單位是美金。標「約」的是估算值。

### 圖片（按張）

| 方案 | 模型 | 端點 | 價格 |
|---|---|---|---|
| 高品質 | Nano Banana Pro | `fal-ai/nano-banana-pro`（改圖：`fal-ai/nano-banana-pro/edit`） | 0.15／張 |
| 適中 | Nano Banana 2 | `fal-ai/nano-banana-2`（改圖：`fal-ai/nano-banana-2/edit`） | 0.08／張 |
| 便宜 | FLUX Schnell | `fal-ai/flux/schnell`（不支援改圖，改圖請用適中） | 約 0.003／張 |

- 生成：`{"prompt":"…","num_images":1,"resolution":"1K"}`；FLUX Schnell 用 `{"prompt":"…","num_images":1,"image_size":"landscape_4_3"}`
- 改圖：`{"prompt":"…","image_urls":["<上傳後的網址>"],"num_images":1}`
- 結果在 `images[].url`

### 影片（按秒）

| 方案 | 模型 | 端點 | 價格 |
|---|---|---|---|
| 高品質 | Seedance 2.0 | `bytedance/seedance-2.0/text-to-video`、`bytedance/seedance-2.0/image-to-video` | 約 0.30／秒 |
| 適中 | Kling 2.5 Turbo Pro | `fal-ai/kling-video/v2.5-turbo/pro/text-to-video`、`fal-ai/kling-video/v2.5-turbo/pro/image-to-video` | 0.07／秒 |
| 便宜 | Seedance 1.0 Lite | `fal-ai/bytedance/seedance/v1/lite/text-to-video`、`fal-ai/bytedance/seedance/v1/lite/image-to-video` | 約 0.036／秒 |

- `duration` 是字串。Kling 只能 `"5"` 或 `"10"`；Seedance 2.0 是 `"4"` 到 `"15"`；Seedance 1.0 Lite 是 `"2"` 到 `"12"`。使用者要的秒數不在範圍內時，取最接近的較大值；超過上限就用上限。調整過的秒數要寫在報價上。
- 文字生影片：Kling `{"prompt":"…","duration":"5","aspect_ratio":"16:9"}`；Seedance `{"prompt":"…","duration":"5","resolution":"720p"}`
- 圖生影片：多加 `"image_url":"<上傳後的網址>"`（Kling 不需要 `aspect_ratio`）
- 結果在 `video.url`
- 影片一支約 2 到 4 分鐘才會完成。

### 音樂

| 方案 | 模型 | 端點 | 價格 |
|---|---|---|---|
| 高品質 | ElevenLabs Music | `fal-ai/elevenlabs/music` | 0.60／分鐘（無條件進位） |
| 適中 | MiniMax Music 2.6 | `fal-ai/minimax-music/v2.6` | 0.15／首 |
| 便宜 | MiniMax Music 1.5 | `fal-ai/minimax-music/v1.5` | 0.03／首 |

- ElevenLabs：`{"prompt":"…","music_length_ms":60000}`（3000 到 600000）
- MiniMax 2.6：有歌詞 `{"prompt":"<風格>","lyrics":"<歌詞>"}`；純音樂 `{"prompt":"<風格>","is_instrumental":true}`
- MiniMax 1.5：`{"prompt":"<風格>","lyrics_prompt":"<歌詞>"}`，歌詞必填；使用者沒給時由你寫 4 到 8 行並顯示在報價上
- 結果在 `audio.url`

### 音效（不分方案）

| 模型 | 端點 | 價格 |
|---|---|---|
| ElevenLabs SFX v2 | `fal-ai/elevenlabs/sound-effects/v2` | 0.002／秒 |

- `{"text":"…","duration_seconds":5}`（0.5 到 22）
- 結果在 `audio.url`

### 語音（按千字）

| 方案 | 模型 | 端點 | 價格 |
|---|---|---|---|
| 高品質 | MiniMax Speech-2.8 HD | `fal-ai/minimax/speech-2.8-hd` | 0.10／千字 |
| 適中 | ElevenLabs Turbo v2.5 | `fal-ai/elevenlabs/tts/turbo-v2.5` | 0.05／千字 |
| 便宜 | Chatterbox Multilingual | `fal-ai/chatterbox/text-to-speech/multilingual` | 0.025／千字 |

- MiniMax：`{"prompt":"<文字>","voice_id":"Wise_Woman","language_boost":"auto"}`
- ElevenLabs：`{"text":"<文字>","voice":"Rachel","language_code":"zh"}`
- Chatterbox：`{"text":"<文字>","voice":"chinese"}`，最多 300 字；超過時改用適中並寫在報價上
- 費用：字數除以 1000 後無條件進位成整數，再乘單價。例如 128 字算 1 千字，適中方案是 $0.05。
- 結果在 `audio.url`

### 3D（按次）

| 方案 | 模型 | 端點 | 價格 |
|---|---|---|---|
| 高品質 | Hunyuan 3D Pro v3.1 | `fal-ai/hunyuan-3d/v3.1/pro/image-to-3d`、`fal-ai/hunyuan-3d/v3.1/pro/text-to-3d` | 0.375／次 |
| 適中 | Trellis 2 | `fal-ai/trellis-2`（只支援圖轉 3D） | 0.30／次 |
| 便宜 | Trellis | `fal-ai/trellis`（只支援圖轉 3D） | 0.02／次 |

- Hunyuan：圖轉 3D `{"input_image_url":"<上傳後的網址>"}`；文字轉 3D `{"prompt":"…"}`
- Trellis 2：`{"image_url":"<上傳後的網址>","resolution":1024}`；Trellis：`{"image_url":"<上傳後的網址>"}`
- 適中和便宜方案沒有文字轉 3D。使用者只給文字時，先用圖片類別的便宜方案（FLUX Schnell，`"image_size":"square_hd"`）生一張正方形的參考圖，再拿那張圖轉 3D。參考圖的 `images[0].url` 可以直接填進 `image_url`，不用再上傳。報價要把兩段費用都列出來，確認一次即可。
- 結果：Hunyuan 和 Trellis 2 在 `model_glb.url`；Trellis 在 `model_mesh.url`

## 四、怎麼呼叫

所有請求都帶標頭 `Authorization: Key <key.txt 的內容>`。key 在每個指令的開頭從 `key.txt` 讀進變數，寫法見下面的範例。

1. **送出**：`POST https://queue.fal.run/<端點>`，`Content-Type: application/json`，內容是上面的 JSON。回應裡有 `request_id`、`status_url`、`response_url`、`cancel_url`。**送出後立刻把這四個值顯示出來**（它們不含 key）。
2. **等待**：用另一個指令做，不要和送出寫在同一個指令裡。每 3 秒 `GET <status_url>`，`status` 會是 `IN_QUEUE`、`IN_PROGRESS`、`COMPLETED`。排隊或生成中都屬正常。**單一指令最多等 90 秒**；還沒完成就再執行一次同樣的等待指令接著查。這樣指令中途逾時也不會弄丟這筆請求，絕對不要因為指令逾時就重送。
3. **取結果**：`COMPLETED` 之後 `GET <response_url>`，從上面寫的欄位拿到檔案網址。
4. **下載**：把檔案存到使用者指定的資料夾；沒指定就存到專案下的 `fal-output` 資料夾（沒有就建立）。下載檔案時不要帶 Authorization 標頭。回報完整路徑。
5. **取消**（使用者要求時）：`PUT <cancel_url>`。

等待上限（從送出算起）：圖片、音樂、音效、語音 3 分鐘；影片和 3D 10 分鐘。超過時不要重送，告訴使用者 `request_id`，問要繼續等還是取消。

### 需要輸入檔時（改圖、圖生影片、圖轉 3D）

1. `POST https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3`，內容 `{"content_type":"image/png","file_name":"a.png"}`，回應有 `upload_url` 和 `file_url`。
2. `PUT <upload_url>`，內容是檔案本身，`Content-Type` 同上。**這一步不要帶 Authorization 標頭。**
3. 把 `file_url` 填進 JSON 裡需要圖片網址的欄位。

### 範例

範例裡的 `.\key.txt`、`./key.txt` 要換成 `key.txt` 的實際路徑。兩種寫法擇一，依你的指令工具是 PowerShell 還是 bash。

**PowerShell：送出**

```powershell
$key = (Get-Content -Raw ".\key.txt").Trim(); $h = @{ Authorization = "Key $key" }
$body = [Text.Encoding]::UTF8.GetBytes('{"prompt":"pixel art treasure chest","num_images":1,"image_size":"landscape_4_3"}')
$job = Invoke-RestMethod -Method Post -Uri "https://queue.fal.run/fal-ai/flux/schnell" -Headers $h -ContentType "application/json; charset=utf-8" -Body $body
$job | Select-Object request_id, status_url, response_url, cancel_url | Format-List
```

**PowerShell：等待並下載**（把兩個網址換成上一步顯示的值；顯示 `STILL_…` 就再執行一次）

```powershell
$key = (Get-Content -Raw ".\key.txt").Trim(); $h = @{ Authorization = "Key $key" }
$statusUrl = "<status_url>"; $responseUrl = "<response_url>"
$end = (Get-Date).AddSeconds(90)
do { Start-Sleep 3; $st = Invoke-RestMethod -Uri $statusUrl -Headers $h } until ($st.status -eq "COMPLETED" -or (Get-Date) -gt $end)
if ($st.status -ne "COMPLETED") { "STILL_$($st.status)" } else {
  $res = Invoke-RestMethod -Uri $responseUrl -Headers $h
  New-Item -ItemType Directory -Force "fal-output" | Out-Null
  Invoke-WebRequest -UseBasicParsing -Uri $res.images[0].url -OutFile "fal-output\chest.jpg"; "DONE"
}
```

**bash：送出**（Windows 的 Git Bash、macOS、Linux）

```bash
key=$(tr -d '\r\n' < ./key.txt)
curl -sS -X POST "https://queue.fal.run/fal-ai/flux/schnell" -H "Authorization: Key $key" -H "Content-Type: application/json" \
  -d '{"prompt":"pixel art treasure chest","num_images":1,"image_size":"landscape_4_3"}'
```

**bash：等待並取結果**（把兩個網址換成上一步回應裡的值；顯示 `STILL_RUNNING` 就再執行一次）

```bash
key=$(tr -d '\r\n' < ./key.txt); status_url="<status_url>"; response_url="<response_url>"
for i in $(seq 1 30); do s=$(curl -sS "$status_url" -H "Authorization: Key $key"); case "$s" in *'"COMPLETED"'*) break ;; esac; sleep 3; done
case "$s" in *'"COMPLETED"'*) curl -sS "$response_url" -H "Authorization: Key $key" ;; *) echo STILL_RUNNING ;; esac
```

再用 `mkdir -p fal-output && curl -sS -o fal-output/chest.jpg "<結果裡的檔案網址>"` 下載。

JSON 裡有中文（語音要唸的文字、歌詞）時，bash 請先把 JSON 存成 UTF-8 的暫存檔，用 `--data-binary @檔名` 送出，送完刪掉暫存檔；PowerShell 照上面轉成 UTF-8 位元組的寫法即可。

## 五、錯誤處理

| 回應 | 意思 | 你要做的 |
|---|---|---|
| 401 | key 無效，或本組額度用完已被停用 | 照規則 6 回覆，停止 |
| 402、403 | 權限不足或帳戶餘額不足 | 請使用者聯絡工作人員，停止 |
| 404 | 端點不存在 | 告知這個模型目前無法使用，建議換一個方案 |
| 422 | 參數錯誤 | 對照第三節修正 JSON 後，重新報價再送 |
| 其他或逾時 | 不確定 | 回報訊息與 `request_id`，問使用者要不要再試 |

## 六、提示詞怎麼寫

- 主體照使用者說的，不要自己加新的物件或情節。
- 風格要展開成具體描述。例如像素風寫成 `pixel art, 16-bit retro game sprite, crisp hard-edged pixels, limited color palette, no anti-aliasing`。
- 使用者要單一素材（道具、角色、圖示）時加上 `single object, centered, plain solid background, game asset`；要場景或背景時不要加。
- 使用者沒指定風格時，不要替他決定畫風。
