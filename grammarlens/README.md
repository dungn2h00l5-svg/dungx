# GrammarLens – kiểm tra chính tả & ngữ pháp, chạy ngoại tuyến

GrammarLens có **bộ máy kiểm tra riêng** (viết bằng JavaScript thuần, chạy ngay trong máy bạn) cho **tiếng Việt và tiếng Anh**. Không cần mạng, không cần tài khoản, không giới hạn số lần, văn bản **không rời khỏi máy**.

Có 2 cách dùng:

1. **Ứng dụng độc lập** (`app/`) – mở file `GrammarLens.html` bằng trình duyệt là dùng được, giống một trang soạn thảo: dán/gõ văn bản → lỗi được gạch chân → bấm để sửa.
2. **Tiện ích trình duyệt** (`extension/`) – gạch chân lỗi ngay khi bạn gõ trong mọi ô văn bản trên web (Gmail, Facebook, Google Forms, Canvas, LinkedIn…).

LanguageTool giờ chỉ là **tuỳ chọn** trong tiện ích (cho hơn 30 ngôn ngữ khác); mặc định không dùng.

![Ứng dụng GrammarLens](docs/screenshots/07-app.png)

## Bộ máy kiểm tra (`engine/`)

| Nhóm | Bắt được gì (ví dụ) |
|---|---|
| Chính tả tiếng Anh | Từ điển ~90.000 từ (Hunspell en_US, đã gồm các dạng số nhiều, chia động từ) + tần suất từ để xếp gợi ý: `recieve → receive`, `untill → until`, `alot → a lot`, `teh → the`, tên riêng viết thường `monday → Monday`. |
| Ngữ pháp tiếng Anh | Khoảng 50 quy tắc: chia động từ (`She go → goes`, `I has → have`, `They was → were`), `a/an`, số ít/số nhiều (`two cat → cats`, `every days → day`), thì hoàn thành/bị động (`have went → gone`, `was wrote → written`), `could of → could have`, danh từ không đếm được (`informations`, `an advice`), so sánh kép (`more better`), lỗi hay gặp của người Việt (`I am agree`, `There have many…`, `very like`, `Although… but…`), từ dễ nhầm (`your/you're`, `its/it's`, `their/there`, `then/than`, `for you help → your help`…). |
| Tiếng Việt | Kiểm tra từng âm tiết theo luật chính tả: dấu thanh sai với vần (`hõc → học`), đặt dấu sai chỗ, `c/k`, `g/gh`, `ng/ngh`, gõ Telex/VNI sót (`vieejt → việt`), từ hay nhầm (`sử lý → xử lý`, `giử gìn → giữ gìn`, `sẳn sàng → sẵn sàng`, `chia sẽ → chia sẻ`…), lặp từ, đoạn viết không dấu. |
| Chung | Khoảng trắng thừa, dấu câu dính chữ hoặc thừa cách, viết hoa đầu câu, lặp dấu câu. |
| Nhận diện ngôn ngữ | Tự nhận ra từng đoạn (thậm chí từng câu) là tiếng Việt hay tiếng Anh, nên văn bản trộn hai thứ tiếng vẫn kiểm tra đúng. |

Tốc độ: nạp từ điển ~0,15 giây một lần; kiểm tra 35.000 ký tự khoảng 70 ms.

## 1. Ứng dụng độc lập

**Cách mở:** tải `dist/grammarlens-app-2.0.0.zip` → giải nén → bấm đúp `GrammarLens/GrammarLens.html` (Chrome, Edge, Cốc Cốc, Firefox, Safari đều được). Không cần cài đặt, không cần mạng.

- Gạch chân màu: đỏ = chính tả, cam = ngữ pháp, xanh = văn phong. Bấm vào chữ bị gạch → thẻ gợi ý; hoặc bấm nút gợi ý trong danh sách bên phải.
- Sửa xong vẫn **Ctrl+Z** để hoàn tác. Nút “Áp dụng mọi gợi ý đầu tiên” sửa tất cả một lần.
- Lọc theo loại lỗi, **Bỏ qua**, **Từ điển cá nhân** (tên riêng, thuật ngữ như NEU, FDI…).
- Mở/tải file `.txt` (Ctrl+O / Ctrl+S, hoặc kéo-thả file vào ô soạn thảo), sao chép, đếm từ/câu/thời gian đọc.
- Tự lưu văn bản và từ điển trong trình duyệt (`localStorage`). Giao diện tiếng Việt/tiếng Anh, chế độ “Soát kỹ”, chọn ngôn ngữ thủ công.

## 2. Tiện ích trình duyệt

| Tính năng | Mô tả ngắn |
|---|---|
| Gạch chân khi gõ | Chạy trên ô văn bản thường (`textarea`) và trình soạn thảo phong phú (`contenteditable` – loại ô cho phép in đậm, chèn ảnh như Gmail). |
| Thẻ gợi ý | Bấm vào chữ bị gạch chân → lời giải thích + nút sửa. **Ctrl+Z** vẫn hoàn tác được. |
| Nút đếm lỗi | Nút tròn nhỏ ở góc ô văn bản: ✓ xanh = không lỗi, số = số lỗi. Bấm để xem **danh sách lỗi**. |
| Bảng điều khiển (popup) | Biểu tượng trên thanh công cụ (hoặc **Alt+Shift+G**): bật/tắt, tắt riêng trang hiện tại, ô **Kiểm tra nhanh**. |
| Menu chuột phải | Bôi đen đoạn văn → chuột phải → “Kiểm tra đoạn đã chọn bằng GrammarLens”. |
| Từ điển cá nhân, tắt quy tắc, tắt trang | Như bản 1.0. |
| Bộ máy kiểm tra (Cài đặt) | **GrammarLens tích hợp – ngoại tuyến (mặc định)** · LanguageTool miễn phí · LanguageTool Premium · Máy chủ LanguageTool riêng. Khi dùng LanguageTool, đoạn tiếng Việt và mọi lần mất mạng vẫn tự chuyển sang bộ máy tích hợp (nút tròn có viền nét đứt). |

Người đang dùng bản 1.0 với “máy chủ miễn phí” sẽ được **tự chuyển sang bộ máy tích hợp** khi cập nhật; ai đã tự chọn Premium/máy chủ riêng thì giữ nguyên.

| Thẻ gợi ý | Danh sách lỗi | Popup |
|---|---|---|
| ![Thẻ gợi ý](docs/screenshots/02-card.png) | ![Danh sách lỗi](docs/screenshots/03-panel.png) | ![Popup](docs/screenshots/04-popup.png) |

### Cài đặt (khoảng 1 phút)

**Chrome, Edge, Cốc Cốc, Brave, Opera**
1. Tải `dist/grammarlens-chrome-2.0.0.zip` rồi **giải nén** ra một thư mục (ví dụ `Documents/GrammarLens`). Đừng xoá thư mục này sau khi cài.
2. Mở `chrome://extensions` (Edge: `edge://extensions`, Cốc Cốc: `coccoc://extensions`).
3. Bật **Chế độ dành cho nhà phát triển** (Developer mode) – công tắc góc phải trên.
4. Bấm **Tải tiện ích đã giải nén** (Load unpacked) → chọn thư mục vừa giải nén (có file `manifest.json`).
5. Bấm biểu tượng mảnh ghép 🧩 → ghim 📌 GrammarLens lên thanh công cụ.

> Cập nhật từ bản 1.0: giải nén đè lên thư mục cũ, vào `chrome://extensions` bấm ↻ (Tải lại) ở thẻ GrammarLens.

**Firefox (115 trở lên)**
1. Mở `about:debugging#/runtime/this-firefox` → **Tải tiện ích bổ sung tạm thời** (Load Temporary Add-on…).
2. Chọn `dist/grammarlens-firefox-2.0.0.zip`.
3. Nếu chưa thấy gạch chân: `about:addons` → GrammarLens → tab **Quyền** → bật “Truy cập dữ liệu cho mọi trang web”.

Không muốn GrammarLens chạy ở một ô cụ thể (khi bạn tự làm web): thêm thuộc tính `data-grammarlens="off"` vào ô đó.

## Quyền riêng tư
- Mặc định mọi thứ chạy trong trình duyệt của bạn: **không gửi văn bản đi đâu**.
- Chỉ khi bạn tự chọn LanguageTool miễn phí/Premium trong Cài đặt, nội dung ô đang gõ (trừ đoạn tiếng Việt) mới được gửi tới máy chủ LanguageTool.
- Cài đặt, từ điển chỉ lưu trong trình duyệt (`chrome.storage.local` / `localStorage`).

## Giới hạn hiện tại
- Bộ máy tích hợp chỉ có **tiếng Việt và tiếng Anh**. Ngữ pháp tiếng Việt (cấu trúc câu) chưa kiểm tra; tiếng Việt chủ yếu là chính tả, dấu và từ hay nhầm.
- Bộ máy dựa trên quy tắc, nên không “hiểu nghĩa” như AI: lỗi cần hiểu ngữ cảnh rộng (ví dụ chia thì theo cả đoạn văn) có thể bị bỏ sót.
- Tiện ích không chạy trong Google Docs/Slides/Sheets (vẽ chữ bằng canvas) và ô một dòng (`<input>`); không chạy trên trang `chrome://…`.
- Đã kiểm thử tự động trên Chromium; Firefox chưa thử thực tế.

## Cấu trúc mã nguồn

```
grammarlens/
├── engine/                 ← bộ máy kiểm tra (dùng chung cho app và tiện ích)
│   ├── data/en.js, vi.js   dữ liệu từ điển đã nén (sinh bởi tools/build_engine_data.py)
│   ├── src/core.js         tách từ, tách câu, tiện ích chung
│   ├── src/en-spell.js     chính tả tiếng Anh + gợi ý sửa
│   ├── src/en-grammar.js   quy tắc ngữ pháp tiếng Anh
│   ├── src/vi.js           chính tả tiếng Việt (âm tiết, dấu, Telex, từ hay nhầm)
│   ├── src/common.js       khoảng trắng, dấu câu, viết hoa
│   ├── src/engine.js       nhận diện ngôn ngữ + ghép kết quả (GLEngine.check)
│   └── test/run.cjs        100 bài kiểm thử
├── app/                    ← ứng dụng độc lập (index.html, app.css, app.js)
├── extension/              ← tiện ích (Manifest V3); src/engine/ là bản sao của engine/
├── tools/
│   ├── build.py            đồng bộ engine vào tiện ích + đóng gói dist/*.zip
│   ├── build_engine_data.py sinh engine/data từ Hunspell, wordfreq, LemmInflect
│   └── test/               app.cjs (kiểm thử app) · e2e.cjs (kiểm thử tiện ích)
├── THIRD_PARTY_NOTICES.md  giấy phép dữ liệu bên thứ ba
└── dist/                   file zip sẵn để dùng
```

Cách dùng bộ máy trong mã khác (trình duyệt, Web Worker hay Node.js):

```js
// nạp lần lượt engine/data/en.js, data/vi.js, src/core.js, en-spell.js, en-grammar.js, vi.js, common.js, engine.js
const result = GLEngine.check('She go to school. Tôi cần sử lý việc này.', { language: 'auto', uiLang: 'vi' });
// result.matches: [{ offset, length, message, replacements: [{ value }], rule: { id, issueType } }, …]
```

## Dành cho người phát triển

```bash
node engine/test/run.cjs          # 100 bài kiểm thử bộ máy
node tools/test/app.cjs           # kiểm thử ứng dụng độc lập (Playwright + Chromium)
node tools/test/e2e.cjs           # kiểm thử tiện ích, không cần Internet
python3 tools/build.py            # đồng bộ engine vào tiện ích + tạo dist/*.zip
```

Muốn sinh lại dữ liệu từ điển: cài `wordfreq` và `lemminflect` (Python), tải gói npm `dictionary-en`, rồi chạy `python3 tools/build_engine_data.py <thư mục dictionary-en>`.

## Giấy phép dữ liệu
Từ điển tiếng Anh: Hunspell en_US / SCOWL (MIT và BSD). Tần suất từ: wordfreq (CC BY-SA 4.0). Dạng từ tiếng Anh: LemmInflect (MIT). Chi tiết: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). GrammarLens là dự án độc lập, không liên kết với LanguageTool.
