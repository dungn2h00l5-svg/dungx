# Tạo dáng: app gợi ý dáng chụp ảnh

Bản chạy được (web app cho điện thoại) của một app thư viện dáng chụp ảnh, cùng thể loại với các app gợi ý tạo dáng trên App Store. Toàn bộ nằm trong một file `index.html`, không cần cài gì.

## Có gì trong app

- **38 dáng, 9 nhóm**: đứng, ngồi, chuyển động, cà phê, chân dung, biển và du lịch, đường phố, cặp đôi, nhóm bạn.
- **Hình nhân tự vẽ bằng code**: mỗi dáng là một bộ góc khớp (vai, khuỷu, hông, gối…); app tự tính vị trí và vẽ bằng SVG (hình vector, phóng to không vỡ). Tóc màu đỏ cho biết mặt đang quay hướng nào. Không dùng ảnh người thật nên không vướng bản quyền ảnh.
- **Trang chi tiết**: các bước tạo dáng cho người được chụp, mẹo cho người chụp (góc máy, khung hình), dáng tương tự.
- **Camera ướm dáng**: mở camera, khung dáng mờ hiện chồng lên để người được chụp đứng khớp theo; kéo để di chuyển, chỉnh độ đậm, cỡ, lật trái phải, lưới 3×3, đổi camera trước/sau, chụp và lưu ảnh.
- **Lưu dáng yêu thích** (lưu trong trình duyệt), tìm kiếm không cần gõ dấu, dáng hôm nay, chọn ngẫu nhiên, giao diện sáng/tối.

## Chạy thử

- Mở `index.html` bằng trình duyệt là dùng được thư viện dáng.
- **Camera trực tiếp cần trang chạy qua HTTPS** (quy định của trình duyệt). Cách nhanh nhất: bật GitHub Pages cho repo, hoặc kéo thả thư mục này vào Netlify Drop, rồi mở link trên điện thoại. Trên iPhone, bấm Chia sẻ → Thêm vào MH chính để dùng như một app.
- Nơi không cho mở camera (ví dụ khung xem trước của Claude), app tự chuyển sang chế độ chọn hoặc chụp ảnh, khung dáng vẫn hiện chồng lên ảnh để so.

## Thêm một dáng mới

Mỗi dáng là một mục trong mảng `POSES`:

```js
{id:'d1', c:'dung', lv:1, n:'Tay chống hông', tg:['tự tin'],
 f:[{t:177, n:172, aU:-40, aL:45, bU:8, bL:4, aT:-2, aS:0, bT:-8, bS:14}],
 st:['Bước 1', 'Bước 2', 'Bước 3'],
 tp:['Góc máy', 'Khung hình', 'Mẹo']}
```

Góc tính bằng độ: 0 là hướng thẳng xuống, 90 sang phải, 180 thẳng lên. `aU/aL` là cánh tay trên/dưới bên trái hình, `bU/bL` bên phải; `aT/aS`, `bT/bS` là đùi/ống chân; `t` thân, `n` đầu. Thêm người thì thêm phần tử vào `f`.

## Muốn lên App Store thì cần thêm

1. Đóng gói thành app iOS: bọc web app bằng Capacitor (nhanh) hoặc viết lại bằng SwiftUI (mượt nhất).
2. Nhận diện tư thế bằng AI: Apple Vision (`VNDetectHumanBodyPoseRequest`) đọc 19 khớp cơ thể từ camera, so với bộ góc của dáng mẫu và báo "đã khớp" rồi tự chụp.
3. Thư viện ảnh thật: chụp mẫu riêng hoặc mua bản quyền; không lấy ảnh từ app khác.
4. Tài khoản nhà phát triển Apple (99 USD/năm) và gói thuê bao trong app nếu muốn thu phí.
