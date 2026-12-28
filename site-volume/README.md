# Âm lượng từng tab

Tiện ích (extension) cho **Chrome**: mỗi tab có một **thanh kéo âm lượng riêng**. Mở hai tab YouTube thì có hai thanh: tab nhạc để 20%, tab bài giảng để 100%. Windows chỉ cho chỉnh tiếng cả máy hoặc cả trình duyệt; tiện ích này chỉnh được từng tab.

<img src="docs/popup.png" width="340" alt="Popup: hai tab YouTube ở mức 100% và 20%, Spotify 60%, Facebook đang tắt tiếng">

## Cài đặt (khoảng 1 phút)

1. Tải thư mục `site-volume` về máy, để ở chỗ cố định. Xóa hoặc dời thư mục thì tiện ích mất theo.
2. Mở `chrome://extensions` (Edge: `edge://extensions`).
3. Bật **Chế độ dành cho nhà phát triển** (*Developer mode*) ở góc trên bên phải.
4. Bấm **Tải tiện ích đã giải nén** (*Load unpacked*), chọn thư mục `site-volume`.
5. Bấm biểu tượng mảnh ghép trên thanh công cụ, ghim **Âm lượng từng tab** để lúc nào cũng thấy con số.

Cần Chrome bản 123 trở lên. Trang nào đang mở sẵn từ trước khi cài mà kéo không ăn thì tải lại trang đó (F5) một lần.

**Cập nhật lên bản mới:** chép đè lên thư mục `site-volume` cũ, rồi vào `chrome://extensions` bấm mũi tên xoay tròn (**Tải lại**) ở góc dưới ô của tiện ích.

## Cách dùng

- **Con số trên biểu tượng** là mức của tab đang xem: `31%`, `100` (chưa vặn nhỏ) hoặc `Tắt`. Mở trang nào cũng thấy ngay, không cần bấm. Riêng `100` không ghi dấu % vì Chrome chỉ chừa chỗ cho khoảng ba ký tự.
- Bấm biểu tượng, **kéo thanh** của tab muốn chỉnh. Tiếng đổi ngay khi đang kéo.
- Mục **Tab khác** hiện những tab đang phát tiếng hoặc đã từng phát tiếng, nên đang đọc báo vẫn vặn nhỏ nhạc được mà không cần đổi tab. Mỗi thanh ghi tên của tab để dễ phân biệt.
- Bấm **hình cái loa** để tắt tiếng, bấm lần nữa để về mức cũ.

<img src="docs/toolbar.png" width="740" alt="Thanh công cụ Chrome ở ba tab: Twitch hiện 31%, Dân trí hiện 100, Facebook hiện Tắt">

## Tab nhớ mức tiếng thế nào

- Tải lại trang, hoặc tắt Chrome rồi mở lại các tab cũ: mỗi tab vẫn giữ mức của nó.
- Mở thêm một tab YouTube khi đang có tab YouTube khác: tab mới bắt đầu ở 100%, không lấy theo tab kia.
- Không còn tab nào của trang đó đang mở: lần sau mở lại, tab đầu tiên lấy mức bạn kéo gần nhất.

## Cần biết

- Thanh âm lượng có sẵn trong trang (như của YouTube) vẫn dùng bình thường. Tiếng nghe được = mức trong trang × mức của tiện ích: YouTube để 50%, tiện ích để 50% thì tiếng nhỏ hơn cả hai.
- Chỉ kéo được từ 0 đến 100%, không khuếch đại to hơn mức gốc của trang.
- Video nhúng (ví dụ video YouTube nằm trong một bài báo) đi theo thanh kéo của tab đang mở bài báo.
- Không chỉnh được ở trang riêng của Chrome (cài đặt, tab mới, cửa hàng tiện ích), ở tệp mở từ máy, và với giọng máy đọc văn bản của trình duyệt.

## Quyền tiện ích yêu cầu

| Quyền | Để làm gì |
|---|---|
| Đọc và thay đổi dữ liệu trên mọi trang (`<all_urls>`, `scripting`) | Vặn tiếng phải làm từ bên trong trang, và bạn có thể muốn chỉnh bất kỳ trang nào. |
| `storage` | Nhớ mức tiếng, lưu trên máy bạn. |
| `favicon` | Lấy biểu tượng của trang để hiện cạnh thanh kéo và tô màu cho thanh. |

Tiện ích **không gửi dữ liệu nào ra ngoài**.

## Dành cho người sửa code

| Tệp | Việc |
|---|---|
| `src/page.js` | Chạy trong trang, vặn tiếng của `<video>`, `<audio>` và Web Audio (cách game trên web phát tiếng). |
| `src/content.js` | Hỏi `background.js` tab này để mức nào, báo cho `page.js`. Ghi mức đó vào `sessionStorage` của trang, vì Chrome giữ riêng phần này cho từng tab và trả lại khi mở lại tab. |
| `src/background.js` | Quyết định mức bắt đầu của tab, hiện số trên biểu tượng, nạp script vào những tab đã mở từ trước khi cài hoặc cập nhật. |
| `popup/` | Bảng thanh kéo. |

`npm test` mở Chromium thật, kéo thanh trong popup thật rồi **đo tiếng tab phát ra**. Cần cài trước: `npm install --no-save playwright && npx playwright install chromium`.

Phông chữ: Be Vietnam Pro, giấy phép SIL OFL 1.1 (`fonts/OFL.txt`).
