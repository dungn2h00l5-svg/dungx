# Âm lượng từng trang

Tiện ích (extension) cho **Chrome**: mỗi trang web có một **thanh kéo âm lượng riêng**. Ví dụ để Spotify 30%, YouTube 100%, Facebook tắt hẳn. Windows chỉ cho chỉnh tiếng cả máy hoặc cả trình duyệt; tiện ích này chỉnh được từng trang.

<img src="docs/popup.png" width="340" alt="Popup: YouTube 40%, Spotify 100%, Facebook 15%, TikTok 62%, Shopee đang tắt tiếng">

## Cài đặt (khoảng 1 phút)

1. Tải thư mục `site-volume` về máy, để ở chỗ cố định. Xóa hoặc dời thư mục thì tiện ích mất theo.
2. Mở `chrome://extensions` (Edge: `edge://extensions`).
3. Bật **Chế độ dành cho nhà phát triển** (*Developer mode*) ở góc trên bên phải.
4. Bấm **Tải tiện ích đã giải nén** (*Load unpacked*), chọn thư mục `site-volume`.
5. Bấm biểu tượng mảnh ghép trên thanh công cụ, ghim **Âm lượng từng trang** để tiện bấm.

Cần Chrome bản 123 trở lên. Trang nào đang mở sẵn từ trước khi cài mà kéo không ăn thì tải lại trang đó (F5) một lần.

## Cách dùng

- Bấm biểu tượng, **kéo thanh** của trang muốn chỉnh. Tiếng đổi ngay khi đang kéo.
- Mục **Trang khác** hiện những trang đang phát tiếng ở tab khác, nên đang đọc báo vẫn vặn nhỏ nhạc được mà không cần đổi tab.
- Bấm **hình cái loa** để tắt tiếng, bấm lần nữa để về mức cũ.
- Mức đã chỉnh được **nhớ theo tên trang**, lần sau mở lại vẫn vậy. Biểu tượng hiện số (ví dụ `30%`) khi trang đang bị vặn nhỏ, để khỏi thắc mắc sao trang này bé tiếng.

## Cần biết

- Thanh âm lượng có sẵn trong trang (như của YouTube) vẫn dùng bình thường. Tiếng nghe được = mức trong trang × mức của tiện ích: YouTube để 50%, tiện ích để 50% thì tiếng nhỏ hơn cả hai.
- Chỉ kéo được từ 0 đến 100%, không khuếch đại to hơn mức gốc của trang.
- Video nhúng (ví dụ video YouTube nằm trong một bài báo) đi theo thanh kéo của trang báo.
- Không chỉnh được ở trang riêng của Chrome (cài đặt, tab mới, cửa hàng tiện ích), ở tệp mở từ máy, và với giọng máy đọc văn bản của trình duyệt.

## Quyền tiện ích yêu cầu

| Quyền | Để làm gì |
|---|---|
| Đọc và thay đổi dữ liệu trên mọi trang (`<all_urls>`, `scripting`) | Vặn tiếng phải làm từ bên trong trang, và bạn có thể muốn chỉnh bất kỳ trang nào. |
| `storage` | Nhớ mức tiếng của từng trang, lưu trên máy bạn. |
| `favicon` | Lấy biểu tượng của trang để hiện cạnh thanh kéo và tô màu cho thanh. |

Tiện ích **không gửi dữ liệu nào ra ngoài**.

## Dành cho người sửa code

| Tệp | Việc |
|---|---|
| `src/page.js` | Chạy trong trang, vặn tiếng của `<video>`, `<audio>` và Web Audio (cách game trên web phát tiếng). |
| `src/content.js` | Đọc mức đã lưu, báo cho `page.js`. |
| `src/background.js` | Hiện số trên biểu tượng. |
| `popup/` | Bảng thanh kéo. |

`npm test` mở Chromium thật, kéo thanh trong popup thật rồi **đo tiếng tab phát ra**. Cần cài trước: `npm install --no-save playwright && npx playwright install chromium`.

Phông chữ: Be Vietnam Pro, giấy phép SIL OFL 1.1 (`fonts/OFL.txt`).
