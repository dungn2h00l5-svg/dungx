# GrammarLens – tiện ích kiểm tra chính tả & ngữ pháp

Tiện ích (extension) cho trình duyệt, hoạt động giống LanguageTool: khi bạn gõ vào bất kỳ ô văn bản nào trên web (Gmail, Facebook, Google Forms, Canvas, LinkedIn…), GrammarLens **gạch chân lỗi** và **gợi ý cách sửa** chỉ bằng một cú bấm.

- "Bộ não" kiểm tra là **API công khai của LanguageTool** (miễn phí, hỗ trợ hơn 30 ngôn ngữ: Anh, Đức, Pháp, Tây Ban Nha…).
- LanguageTool **chưa hỗ trợ tiếng Việt**, nên GrammarLens có sẵn **bộ quy tắc tiếng Việt cơ bản** chạy ngay trong máy (khoảng trắng, dấu câu, viết hoa đầu câu, các từ hay viết sai như “sử lý” → “xử lý”, “chia sẽ” → “chia sẻ”).
- Giao diện tiếng Việt (đổi sang tiếng Anh được trong Cài đặt).

![Trang chào mừng](docs/screenshots/01-welcome.jpg)

## Tính năng

| Tính năng | Mô tả ngắn |
|---|---|
| Gạch chân khi gõ | Đỏ = chính tả, cam = ngữ pháp, xanh = văn phong. Chạy trên ô văn bản thường (`textarea`) và trình soạn thảo phong phú (`contenteditable` – loại ô cho phép in đậm, chèn ảnh như Gmail). |
| Thẻ gợi ý | Bấm vào chữ bị gạch chân → hiện lời giải thích + nút sửa. Sửa xong vẫn bấm **Ctrl+Z** để hoàn tác được. |
| Nút đếm lỗi | Nút tròn nhỏ ở góc ô văn bản: xanh ✓ = không lỗi, số đỏ/cam/xanh = số lỗi. Bấm để xem **danh sách tất cả lỗi** và sửa từng cái. |
| Bảng điều khiển (popup) | Bấm biểu tượng trên thanh công cụ (hoặc **Alt+Shift+G**): bật/tắt, tắt riêng trang hiện tại, chọn ngôn ngữ, ô **Kiểm tra nhanh** để dán đoạn văn bất kỳ. |
| Menu chuột phải | Bôi đen đoạn văn trên trang → chuột phải → “Kiểm tra đoạn đã chọn bằng GrammarLens”. |
| Từ điển cá nhân | “Thêm vào từ điển” để tên riêng, thuật ngữ (NEU, FDI…) không bị báo sai nữa. |
| Tắt quy tắc / tắt trang | Tắt một loại gợi ý bạn không thích, hoặc tắt hẳn trên trang nhạy cảm (ngân hàng…). |
| Văn bản dài | Tự chia nhỏ để không vượt giới hạn 20 KB/lần của máy chủ miễn phí. |
| Mất mạng vẫn chạy | Không kết nối được máy chủ → tự chuyển sang quy tắc cơ bản ngoại tuyến (nút tròn có viền nét đứt). |
| Chọn máy chủ | Miễn phí · LanguageTool Premium (tài khoản trả phí) · Máy chủ riêng (tự cài) · Chỉ ngoại tuyến. |

| Thẻ gợi ý | Danh sách lỗi | Popup |
|---|---|---|
| ![Thẻ gợi ý](docs/screenshots/02-card.png) | ![Danh sách lỗi](docs/screenshots/03-panel.png) | ![Popup](docs/screenshots/04-popup.png) |

## Cài đặt (khoảng 1 phút)

### Chrome, Edge, Cốc Cốc, Brave, Opera
1. Tải file `dist/grammarlens-chrome-1.0.0.zip` rồi **giải nén** ra một thư mục (ví dụ `Documents/GrammarLens`). Đừng xoá thư mục này sau khi cài.
2. Mở trang quản lý tiện ích: gõ `chrome://extensions` (Edge: `edge://extensions`, Cốc Cốc: `coccoc://extensions`) vào thanh địa chỉ.
3. Bật **Chế độ dành cho nhà phát triển** (Developer mode) – công tắc ở góc phải trên.
4. Bấm **Tải tiện ích đã giải nén** (Load unpacked) → chọn thư mục vừa giải nén (thư mục có file `manifest.json`).
5. Trang “Cài đặt hoàn tất!” tự mở ra. Bấm biểu tượng mảnh ghép 🧩 → ghim 📌 GrammarLens lên thanh công cụ.

> Muốn cập nhật bản mới: giải nén đè lên thư mục cũ, vào `chrome://extensions` bấm nút ↻ (Tải lại) ở thẻ GrammarLens.

### Firefox (115 trở lên)
1. Mở `about:debugging#/runtime/this-firefox` → **Tải tiện ích bổ sung tạm thời** (Load Temporary Add-on…).
2. Chọn file `dist/grammarlens-firefox-1.0.0.zip`.
3. Nếu chưa thấy gạch chân: vào `about:addons` → GrammarLens → tab **Quyền** → bật “Truy cập dữ liệu cho mọi trang web” (Firefox đôi khi không tự cấp quyền này).

> Bản tạm thời trên Firefox mất đi khi đóng trình duyệt. Muốn cài lâu dài cần đăng lên addons.mozilla.org.

## Cách dùng
1. Gõ vào ô văn bản bất kỳ. Sau khoảng 1 giây ngừng gõ, lỗi được gạch chân.
2. Bấm vào chữ bị gạch chân → bấm nút màu xanh để sửa; hoặc **Bỏ qua** / **Thêm vào từ điển** / **Tắt quy tắc**.
3. Bấm nút tròn ở góc ô để xem toàn bộ lỗi; bấm vào đoạn trích để nhảy tới chỗ lỗi.
4. Nhấn **Esc** để đóng thẻ/bảng.

Không muốn GrammarLens chạy ở một ô cụ thể (khi bạn tự làm web): thêm thuộc tính `data-grammarlens="off"` vào ô đó.

## Quyền riêng tư
- Khi dùng máy chủ **Miễn phí** hoặc **Premium**, nội dung ô bạn đang gõ được gửi tới máy chủ LanguageTool (api.languagetool.org) để kiểm tra. GrammarLens không lưu và không gửi đi nơi nào khác.
- Đoạn **tiếng Việt** được kiểm tra ngay trong máy, không gửi đi.
- Muốn tuyệt đối không gửi văn bản ra ngoài: Cài đặt → Máy chủ kiểm tra → **Chỉ ngoại tuyến** hoặc **Máy chủ riêng**.
- Cài đặt, từ điển chỉ lưu trong trình duyệt của bạn (`chrome.storage.local`).

## Giới hạn hiện tại
- Không chạy trong **Google Docs/Slides/Sheets** (các trang này vẽ chữ bằng canvas – kiểu “vẽ hình” chứ không phải ô văn bản thật) và ô một dòng (`<input>` như ô tìm kiếm).
- Kiểm tra tiếng Việt chỉ ở mức cơ bản (không có ngữ pháp sâu).
- Máy chủ miễn phí giới hạn khoảng 20 lần kiểm tra/phút; gõ liên tục rất nhanh có thể phải chờ vài giây.
- Trình duyệt không cho tiện ích chạy trên trang `chrome://…` và Chrome Web Store.
- Chưa thử thực tế trên Firefox (đã kiểm thử tự động trên Chromium).

![Chế độ ngoại tuyến + tiếng Việt](docs/screenshots/06-offline.png)

## Cấu trúc mã nguồn

```
grammarlens/
├── extension/                  ← thư mục cài vào trình duyệt
│   ├── manifest.json           khai báo tiện ích (Manifest V3)
│   ├── icons/                  biểu tượng
│   └── src/
│       ├── background/         chạy nền: gọi API LanguageTool, quy tắc ngoại tuyến, menu chuột phải
│       ├── content/            chạy trong trang web: tìm ô văn bản, vẽ gạch chân, thẻ gợi ý
│       ├── shared/             dùng chung: cài đặt, đa ngôn ngữ (vi/en), xử lý lỗi, giao diện thẻ
│       ├── popup/              bảng điều khiển trên thanh công cụ
│       ├── options/            trang Cài đặt
│       └── welcome/            trang “Cài đặt hoàn tất!”
├── tools/
│   ├── build.py                đóng gói ra dist/*.zip (Chrome + Firefox)
│   ├── make-icons.cjs          vẽ icon PNG từ icon.svg
│   └── test/e2e.cjs            kiểm thử tự động bằng Playwright + Chromium
└── dist/                       file zip sẵn để cài
```

Cách vẽ gạch chân: GrammarLens **không sửa** mã HTML của trang. Nó tạo một lớp phủ trong suốt riêng (Shadow DOM – một “hộp kín” để CSS của trang không ảnh hưởng) rồi vẽ đường gạch đúng vị trí chữ. Với `textarea`, nó tạo một bản sao vô hình có cùng phông chữ/kích thước để đo vị trí từng từ.

## Dành cho người phát triển

```bash
python3 tools/build.py            # tạo lại dist/*.zip
node tools/make-icons.cjs         # vẽ lại icon (cần Playwright)
node tools/test/e2e.cjs           # chạy 24 bước kiểm thử (cần Internet để gọi API)
SHOTS=out node tools/test/e2e.cjs # kèm chụp ảnh màn hình vào thư mục out/
```

Không cần cài thêm thư viện nào cho bản thân tiện ích (JavaScript thuần, không build step).

---
Dùng [LanguageTool HTTP API](https://languagetool.org/http-api/). GrammarLens là dự án độc lập, không liên kết với LanguageTool.
