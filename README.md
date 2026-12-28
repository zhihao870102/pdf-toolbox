# PDF 工具箱

在瀏覽器裡處理 PDF 的工具，所有處理都在使用者自己的裝置上完成，檔案不會上傳。

**網址：** https://zhihao870102.github.io/pdf-toolbox/

## 功能

| 分類 | 工具 |
|---|---|
| 檢視 | 檢視與編輯（搜尋、選字複製、螢光／底線／刪除線、手繪、方框、箭頭、塗白、文字、便利貼、圖片、改字） |
| 頁面 | 頁面整理（重排、旋轉、刪除、擷取）、合併、分割 |
| 加工 | 個資遮罩、加頁碼、浮水印、密碼保護（AES-256 加密／解除）、壓縮 |
| 轉換 | 文字辨識（掃描檔轉可搜尋）、轉 Word、轉圖片、圖片轉 PDF |

一個工具的結果可以按「在工作區開啟」，接著用別的工具處理。

## 檔案結構

```
index.html        版面
css/app.css       樣式
js/core.js        共用工具、程式庫載入、目前文件
js/view.js        中間頁面檢視、縮放、搜尋、縮圖列
js/edit.js        檢視與編輯
js/redact.js      個資遮罩（規則移植自桌面版 redact.py）
js/tools.js       其他工具
js/shell.js       工具清單、開檔、歡迎畫面、教學導覽
lib/              第三方程式庫（全部自帶，不依賴 CDN）
samples/          歡迎畫面的範例檔（內容皆為虛構）
```

## 更新方式

修改後推到 `main` 分支，GitHub Pages 會在一兩分鐘內自動更新。

## 使用的開源程式庫

- [pdf.js](https://github.com/mozilla/pdf.js)（Apache-2.0）：顯示頁面
- [pdf-lib](https://github.com/Hopding/pdf-lib)（MIT）：頁面整理、合併、分割、頁碼、浮水印
- [MuPDF.js](https://mupdf.com/)（AGPL-3.0）：遮罩、塗白、改字、標註、加解密、轉 Word 的文字擷取
- [Tesseract.js](https://github.com/naptha/tesseract.js)（Apache-2.0）與 chi_tra 語言資料：文字辨識。`lib/worker.min.js` 修正了語言物件初始化的問題
- [docx](https://github.com/dolanmiu/docx)（MIT）：產生 Word 檔
- [JSZip](https://github.com/Stuk/jszip)（MIT）、[SortableJS](https://github.com/SortableJS/Sortable)（MIT）
- [Noto Sans TC](https://fonts.google.com/noto/specimen/Noto+Sans+TC)（OFL-1.1）：嵌入新增的中文字

因為使用 MuPDF.js（AGPL-3.0），本專案的原始碼以 AGPL-3.0 公開。
